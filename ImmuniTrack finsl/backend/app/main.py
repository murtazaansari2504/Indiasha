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

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
from bson import ObjectId

from app.database import children, tasks, predictions, vaccine_inventory, svg_imports, ensure_indexes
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
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"status": "online", "service": "INDIAsha API"}


# ---------------------------------------------------------------------------
# Manual Alert Trigger Endpoint
# ---------------------------------------------------------------------------
@app.post("/api/alerts/trigger-now")
async def trigger_alerts_endpoint():
    result = await scan_and_dispatch_alerts()
    return result


# ---------------------------------------------------------------------------
# Tasks Endpoints & CSV Export
# ---------------------------------------------------------------------------
@app.get("/api/tasks/export")
@app.get("/tasks/export")
async def export_tasks_csv():
    """Fetches all tasks with child details from MongoDB and streams as CSV."""
    docs = await tasks.find({}).to_list(5000)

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
async def get_tasks(status: str = Query(default="All")):
    query = {}
    if status and status != "All":
        query["status"] = status
    docs = await tasks.find(query).to_list(1000)
    return [serialize(d) for d in docs]


@app.patch("/api/tasks/{task_id}")
async def update_task(task_id: str, payload: dict):
    res = await tasks.update_one(
        {"_id": ObjectId(task_id)},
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
async def create_child(payload: dict):
    try:
        child_id = payload.get("child_id") or f"CH-{uuid.uuid4().hex[:6].upper()}"
        prev_doses = int(payload.get("previous_doses", 0))
        total_doses = int(payload.get("total_vaccine_doses", 12))
        
        remaining = max(total_doses - prev_doses, 0)
        current_dose = min(prev_doses + 1, total_doses)
        c_name = payload.get("name") or payload.get("child_name") or ""
        phone_num = str(payload.get("phone") or payload.get("parent_phone") or "9876543210")
        due_val = payload.get("due_date") or payload.get("next_vaccine_due_month") or (datetime.now(timezone.utc)).strftime("%Y-%m-%d")

        child_doc = {
            **payload,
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
            "dropout_probability": prediction["dropout_probability"],
            "risk_level": prediction["risk_level"],
            "top_factors": prediction.get("top_factors", []),
            "created_at": datetime.now(timezone.utc),
        })

        if prediction["risk_level"] in ("High", "Medium"):
            await tasks.insert_one({
                "child_id": child_id,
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/children")
@app.get("/children")
async def get_children(risk: str = Query(default="All"), search: str = Query(default="")):
    query = {}
    if risk and risk != "All":
        query["risk_level"] = risk
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"child_id": {"$regex": search, "$options": "i"}},
            {"parent_name": {"$regex": search, "$options": "i"}},
        ]

    docs = await children.find(query).to_list(1000)
    clean_docs = [
        d for d in docs
        if d.get("name") and re.search(r'[a-zA-Z]', str(d.get("name", ""))) and not re.search(r'[\x00-\x1f\x7f-\xff\ufffd]', str(d.get("name", "")))
    ]
    return [serialize(d) for d in clean_docs]


async def find_child_by_id(child_id: str):
    if not child_id:
        return None
    doc = await children.find_one({"child_id": child_id})
    if not doc:
        doc = await children.find_one({"_id": child_id})
    if not doc:
        doc = await children.find_one({"id": child_id})
    if not doc:
        try:
            from bson import ObjectId
            doc = await children.find_one({"_id": ObjectId(child_id)})
        except Exception:
            pass
    return doc


@app.get("/api/children/{child_id}")
@app.get("/children/{child_id}")
async def get_child_details(child_id: str):
    doc = await find_child_by_id(child_id)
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
async def record_vaccination(child_id: str, payload: dict = None):
    doc = await find_child_by_id(child_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Child not found")

    real_child_id = doc.get("child_id", child_id)
    doc_id = doc["_id"]

    new_prev = doc.get("previous_doses", 0) + 1
    total = doc.get("total_vaccine_doses", 12)
    remaining = max(total - new_prev, 0)

    await children.update_one(
        {"_id": doc_id},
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
        {"$or": [{"child_id": real_child_id}, {"child_id": str(doc_id)}], "status": {"$ne": "Completed"}},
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
async def clean_garbled_children():
    """Purges any child records with unprintable or garbled binary names."""
    all_docs = await children.find({}).to_list(5000)
    garbled_ids = []
    for d in all_docs:
        name = d.get("name", "")
        if not re.search(r'[a-zA-Z]', name) or re.search(r'[\x00-\x1f\x7f-\xff\ufffd]', name) or re.search(r'[\?=\+\[\]\{\}<>~`\\\/]{3,}', name):
            garbled_ids.append(d["_id"])
            
    if garbled_ids:
        res = await children.delete_many({"_id": {"$in": garbled_ids}})
        return {"message": "Garbled entries purged successfully", "deleted_count": res.deleted_count}
    return {"message": "No garbled entries found", "deleted_count": 0}


# ---------------------------------------------------------------------------
# File & SVG Import Endpoint
# ---------------------------------------------------------------------------
@app.post("/api/children/import-file")
@app.post("/api/children/import-svg")
@app.post("/children/import-file")
@app.post("/children/import-svg")
async def import_file_endpoint(payload: dict):
    try:
        # Purge existing garbled entries first
        all_docs = await children.find({}).to_list(5000)
        garbled_ids = [d["_id"] for d in all_docs if not re.search(r'[a-zA-Z]', d.get("name", "")) or re.search(r'[\x00-\x1f\x7f-\xff\ufffd]', d.get("name", "")) or re.search(r'[\?=\+\[\]\{\}<>~`\\\/]{3,}', d.get("name", ""))]
        if garbled_ids:
            await children.delete_many({"_id": {"$in": garbled_ids}})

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
            "filename": filename,
            "created_at": datetime.now(timezone.utc),
        })

        created_children_res = []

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
                "name": c_name,
                "child_name": c_name,
                "parent_name": block.get("parent_name") or f"Parent of {c_name}",
                "age": int(block.get("age", 6)),
                "sex": block.get("sex", "Male"),
                "phone": str(block.get("phone", "9876543210")),
                "parent_phone": str(block.get("phone", "9876543210")),
                "district": block.get("district", "Delhi Central"),
                "state": block.get("state", "Delhi"),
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Vaccine Stock & Inventory Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/vaccines")
@app.get("/vaccines")
async def get_vaccine_inventory():
    docs = await vaccine_inventory.find({}).sort("expiry_date", 1).to_list(1000)
    return [serialize(d) for d in docs]


@app.post("/api/vaccines")
@app.post("/vaccines")
async def create_vaccine_entry(payload: dict):
    try:
        batch_id = payload.get("batch_number") or f"BAT-{uuid.uuid4().hex[:6].upper()}"
        doc = {
            "vaccine_id": f"VAC-{uuid.uuid4().hex[:6].upper()}",
            "vaccine_name": payload.get("vaccine_name", "BCG"),
            "batch_number": batch_id,
            "quantity_received": int(payload.get("quantity_received", 0)),
            "quantity_used": int(payload.get("quantity_used", 0)),
            "expiry_date": payload.get("expiry_date", ""),
            "manufacturer": payload.get("manufacturer", "Serum Institute"),
            "storage_location": payload.get("storage_location", "Primary Health Centre"),
            "notes": payload.get("notes", ""),
            "created_at": datetime.now(timezone.utc),
        }
        await vaccine_inventory.insert_one(doc)
        return {
            "message": "Vaccine stock record saved successfully",
            "vaccine": serialize(doc),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Priority & Analytics
# ---------------------------------------------------------------------------
@app.get("/api/priority")
@app.get("/priority")
async def get_priority(filter: str = Query(default="All")):
    docs = await children.find({}).to_list(1000)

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
async def get_analytics():
    docs = await children.find({}).to_list(2000)
    total = len(docs)
    high = sum(1 for d in docs if d.get("risk_level") == "High")
    med = sum(1 for d in docs if d.get("risk_level") == "Medium")
    low = sum(1 for d in docs if d.get("risk_level") == "Low")

    completed = sum(max(d.get("previous_doses", 0) - d.get("previous_missed_doses", 0) - d.get("previous_late_doses", 0), 0) for d in docs)
    missed = sum(d.get("previous_missed_doses", 0) for d in docs)
    late = sum(d.get("previous_late_doses", 0) for d in docs)
    pending = sum(d.get("vaccines_remaining", 0) for d in docs)
    vaccinated = sum(1 for d in docs if d.get("vaccines_remaining", 0) == 0)

    task_docs = await tasks.find({}).to_list(2000)
    p_tasks = sum(1 for t in task_docs if t.get("status") == "Pending")
    ip_tasks = sum(1 for t in task_docs if t.get("status") == "In Progress")
    c_tasks = sum(1 for t in task_docs if t.get("status") == "Completed")

    inv_docs = await vaccine_inventory.find({}).to_list(2000)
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
            rem = max(rec - used, 0)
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
        "vaccines_not_used": max(total_rec_v - total_used_v, 0),
        "expired_vaccines": all_expired,
        "expiry_in_week": all_exp_w,
        "expiry_in_month": all_exp_m,
        "by_vaccine": by_vaccine,
    }


@app.post("/predict")
def predict_endpoint(payload: dict):
    return run_prediction(payload)


# ---------------------------------------------------------------------------
# Chatbot Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/chat")
@app.post("/api/chatbot/ask")
async def chat_endpoint(payload: dict):
    user_msg = payload.get("message", payload.get("question", ""))
    if not user_msg:
        raise HTTPException(status_code=400, detail="Message/question field is required.")
    return process_chat_message(user_msg)