import io
import csv
import json
import uuid
import re
import base64
import zipfile
import asyncio
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Depends
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
from bson import ObjectId

from app.database import children, tasks, predictions, vaccine_inventory, svg_imports, asha_workers, ensure_indexes
from app.auth import router as auth_router, get_current_user, get_current_admin
from app.config import CORS_ORIGINS
from app.ml.predict import predict_dropout_risk, run_prediction
from app.alert_service import scan_and_dispatch_alerts
from app.chatbot_service import process_chat_message


def serialize(doc):
    if not doc:
        return doc
    doc["_id"] = str(doc["_id"])
    if "created_at" in doc and isinstance(doc["created_at"], datetime):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc



def normalize_area_value(value):
    return str(value or "").strip().lower()


def get_area_identity(user):
    values = [
        normalize_area_value(user.get("state")),
        normalize_area_value(user.get("district")),
        normalize_area_value(user.get("assigned_area")),
    ]
    if not all(values):
        raise HTTPException(status_code=403, detail="Your account is missing a complete area assignment. Contact the administrator.")
    return values


def get_area_key(user):
    return json.dumps(get_area_identity(user), ensure_ascii=False, separators=(",", ":"))


def get_record_area(user, payload=None):
    """ASHA area comes only from the authenticated account; admins may select an area."""
    if user.get("role") == "admin":
        payload = payload or {}
        area = {
            "state": payload.get("state", ""),
            "district": payload.get("district", ""),
            "assigned_area": payload.get("assigned_area", ""),
        }
        area["area_key"] = get_area_key(area)
        return area

    area = {
        "state": user.get("state", ""),
        "district": user.get("district", ""),
        "assigned_area": user.get("assigned_area", ""),
    }
    area["area_key"] = get_area_key(area)
    return area


def area_scope_query(user):
    if user.get("role") == "admin":
        return {}
    state, district, assigned_area = get_area_identity(user)

    def normalized_field(field):
        return {"$toLower": {"$trim": {"input": {"$ifNull": [f"${field}", ""]}}}}

    return {"$expr": {"$and": [
        {"$eq": [normalized_field("state"), state]},
        {"$eq": [normalized_field("district"), district]},
        {"$eq": [normalized_field("assigned_area"), assigned_area]},
    ]}}


def combine_query(*parts):
    clauses = [part for part in parts if part]
    if not clauses:
        return {}
    return clauses[0] if len(clauses) == 1 else {"$and": clauses}


async def get_area_worker_ids(user):
    if user.get("role") == "admin":
        return None
    identity = get_area_identity(user)
    accounts = await asha_workers.find({}).to_list(10000)
    ids = {
        account.get("asha_id")
        for account in accounts
        if account.get("asha_id") and [
            normalize_area_value(account.get("state")),
            normalize_area_value(account.get("district")),
            normalize_area_value(account.get("assigned_area")),
        ] == identity
    }
    ids.add(user["asha_id"])
    return sorted(ids)


async def get_area_child_identifiers(user):
    if user.get("role") == "admin":
        return None
    docs = await children.find(area_scope_query(user), {"child_id": 1}).to_list(10000)
    identifiers = set()
    for doc in docs:
        if doc.get("child_id"):
            identifiers.add(str(doc["child_id"]))
        if doc.get("_id") is not None:
            identifiers.add(str(doc["_id"]))
    return sorted(identifiers)


async def task_scope_query(user):
    if user.get("role") == "admin":
        return {}
    worker_ids = await get_area_worker_ids(user)
    child_ids = await get_area_child_identifiers(user)
    alternatives = []
    if child_ids:
        alternatives.append({"child_id": {"$in": child_ids}})
    if worker_ids:
        alternatives.append({
            "$and": [
                {"asha_id": {"$in": worker_ids}},
                {"$or": [{"child_id": {"$exists": False}}, {"child_id": None}, {"child_id": ""}]},
            ]
        })
    return {"$or": alternatives} if alternatives else {"_id": {"$exists": False}}


async def inventory_scope_query(user):
    if user.get("role") == "admin":
        return {}
    worker_ids = await get_area_worker_ids(user)
    return {"$or": [
        {"area_key": get_area_key(user)},
        {"asha_id": {"$in": worker_ids}},
    ]}


def run_async_scan():
    """Background runner for scheduled scans."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(scan_and_dispatch_alerts())
    finally:
        loop.close()


scheduler = BackgroundScheduler()

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await ensure_indexes()
    except Exception as e:
        print(f"[STARTUP WARN] Index verification failed: {e}")

    # Runs scheduled background alert scans every 6 hours
    scheduler.add_job(run_async_scan, "interval", hours=6)
    scheduler.start()
    print("[SCHEDULER] Automated Twilio SMS & Voice Call scheduler active.")

    # Initial scan on startup
    asyncio.create_task(scan_and_dispatch_alerts())

    yield

    scheduler.shutdown()
    print("[SCHEDULER] Scheduler stopped.")


app = FastAPI(title="INDIAsha API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)


@app.get("/")
def root():
    return {"status": "online", "service": "INDIAsha API"}


# ---------------------------------------------------------------------------
# Manual Alert Trigger Endpoint
# ---------------------------------------------------------------------------
@app.post("/api/alerts/trigger-now")
async def trigger_alerts_endpoint(admin: dict = Depends(get_current_admin)):
    result = await scan_and_dispatch_alerts()
    return result


# ---------------------------------------------------------------------------
# Tasks Endpoints & CSV Export
# ---------------------------------------------------------------------------
@app.get("/api/tasks/export")
@app.get("/tasks/export")
async def export_tasks_csv(current_user: dict = Depends(get_current_user)):
    """Fetches all tasks with child details from MongoDB and streams as CSV."""
    docs = await tasks.find(await task_scope_query(current_user)).to_list(5000)

    output = io.StringIO()
    writer = csv.writer(output)

    # Header Row
    writer.writerow([
        "Task ID",
        "Child ID",
        "Child Name",
        "Task Type",
        "Priority",
        "Status",
        "Due Date",
        "Created At",
    ])

    for d in docs:
        writer.writerow([
            str(d.get("_id", "")),
            d.get("child_id", ""),
            d.get("child_name", ""),
            d.get("task_type", "Follow-up visit"),
            d.get("priority", "Medium"),
            d.get("status", "Pending"),
            d.get("due_date", ""),
            d.get("created_at", ""),
        ])

    output.seek(0)
    filename = f"tasks_export_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@app.get("/api/tasks")
@app.get("/tasks")
async def get_tasks(status: str = Query(default="All"), current_user: dict = Depends(get_current_user)):
    query = combine_query(
        await task_scope_query(current_user),
        {"status": status} if status and status != "All" else {},
    )
    docs = await tasks.find(query).to_list(1000)
    return [serialize(d) for d in docs]


@app.patch("/api/tasks/{task_id}")
async def update_task(task_id: str, payload: dict, current_user: dict = Depends(get_current_user)):
    try:
        task_object_id = ObjectId(task_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Task not found")
    res = await tasks.update_one(
        combine_query({"_id": task_object_id}, await task_scope_query(current_user)),
        {"$set": {"status": payload.get("status", "Completed")}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task updated"}


# ---------------------------------------------------------------------------
# Children Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/children")
@app.post("/children")
async def create_child(payload: dict, current_user: dict = Depends(get_current_user)):
    try:
        child_id = payload.get("child_id") or f"CH-{uuid.uuid4().hex[:6].upper()}"
        prev_doses = int(payload.get("previous_doses", 0))
        total_doses = int(payload.get("total_vaccine_doses", 12))
        
        remaining = max(total_doses - prev_doses, 0)
        current_dose = min(prev_doses + 1, total_doses)
        c_name = payload.get("name") or payload.get("child_name") or ""
        phone_num = str(payload.get("phone") or payload.get("parent_phone") or "9876543210")
        due_val = payload.get("due_date") or payload.get("next_vaccine_due_month") or (datetime.now(timezone.utc)).strftime("%Y-%m-%d")

        record_area = get_record_area(current_user, payload)
        child_doc = {
            **payload,
            "asha_id": current_user["asha_id"],
            "state": record_area["state"],
            "district": record_area["district"],
            "assigned_area": record_area["assigned_area"],
            "area_key": record_area["area_key"],
            "child_id": child_id,
            "name": c_name,
            "child_name": c_name,
            "phone": phone_num,
            "parent_phone": phone_num,
            "current_dose_number": current_dose,
            "vaccines_remaining": remaining,
            "due_date": due_val,
            "next_vaccine_due_month": payload.get("next_vaccine_due_month") or due_val,
            "status": payload.get("status", "active"),
            "sent_reminders": [],
            "reminder_sent": False,
            "created_at": datetime.now(timezone.utc),
            "vaccination_status": "on_track",
        }

        prediction = predict_dropout_risk(child_doc)
        child_doc["risk_level"] = prediction["risk_level"]
        child_doc["dropout_probability"] = prediction["dropout_probability"]
        child_doc["prediction"] = prediction

        await children.insert_one(child_doc)

        await predictions.insert_one({
            "child_id": child_id,
            "asha_id": current_user["asha_id"],
            "area_key": record_area["area_key"],
            "state": record_area["state"],
            "district": record_area["district"],
            "assigned_area": record_area["assigned_area"],
            "dropout_probability": prediction["dropout_probability"],
            "risk_level": prediction["risk_level"],
            "top_factors": prediction.get("top_factors", []),
            "created_at": datetime.now(timezone.utc),
        })

        if prediction["risk_level"] in ("High", "Medium"):
            await tasks.insert_one({
                "child_id": child_id,
                "asha_id": current_user["asha_id"],
                "area_key": record_area["area_key"],
                "child_name": payload.get("name"),
                "task_type": "Follow-up visit",
                "priority": prediction["risk_level"],
                "due_date": child_doc["due_date"],
                "status": "Pending",
                "created_at": datetime.now(timezone.utc),
            })

        asyncio.create_task(scan_and_dispatch_alerts())

        return {
            "message": "Child registered successfully",
            "child_id": child_id,
            "name": payload.get("name"),
            "prediction": prediction,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/children")
@app.get("/children")
async def get_children(risk: str = Query(default="All"), search: str = Query(default=""), current_user: dict = Depends(get_current_user)):
    search_clause = {"$or": [
        {"name": {"$regex": search, "$options": "i"}},
        {"child_id": {"$regex": search, "$options": "i"}},
        {"parent_name": {"$regex": search, "$options": "i"}},
    ]} if search else {}
    query = combine_query(
        area_scope_query(current_user),
        {"risk_level": risk} if risk and risk != "All" else {},
        search_clause,
    )
    docs = await children.find(query).to_list(1000)
    clean_docs = [
        d for d in docs
        if d.get("name") and re.search(r'[a-zA-Z]', str(d.get("name", ""))) and not re.search(r'[\x00-\x1f\x7f-\xff\ufffd]', str(d.get("name", "")))
    ]
    return [serialize(d) for d in clean_docs]


async def find_child_by_id(child_id: str, current_user: dict):
    if not child_id:
        return None
    identifiers = [{"child_id": child_id}, {"_id": child_id}, {"id": child_id}]
    try:
        identifiers.append({"_id": ObjectId(child_id)})
    except Exception:
        pass
    return await children.find_one(combine_query(area_scope_query(current_user), {"$or": identifiers}))


@app.get("/api/children/{child_id}")
@app.get("/children/{child_id}")
async def get_child_details(child_id: str, current_user: dict = Depends(get_current_user)):
    doc = await find_child_by_id(child_id, current_user)
    if not doc:
        raise HTTPException(status_code=404, detail="Child not found")

    prev = doc.get("previous_doses", 0)
    timeline = [
        {"vaccine": "BCG, OPV-0, Hep-B", "status": "completed" if prev >= 1 else "next_due", "dose": "Dose 1"},
        {"vaccine": "Pentavalent-1, OPV-1", "status": "completed" if prev >= 2 else "next_due" if prev == 1 else "pending", "dose": "Dose 2"},
        {"vaccine": "DPT Booster", "status": "next_due" if prev < doc.get("total_vaccine_doses", 12) else "completed", "dose": f"Dose {prev + 1}"},
    ]

    return {
        "child": serialize(doc),
        "timeline": timeline,
        "prediction": doc.get("prediction", predict_dropout_risk(doc)),
    }


@app.post("/api/children/{child_id}/vaccination-complete")
@app.post("/api/children/{child_id}/vaccinations")
@app.post("/children/{child_id}/vaccination-complete")
@app.post("/children/{child_id}/vaccinations")
async def record_vaccination(child_id: str, payload: dict = None, current_user: dict = Depends(get_current_user)):
    doc = await find_child_by_id(child_id, current_user)
    if not doc:
        raise HTTPException(status_code=404, detail="Child not found")

    real_child_id = doc.get("child_id", child_id)
    doc_id = doc["_id"]

    new_prev = doc.get("previous_doses", 0) + 1
    total = doc.get("total_vaccine_doses", 12)
    remaining = max(total - new_prev, 0)

    await children.update_one(
        combine_query({"_id": doc_id}, area_scope_query(current_user)),
        {"$set": {
            "previous_doses": new_prev,
            "vaccines_remaining": remaining,
            "current_dose_number": min(new_prev + 1, total),
            "sent_reminders": [],
            "reminder_sent": False,
            "last_vaccinated_at": datetime.now(timezone.utc),
        }},
    )

    await tasks.update_many(
        combine_query(
            {"child_id": {"$in": [str(real_child_id), str(doc_id)]}},
            await task_scope_query(current_user),
            {"status": {"$ne": "Completed"}},
        ),
        {"$set": {"status": "Completed"}},
    )

    return {"message": "Vaccination recorded successfully", "vaccines_remaining": remaining}


# ---------------------------------------------------------------------------
# File & Table Parsing Helpers
# ---------------------------------------------------------------------------
def clean_text_str(val: str) -> str:
    if not val:
        return ""
    s = str(val).strip()
    s = re.sub(r'[\x00-\x1f\x7f-\x9f]', '', s)
    return s.strip()


def parse_excel_xlsx_bytes(file_bytes: bytes):
    rows = []
    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as z:
            shared_strings = []
            if "xl/sharedStrings.xml" in z.namelist():
                ss_content = z.read("xl/sharedStrings.xml")
                ss_root = ET.fromstring(ss_content)
                ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
                for si in ss_root.iter(f"{ns}si"):
                    text_parts = [t.text for t in si.iter(f"{ns}t") if t.text]
                    shared_strings.append("".join(text_parts))

            sheet_name = "xl/worksheets/sheet1.xml"
            if sheet_name in z.namelist():
                sheet_content = z.read(sheet_name)
                sheet_root = ET.fromstring(sheet_content)
                ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
                
                for row_elem in sheet_root.iter(f"{ns}row"):
                    row_cells = []
                    for c_elem in row_elem.iter(f"{ns}c"):
                        cell_type = c_elem.get("t")
                        val_elem = c_elem.find(f"{ns}v")
                        val = val_elem.text if val_elem is not None else ""
                        
                        if cell_type == "s" and val.isdigit():
                            idx = int(val)
                            val = shared_strings[idx] if idx < len(shared_strings) else val
                        elif c_elem.find(f"{ns}is/{ns}t") is not None:
                            val = c_elem.find(f"{ns}is/{ns}t").text or ""
                            
                        row_cells.append(clean_text_str(val))
                    if any(row_cells):
                        rows.append(row_cells)
    except Exception as e:
        print(f"[EXCEL PARSE WARN] {e}")
    return rows


def parse_csv_str(csv_str: str):
    rows = []
    try:
        reader = csv.reader(io.StringIO(csv_str))
        for r in reader:
            clean_r = [clean_text_str(c) for c in r]
            if any(clean_r):
                rows.append(clean_r)
    except Exception as e:
        print(f"[CSV PARSE WARN] {e}")
    return rows


def map_headers_to_indices(headers: list):
    mapping = {
        "child_id_idx": -1,
        "child_name_idx": -1,
        "parent_name_idx": -1,
        "age_idx": -1,
        "phone_idx": -1,
        "sex_idx": -1,
        "district_idx": -1,
        "state_idx": -1,
        "area_idx": -1,
        "prev_doses_idx": -1,
        "missed_doses_idx": -1,
        "late_doses_idx": -1,
        "rem_doses_idx": -1,
        "risk_idx": -1,
    }

    clean_headers = [str(h).strip().lower().replace("_", " ") for h in headers]

    for idx, h in enumerate(clean_headers):
        if any(k in h for k in ["child id", "child_id", "patient id", "kid id"]) or h == "id":
            if mapping["child_id_idx"] == -1:
                mapping["child_id_idx"] = idx
        elif any(k in h for k in ["parent name", "parent", "mother name", "mother", "father name", "father", "guardian"]):
            if mapping["parent_name_idx"] == -1:
                mapping["parent_name_idx"] = idx
        elif any(k in h for k in ["child name", "child", "baby name", "kid name", "patient name", "name of child"]):
            if mapping["child_name_idx"] == -1:
                mapping["child_name_idx"] = idx
        elif h == "name":
            if mapping["child_name_idx"] == -1:
                mapping["child_name_idx"] = idx
        elif any(k in h for k in ["age", "month"]):
            if mapping["age_idx"] == -1:
                mapping["age_idx"] = idx
        elif any(k in h for k in ["phone", "mobile", "contact"]):
            if mapping["phone_idx"] == -1:
                mapping["phone_idx"] = idx
        elif any(k in h for k in ["sex", "gender", "m/f"]):
            if mapping["sex_idx"] == -1:
                mapping["sex_idx"] = idx
        elif any(k in h for k in ["district", "city", "location"]):
            if mapping["district_idx"] == -1:
                mapping["district_idx"] = idx
        elif any(k in h for k in ["state"]):
            if mapping["state_idx"] == -1:
                mapping["state_idx"] = idx
        elif any(k in h for k in ["area", "urban", "setting"]):
            if mapping["area_idx"] == -1:
                mapping["area_idx"] = idx
        elif any(k in h for k in ["prev doses", "previous doses", "doses given", "completed doses", "doses completed"]):
            if mapping["prev_doses_idx"] == -1:
                mapping["prev_doses_idx"] = idx
        elif any(k in h for k in ["missed doses", "missed"]):
            if mapping["missed_doses_idx"] == -1:
                mapping["missed_doses_idx"] = idx
        elif any(k in h for k in ["late doses", "late"]):
            if mapping["late_doses_idx"] == -1:
                mapping["late_doses_idx"] = idx
        elif any(k in h for k in ["remaining", "rem doses"]):
            if mapping["rem_doses_idx"] == -1:
                mapping["rem_doses_idx"] = idx
        elif any(k in h for k in ["risk", "risk level"]):
            if mapping["risk_idx"] == -1:
                mapping["risk_idx"] = idx

    if mapping["child_name_idx"] == -1:
        for idx, h in enumerate(clean_headers):
            if idx != mapping["parent_name_idx"] and idx != mapping["child_id_idx"] and "s.no" not in h and "id" not in h:
                mapping["child_name_idx"] = idx
                break

    return mapping


def extract_children_from_table(rows: list):
    if not rows or len(rows) < 1:
        return []

    headers = rows[0]
    mapping = map_headers_to_indices(headers)

    data_rows = rows[1:]

    extracted = []
    for r in data_rows:
        if not r or all(not str(c).strip() for c in r):
            continue

        c_id = None
        if mapping.get("child_id_idx", -1) != -1 and mapping["child_id_idx"] < len(r):
            id_val = clean_text_str(r[mapping["child_id_idx"]])
            if id_val and len(id_val) >= 2:
                c_id = id_val

        c_name = ""
        if mapping["child_name_idx"] != -1 and mapping["child_name_idx"] < len(r):
            c_name = clean_text_str(r[mapping["child_name_idx"]])
        
        if not c_name and len(r) > 0:
            for val in r:
                c_val = clean_text_str(val)
                if re.search(r'[a-zA-Z]', c_val) and "s.no" not in c_val.lower():
                    c_name = c_val
                    break

        if not c_name or len(c_name) < 2 or not re.search(r'[a-zA-Z]', c_name):
            continue

        p_name = ""
        if mapping["parent_name_idx"] != -1 and mapping["parent_name_idx"] < len(r):
            p_name = clean_text_str(r[mapping["parent_name_idx"]])
        if not p_name:
            p_name = f"Parent of {c_name}"

        c_age = 6
        if mapping["age_idx"] != -1 and mapping["age_idx"] < len(r):
            num_match = re.search(r'\d+', str(r[mapping["age_idx"]]))
            if num_match:
                c_age = int(num_match.group(0))

        c_phone = "9876543210"
        if mapping["phone_idx"] != -1 and mapping["phone_idx"] < len(r):
            phone_match = re.search(r'\d{10}', str(r[mapping["phone_idx"]]))
            if phone_match:
                c_phone = phone_match.group(0)

        c_sex = "Male"
        if mapping["sex_idx"] != -1 and mapping["sex_idx"] < len(r):
            sex_val = str(r[mapping["sex_idx"]]).strip().lower()
            if sex_val.startswith("f") or "female" in sex_val or "girl" in sex_val:
                c_sex = "Female"

        c_district = "Delhi Central"
        if mapping["district_idx"] != -1 and mapping["district_idx"] < len(r):
            d_val = clean_text_str(r[mapping["district_idx"]])
            if d_val:
                c_district = d_val

        c_state = "Delhi"
        if mapping["state_idx"] != -1 and mapping["state_idx"] < len(r):
            s_val = clean_text_str(r[mapping["state_idx"]])
            if s_val:
                c_state = s_val

        c_area = "Urban"
        if mapping["area_idx"] != -1 and mapping["area_idx"] < len(r):
            area_val = str(r[mapping["area_idx"]]).strip().lower()
            if "rural" in area_val:
                c_area = "Rural"

        prev_doses = 2
        if mapping["prev_doses_idx"] != -1 and mapping["prev_doses_idx"] < len(r):
            num_match = re.search(r'\d+', str(r[mapping["prev_doses_idx"]]))
            if num_match:
                prev_doses = int(num_match.group(0))

        missed_doses = 0
        if mapping["missed_doses_idx"] != -1 and mapping["missed_doses_idx"] < len(r):
            num_match = re.search(r'\d+', str(r[mapping["missed_doses_idx"]]))
            if num_match:
                missed_doses = int(num_match.group(0))

        late_doses = 0
        if mapping["late_doses_idx"] != -1 and mapping["late_doses_idx"] < len(r):
            num_match = re.search(r'\d+', str(r[mapping["late_doses_idx"]]))
            if num_match:
                late_doses = int(num_match.group(0))

        total_doses = 12
        rem_doses = max(total_doses - prev_doses, 0)
        if mapping["rem_doses_idx"] != -1 and mapping["rem_doses_idx"] < len(r):
            num_match = re.search(r'\d+', str(r[mapping["rem_doses_idx"]]))
            if num_match:
                rem_doses = int(num_match.group(0))

        risk_override = None
        if mapping["risk_idx"] != -1 and mapping["risk_idx"] < len(r):
            r_val = str(r[mapping["risk_idx"]]).strip().title()
            if r_val in ("High", "Medium", "Low"):
                risk_override = r_val

        extracted.append({
            "child_id": c_id,
            "name": c_name[:50],
            "parent_name": p_name[:50],
            "age": c_age,
            "phone": c_phone,
            "sex": c_sex,
            "district": c_district,
            "state": c_state,
            "area_type": c_area,
            "previous_doses": prev_doses,
            "previous_missed_doses": missed_doses,
            "previous_late_doses": late_doses,
            "vaccines_remaining": rem_doses,
            "risk_override": risk_override,
        })

    return extracted


# ---------------------------------------------------------------------------
# Cleanup Garbled Entries Endpoint
# ---------------------------------------------------------------------------
@app.delete("/api/children/garbled")
@app.delete("/children/garbled")
async def clean_garbled_children(current_user: dict = Depends(get_current_user)):
    """Disabled: bulk deletion is unsafe when records are shared by area."""
    raise HTTPException(status_code=403, detail="Bulk cleanup is disabled to protect shared area records. No records were deleted.")


# ---------------------------------------------------------------------------
# File & SVG Import Endpoint
# ---------------------------------------------------------------------------
@app.post("/api/children/import-file")
@app.post("/api/children/import-svg")
@app.post("/children/import-file")
@app.post("/children/import-svg")
async def import_file_endpoint(payload: dict, current_user: dict = Depends(get_current_user)):
    try:
        filename = payload.get("filename", "imported_file.xlsx").lower()
        file_base64 = payload.get("file_content_base64", "")
        file_text = payload.get("svg_content", payload.get("file_content_text", ""))

        extracted_child_blocks = []

        raw_bytes = b""
        if file_base64:
            try:
                base64_data = file_base64.split(",")[-1]
                raw_bytes = base64.b64decode(base64_data)
            except Exception:
                raw_bytes = b""

        # 1. Excel XLSX / XLS File
        if filename.endswith(".xlsx") or filename.endswith(".xls") or raw_bytes.startswith(b"PK"):
            table_rows = parse_excel_xlsx_bytes(raw_bytes)
            extracted_child_blocks = extract_children_from_table(table_rows)

        # 2. CSV File
        elif filename.endswith(".csv") or ("," in file_text and "\n" in file_text and not file_text.startswith("<")):
            table_rows = parse_csv_str(file_text or raw_bytes.decode("utf-8", errors="ignore"))
            extracted_child_blocks = extract_children_from_table(table_rows)

        # 3. JSON File
        elif filename.endswith(".json") or (file_text.strip().startswith("[") or file_text.strip().startswith("{")):
            try:
                data_json = json.loads(file_text)
                if isinstance(data_json, dict):
                    data_json = data_json.get("children", data_json.get("data", [data_json]))
                if isinstance(data_json, list):
                    for item in data_json:
                        c_name_val = item.get("name") or item.get("child_name")
                        if isinstance(item, dict) and c_name_val:
                            extracted_child_blocks.append({
                                "child_id": item.get("child_id") or item.get("id"),
                                "name": clean_text_str(c_name_val),
                                "parent_name": clean_text_str(item.get("parent_name")),
                                "age": int(item.get("age", 6)),
                                "phone": str(item.get("phone") or item.get("parent_phone", "9876543210")),
                                "sex": item.get("sex", "Male"),
                                "district": item.get("district", "Delhi Central"),
                                "area_type": item.get("area_type", "Urban"),
                            })
            except Exception:
                pass

        # 4. SVG / XML File
        if not extracted_child_blocks and ("<svg" in file_text.lower() or filename.endswith(".svg")):
            extracted_text = re.findall(r'>([^<]+)<', file_text)
            extracted_text = [clean_text_str(t) for t in extracted_text if clean_text_str(t)]
            meaningful = [t for t in extracted_text if len(t) > 2 and re.search(r'[a-zA-Z]', t)]
            for i, name_str in enumerate(meaningful[:5]):
                extracted_child_blocks.append({
                    "name": name_str[:40],
                    "parent_name": f"Parent of {name_str[:40]}",
                    "age": (i % 12) + 1,
                    "phone": f"987654321{i}",
                    "sex": "Male",
                    "district": "Delhi Central",
                    "area_type": "Urban",
                })

        # Fallback if no valid records extracted
        if not extracted_child_blocks:
            clean_filename = re.sub(r'[^a-zA-Z0-9]', ' ', filename.split(".")[0]).title().strip()
            extracted_child_blocks.append({
                "name": f"Child from {clean_filename or 'Imported Sheet'}",
                "parent_name": f"Parent from {clean_filename or 'Imported Sheet'}",
                "age": 6,
                "phone": "9876543210",
                "sex": "Male",
                "district": "Delhi Central",
                "area_type": "Urban",
            })

        await svg_imports.insert_one({
            "import_id": f"IMP-{uuid.uuid4().hex[:6].upper()}",
            "asha_id": current_user["asha_id"],
            "filename": filename,
            "created_at": datetime.now(timezone.utc),
        })

        created_children_res = []
        record_area = get_record_area(current_user, payload)

        for block in extracted_child_blocks:
            c_name = clean_text_str(block.get("name"))
            if not c_name or not re.search(r'[a-zA-Z]', c_name):
                continue

            child_id = block.get("child_id") or f"CH-{uuid.uuid4().hex[:6].upper()}"
            prev_d = int(block.get("previous_doses", 2))
            rem_d = int(block.get("vaccines_remaining", max(12 - prev_d, 0)))
            due_month = block.get("next_vaccine_due_month") or block.get("due_date") or f"Month {min(prev_d * 2 + 2, 24)}"
            due_dt = block.get("due_date") or (datetime.now(timezone.utc)).strftime("%Y-%m-%d")

            child_doc = {
                "child_id": child_id,
                "asha_id": current_user["asha_id"],
                "name": c_name,
                "child_name": c_name,
                "parent_name": block.get("parent_name") or f"Parent of {c_name}",
                "age": int(block.get("age", 6)),
                "sex": block.get("sex", "Male"),
                "phone": str(block.get("phone", "9876543210")),
                "parent_phone": str(block.get("phone", "9876543210")),
                "district": record_area["district"],
                "state": record_area["state"],
                "assigned_area": record_area["assigned_area"],
                "area_key": record_area["area_key"],
                "area_type": block.get("area_type", "Urban"),
                "mother_education_years": 10,
                "anc_4_plus": "Yes",
                "birth_location": "Hospital",
                "nearest_hospital_distance": 2.5,
                "previous_doses": prev_d,
                "previous_missed_doses": int(block.get("previous_missed_doses", 0)),
                "previous_late_doses": int(block.get("previous_late_doses", 0)),
                "total_vaccine_doses": 12,
                "current_dose_number": min(prev_d + 1, 12),
                "vaccines_remaining": rem_d,
                "due_date": due_dt,
                "next_vaccine_due_month": due_month,
                "status": "active",
                "imported_file": filename,
                "created_at": datetime.now(timezone.utc),
            }

            prediction = predict_dropout_risk(child_doc)
            child_doc["risk_level"] = block.get("risk_override") or prediction["risk_level"]
            child_doc["dropout_probability"] = prediction["dropout_probability"]
            child_doc["prediction"] = prediction

            await children.insert_one(child_doc)
            created_children_res.append(serialize(child_doc))

        return {
            "message": "File content imported to MongoDB successfully",
            "filename": filename,
            "records_created": len(created_children_res),
            "children": created_children_res,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Vaccine Stock & Inventory Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/vaccines")
@app.get("/vaccines")
async def get_vaccine_inventory(current_user: dict = Depends(get_current_user)):
    docs = await vaccine_inventory.find(await inventory_scope_query(current_user)).sort("expiry_date", 1).to_list(1000)
    return [serialize(d) for d in docs]


@app.post("/api/vaccines")
@app.post("/vaccines")
async def create_vaccine_entry(payload: dict, current_user: dict = Depends(get_current_user)):
    try:
        received = int(payload.get("quantity_received", 0))
        used = int(payload.get("quantity_used", 0))
        if received < 0 or used < 0 or used > received:
            raise HTTPException(status_code=400, detail="Quantities must be non-negative, and quantity used cannot exceed quantity received.")
        expiry_date = str(payload.get("expiry_date", "")).strip()
        if used > 0 and expiry_date and expiry_date[:10] < datetime.now(timezone.utc).strftime("%Y-%m-%d"):
            raise HTTPException(status_code=400, detail="Usage cannot be recorded against an expired vaccine batch.")

        record_area = get_record_area(current_user, payload)
        now = datetime.now(timezone.utc)
        batch_id = payload.get("batch_number") or f"BAT-{uuid.uuid4().hex[:6].upper()}"
        audit_log = []
        for action, quantity in (("stock_received", received), ("stock_used", used)):
            if quantity:
                audit_log.append({
                    "action": action,
                    "quantity": quantity,
                    "actor_asha_id": current_user["asha_id"],
                    "actor_name": current_user.get("name", ""),
                    "timestamp": now,
                })

        doc = {
            "asha_id": current_user["asha_id"],
            "state": record_area["state"],
            "district": record_area["district"],
            "assigned_area": record_area["assigned_area"],
            "area_key": record_area["area_key"],
            "vaccine_id": f"VAC-{uuid.uuid4().hex[:6].upper()}",
            "vaccine_name": payload.get("vaccine_name", "BCG"),
            "batch_number": batch_id,
            "quantity_received": received,
            "quantity_used": used,
            "quantity_transferred_in": 0,
            "quantity_transferred_out": 0,
            "expiry_date": payload.get("expiry_date", ""),
            "manufacturer": payload.get("manufacturer", "Serum Institute"),
            "storage_location": payload.get("storage_location", "Primary Health Centre"),
            "notes": payload.get("notes", ""),
            "created_at": now,
            "created_by": current_user["asha_id"],
            "audit_log": audit_log,
        }
        await vaccine_inventory.insert_one(doc)
        return {"message": "Vaccine stock record saved successfully", "vaccine": serialize(doc)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.patch("/api/vaccines/{vaccine_id}")
@app.patch("/vaccines/{vaccine_id}")
async def adjust_vaccine_inventory(vaccine_id: str, payload: dict, current_user: dict = Depends(get_current_user)):
    """Record a stock receipt or usage adjustment with an audit entry."""
    try:
        received_delta = int(payload.get("quantity_received_delta", 0))
        used_delta = int(payload.get("quantity_used_delta", 0))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Quantity adjustments must be whole numbers.")

    if received_delta < 0 or used_delta < 0 or (received_delta == 0 and used_delta == 0):
        raise HTTPException(status_code=400, detail="Provide a positive stock adjustment.")

    identifiers = [{"vaccine_id": vaccine_id}]
    try:
        identifiers.append({"_id": ObjectId(vaccine_id)})
    except Exception:
        pass

    scope = await inventory_scope_query(current_user)
    base_query = combine_query({"$or": identifiers}, scope)
    visible = await vaccine_inventory.find_one(base_query)
    if not visible:
        raise HTTPException(status_code=404, detail="Vaccine stock record not found.")

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    expiry = str(visible.get("expiry_date", ""))[:10]
    if (used_delta or received_delta) and expiry and expiry < today_str:
        raise HTTPException(status_code=400, detail="Stock adjustments are blocked because this vaccine batch has expired. Create a new batch for new stock.")

    now = datetime.now(timezone.utc)
    audit_entries = []
    for action, quantity in (("stock_received", received_delta), ("stock_used", used_delta)):
        if quantity:
            audit_entries.append({
                "action": action,
                "quantity": quantity,
                "actor_asha_id": current_user["asha_id"],
                "actor_name": current_user.get("name", ""),
                "timestamp": now,
            })

    availability_guard = {"$expr": {"$lte": [
        {"$add": [
            {"$ifNull": ["$quantity_used", 0]},
            {"$ifNull": ["$quantity_transferred_out", 0]},
            used_delta,
        ]},
        {"$add": [
            {"$ifNull": ["$quantity_received", 0]},
            {"$ifNull": ["$quantity_transferred_in", 0]},
            received_delta,
        ]},
    ]}}
    result = await vaccine_inventory.update_one(
        combine_query(base_query, availability_guard),
        {
            "$inc": {"quantity_received": received_delta, "quantity_used": used_delta},
            "$push": {"audit_log": {"$each": audit_entries}},
        },
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=400, detail="Stock usage cannot exceed available quantity (after transfers).")

    updated = await vaccine_inventory.find_one(base_query)
    return {"message": "Inventory adjustment recorded successfully.", "vaccine": serialize(updated)}


@app.post("/api/vaccines/transfer")
@app.post("/vaccines/transfer")
async def transfer_vaccine_stock(payload: dict, admin: dict = Depends(get_current_admin)):
    """Transfer a batch between areas atomically; only administrators may transfer stock."""
    try:
        quantity = int(payload.get("quantity", 0))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Transfer quantity must be a whole number.")
    if quantity <= 0:
        raise HTTPException(status_code=400, detail="Transfer quantity must be greater than zero.")

    source_id = str(payload.get("source_vaccine_id", "")).strip()
    if not source_id:
        raise HTTPException(status_code=400, detail="Select a source batch.")
    source_ids = [{"vaccine_id": source_id}]
    try:
        source_ids.append({"_id": ObjectId(source_id)})
    except Exception:
        pass

    destination = get_record_area(admin, payload)
    transfer_id = f"TRF-{uuid.uuid4().hex[:10].upper()}"
    now = datetime.now(timezone.utc)
    client = vaccine_inventory.database.client

    # Atlas uses a replica set and supports transactions. This keeps source and
    # destination stock changes together: either both commit or neither does.
    async with await client.start_session() as session:
        async with session.start_transaction():
            source = await vaccine_inventory.find_one({"$or": source_ids}, session=session)
            if not source:
                raise HTTPException(status_code=404, detail="Source vaccine batch not found.")

            source_available = (
                int(source.get("quantity_received", 0) or 0)
                + int(source.get("quantity_transferred_in", 0) or 0)
                - int(source.get("quantity_used", 0) or 0)
                - int(source.get("quantity_transferred_out", 0) or 0)
            )
            if quantity > source_available:
                raise HTTPException(status_code=400, detail="Transfer quantity exceeds available source stock.")

            source_expiry = str(source.get("expiry_date", ""))[:10]
            today_str = now.strftime("%Y-%m-%d")
            if source_expiry and source_expiry < today_str:
                raise HTTPException(status_code=400, detail="Expired batches cannot be transferred as usable stock.")

            try:
                source_area = get_area_identity(source)
            except HTTPException:
                raise HTTPException(status_code=400, detail="Source batch has incomplete area details and cannot be transferred safely.")
            if source_area == get_area_identity(destination):
                raise HTTPException(status_code=400, detail="Choose a destination different from the source area.")

            source_audit = {
                "action": "transfer_out",
                "quantity": quantity,
                "transfer_id": transfer_id,
                "destination_state": destination["state"],
                "destination_district": destination["district"],
                "destination_area": destination["assigned_area"],
                "actor_asha_id": admin["asha_id"],
                "actor_name": admin.get("name", ""),
                "timestamp": now,
            }
            source_guard = {"$expr": {"$gte": [
                {"$subtract": [
                    {"$subtract": [
                        {"$add": [
                            {"$ifNull": ["$quantity_received", 0]},
                            {"$ifNull": ["$quantity_transferred_in", 0]},
                        ]},
                        {"$ifNull": ["$quantity_used", 0]},
                    ]},
                    {"$ifNull": ["$quantity_transferred_out", 0]},
                ]},
                quantity,
            ]}}
            source_update = await vaccine_inventory.update_one(
                combine_query({"_id": source["_id"]}, source_guard),
                {
                    "$inc": {"quantity_transferred_out": quantity},
                    "$push": {"audit_log": source_audit},
                },
                session=session,
            )
            if source_update.matched_count != 1:
                raise HTTPException(status_code=409, detail="Source stock changed during transfer. Refresh and try again.")

            destination_doc = {
                "asha_id": admin["asha_id"],
                "state": destination["state"],
                "district": destination["district"],
                "assigned_area": destination["assigned_area"],
                "area_key": destination["area_key"],
                "vaccine_id": f"VAC-{uuid.uuid4().hex[:6].upper()}",
                "vaccine_name": source.get("vaccine_name", "Unknown vaccine"),
                "batch_number": source.get("batch_number", ""),
                "quantity_received": 0,
                "quantity_used": 0,
                "quantity_transferred_in": quantity,
                "quantity_transferred_out": 0,
                "expiry_date": source.get("expiry_date", ""),
                "manufacturer": source.get("manufacturer", ""),
                "storage_location": payload.get("storage_location") or source.get("storage_location", ""),
                "notes": f"Transferred from {source.get('assigned_area', 'source area')} | Transfer {transfer_id}",
                "created_at": now,
                "created_by": admin["asha_id"],
                "transfer_id": transfer_id,
                "audit_log": [{
                    "action": "transfer_in",
                    "quantity": quantity,
                    "transfer_id": transfer_id,
                    "source_state": source.get("state", ""),
                    "source_district": source.get("district", ""),
                    "source_area": source.get("assigned_area", ""),
                    "actor_asha_id": admin["asha_id"],
                    "actor_name": admin.get("name", ""),
                    "timestamp": now,
                }],
            }
            await vaccine_inventory.insert_one(destination_doc, session=session)

    return {
        "message": f"Transferred {quantity} units successfully.",
        "transfer_id": transfer_id,
        "destination_vaccine": serialize(destination_doc),
    }


# ---------------------------------------------------------------------------
# Priority & Analytics
# ---------------------------------------------------------------------------
@app.get("/api/priority")
@app.get("/priority")
async def get_priority(filter: str = Query(default="All"), current_user: dict = Depends(get_current_user)):
    docs = await children.find(area_scope_query(current_user)).to_list(1000)

    for d in docs:
        d["_id"] = str(d["_id"])

    if filter in ("High Risk", "High"):
        docs = [d for d in docs if d.get("risk_level") == "High"]
    elif filter in ("Medium Risk", "Medium"):
        docs = [d for d in docs if d.get("risk_level") == "Medium"]
    elif filter in ("Low Risk", "Low"):
        docs = [d for d in docs if d.get("risk_level") == "Low"]

    risk_order = {"High": 0, "Medium": 1, "Low": 2}
    docs.sort(key=lambda d: (risk_order.get(d.get("risk_level", "Low"), 3), -d.get("dropout_probability", 0)))

    for i, d in enumerate(docs):
        d["priority_rank"] = i + 1

    return docs


def normalize_vaccine_key(name: str) -> str:
    s = str(name).lower().replace(" ", "").replace("-", "").replace("/", "")
    if "bcg" in s:
        return "bcg"
    if "opv" in s or "polio" in s:
        return "opv"
    if "hep" in s or "hepatitis" in s:
        return "hepB"
    if "penta" in s:
        return "pentavalent"
    if "rota" in s:
        return "rotavirus"
    if "pcv" in s or "pneumo" in s:
        return "pcv"
    if "ipv" in s:
        return "ipv"
    if "mr" in s or "measles" in s or "rubella" in s:
        return "mr"
    if "dpt" in s or "booster" in s:
        return "dpt"
    return s


@app.get("/api/analytics/summary")
@app.get("/analytics/summary")
async def get_analytics(current_user: dict = Depends(get_current_user)):
    docs = await children.find(area_scope_query(current_user)).to_list(2000)
    total = len(docs)
    high = sum(1 for d in docs if d.get("risk_level") == "High")
    med = sum(1 for d in docs if d.get("risk_level") == "Medium")
    low = sum(1 for d in docs if d.get("risk_level") == "Low")

    completed = sum(max(d.get("previous_doses", 0) - d.get("previous_missed_doses", 0) - d.get("previous_late_doses", 0), 0) for d in docs)
    missed = sum(d.get("previous_missed_doses", 0) for d in docs)
    late = sum(d.get("previous_late_doses", 0) for d in docs)
    pending = sum(d.get("vaccines_remaining", 0) for d in docs)
    vaccinated = sum(1 for d in docs if d.get("vaccines_remaining", 0) == 0)

    task_docs = await tasks.find(await task_scope_query(current_user)).to_list(2000)
    p_tasks = sum(1 for t in task_docs if t.get("status") == "Pending")
    ip_tasks = sum(1 for t in task_docs if t.get("status") == "In Progress")
    c_tasks = sum(1 for t in task_docs if t.get("status") == "Completed")

    inv_docs = await vaccine_inventory.find(await inventory_scope_query(current_user)).to_list(2000)
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    w_str = (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d")
    m_str = (datetime.now(timezone.utc) + timedelta(days=30)).strftime("%Y-%m-%d")

    def calc_inventory_expiry(doc_list, v_key="all"):
        expired = 0
        exp_w = 0
        exp_m = 0
        for d in doc_list:
            if v_key != "all" and normalize_vaccine_key(d.get("vaccine_name", "")) != v_key:
                continue
            exp_date = d.get("expiry_date", "")
            rec = int(d.get("quantity_received", 0))
            used = int(d.get("quantity_used", 0))
            transferred_in = int(d.get("quantity_transferred_in", 0))
            transferred_out = int(d.get("quantity_transferred_out", 0))
            rem = max(rec + transferred_in - used - transferred_out, 0)
            if not exp_date:
                continue
            if exp_date < today_str:
                expired += rem if rem > 0 else 1
            elif today_str <= exp_date <= w_str:
                exp_w += rem if rem > 0 else 1
            elif w_str < exp_date <= m_str:
                exp_m += rem if rem > 0 else 1
        return expired, exp_w, exp_m

    all_expired, all_exp_w, all_exp_m = calc_inventory_expiry(inv_docs, "all")

    total_rec_v = sum(d.get("quantity_received", 0) for d in inv_docs) if inv_docs else total * 12
    total_used_v = sum(d.get("quantity_used", 0) for d in inv_docs) if inv_docs else completed
    total_transferred_in_v = sum(d.get("quantity_transferred_in", 0) for d in inv_docs)
    total_transferred_out_v = sum(d.get("quantity_transferred_out", 0) for d in inv_docs)

    vaccines_config = [
        {"id": "bcg", "name": "BCG", "target_age": "At Birth", "dose_num": 1},
        {"id": "opv", "name": "OPV", "target_age": "At Birth, 6, 10, 14 Wks", "dose_num": 2},
        {"id": "hepB", "name": "Hepatitis B", "target_age": "At Birth", "dose_num": 1},
        {"id": "pentavalent", "name": "Pentavalent", "target_age": "6, 10, 14 Wks", "dose_num": 3},
        {"id": "rotavirus", "name": "Rotavirus", "target_age": "6, 10, 14 Wks", "dose_num": 3},
        {"id": "pcv", "name": "PCV", "target_age": "6, 14 Wks & 9 Mos", "dose_num": 3},
        {"id": "ipv", "name": "IPV", "target_age": "6 & 14 Wks", "dose_num": 2},
        {"id": "mr", "name": "Measles / MR", "target_age": "9 & 16-24 Mos", "dose_num": 2},
        {"id": "dpt", "name": "DPT Booster", "target_age": "16-24 Mos & 5 Yrs", "dose_num": 2},
    ]

    by_vaccine = {}
    for v in vaccines_config:
        vid = v["id"]
        v_comp = sum(1 for d in docs if d.get("previous_doses", 0) >= v["dose_num"]) if total > 0 else 0
        v_pend = max(total - v_comp, 0)
        v_late = sum(1 for d in docs if d.get("previous_late_doses", 0) > 0 and d.get("previous_doses", 0) < v["dose_num"]) if total > 0 else 0
        v_missed = sum(1 for d in docs if d.get("previous_missed_doses", 0) > 0 and d.get("previous_doses", 0) < v["dose_num"]) if total > 0 else 0
        
        v_high = sum(1 for d in docs if d.get("risk_level") == "High" and d.get("previous_doses", 0) < v["dose_num"])
        v_med = sum(1 for d in docs if d.get("risk_level") == "Medium" and d.get("previous_doses", 0) < v["dose_num"])
        v_low = max(total - v_high - v_med, 0)

        v_expired, v_exp_w, v_exp_m = calc_inventory_expiry(inv_docs, vid)
        
        by_vaccine[vid] = {
            "name": v["name"],
            "target_age": v["target_age"],
            "expired_vaccines": v_expired,
            "expiry_in_week": v_exp_w,
            "expiry_in_month": v_exp_m,
            "vaccinations_completed": v_comp,
            "vaccinations_pending": v_pend,
            "vaccinations_late": v_late,
            "vaccinations_missed": v_missed,
            "high_risk": v_high,
            "medium_risk": v_med,
            "low_risk": v_low,
        }

    return {
        "total_children": total,
        "high_risk": high,
        "medium_risk": med,
        "low_risk": low,
        "vaccinated_children": vaccinated,
        "children_left_for_vaccination": max(total - vaccinated, 0),
        "vaccinations_completed": completed,
        "vaccinations_missed": missed,
        "vaccinations_late": late,
        "vaccinations_pending": pending,
        "pending_tasks": p_tasks,
        "in_progress_tasks": ip_tasks,
        "completed_tasks": c_tasks,
        "visits_completed": c_tasks,
        "vaccines_received": total_rec_v,
        "vaccines_used": total_used_v,
        "vaccines_not_used": max(total_rec_v + total_transferred_in_v - total_used_v - total_transferred_out_v, 0),
        "vaccines_transferred_in": total_transferred_in_v,
        "vaccines_transferred_out": total_transferred_out_v,
        "expired_vaccines": all_expired,
        "expiry_in_week": all_exp_w,
        "expiry_in_month": all_exp_m,
        "by_vaccine": by_vaccine,
    }


@app.post("/predict")
def predict_endpoint(payload: dict, current_user: dict = Depends(get_current_user)):
    return run_prediction(payload)


# ---------------------------------------------------------------------------
# Chatbot Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/chat")
@app.post("/api/chatbot/ask")
async def chat_endpoint(payload: dict, current_user: dict = Depends(get_current_user)):
    user_msg = payload.get("message", payload.get("question", ""))
    if not user_msg:
        raise HTTPException(status_code=400, detail="Message/question field is required.")
    return process_chat_message(user_msg)