
import csv
import io
import re
import secrets
import string
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from pwdlib import PasswordHash

from app.config import JWT_SECRET_KEY, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES
from app.database import asha_workers

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
password_hash = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)


# -------------------- REQUEST MODELS --------------------

class LoginRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=16)
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class CreateAshaRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=10, max_length=16)
    asha_id: str | None = Field(default=None, min_length=3, max_length=40)
    state: str = Field(min_length=2, max_length=100)
    district: str = Field(min_length=2, max_length=100)
    assigned_area: str = Field(min_length=1, max_length=120)


# -------------------- HELPER FUNCTIONS --------------------

def normalize_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")

    if len(digits) == 12 and digits.startswith("91"):
        return digits[-10:]

    if len(digits) == 11 and digits.startswith("0"):
        return digits[-10:]

    return digits


def public_user(user: dict) -> dict:
    return {
        "name": user["name"],
        "asha_id": user["asha_id"],
        "phone": user["phone"],
        "state": user.get("state", ""),
        "district": user.get("district", ""),
        "assigned_area": user.get("assigned_area", ""),
        "role": user.get("role", "asha"),
    }


def create_access_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)

    return jwt.encode(
        {
            "sub": user_id,
            "iat": now,
            "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        },
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM,
    )


def generate_initial_password(length: int = 16) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%&*"

    while True:
        value = "".join(secrets.choice(alphabet) for _ in range(length))

        if (
            any(c.islower() for c in value)
            and any(c.isupper() for c in value)
            and any(c.isdigit() for c in value)
            and any(c in "!@#$%&*" for c in value)
        ):
            return value


# -------------------- AUTHENTICATION DEPENDENCIES --------------------

async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
        )

        user_id = payload.get("sub")

        if not user_id:
            raise ValueError("Missing subject")

    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await asha_workers.find_one({"asha_id": user_id})

    if not user or not user.get("is_active", False):
        raise HTTPException(
            status_code=401,
            detail="Account is unavailable.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


async def get_current_admin(
    current_user: dict = Depends(get_current_user),
):
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator access required.",
        )

    return current_user


# -------------------- LOGIN --------------------

@router.post("/login")
async def login(payload: LoginRequest):
    phone = normalize_phone(payload.phone)

    if len(phone) != 10:
        raise HTTPException(
            status_code=401,
            detail="Invalid phone number or password.",
        )

    user = await asha_workers.find_one({"phone": phone})

    if (
        not user
        or not user.get("is_active", False)
        or not user.get("password_hash")
        or not password_hash.verify(
            payload.password,
            user["password_hash"],
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid phone number or password.",
        )

    return {
        "access_token": create_access_token(user["asha_id"]),
        "token_type": "bearer",
        **public_user(user),
    }


# -------------------- CURRENT USER PROFILE --------------------

@router.get("/me")
async def get_me(
    current_user: dict = Depends(get_current_user),
):
    return public_user(current_user)


# -------------------- CHANGE PASSWORD --------------------

@router.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    current_user: dict = Depends(get_current_user),
):
    # Only ASHA workers can use self-service password change.
    if current_user.get("role") != "asha":
        raise HTTPException(
            status_code=403,
            detail="Only ASHA workers can change passwords.",
        )

    # Verify the existing password.
    if not password_hash.verify(
        payload.current_password,
        current_user["password_hash"],
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect.",
        )

    # Prevent reusing the same password.
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=400,
            detail="New password must be different from current password.",
        )

    # Hash the new password before storing it.
    new_hash = password_hash.hash(payload.new_password)

    await asha_workers.update_one(
        {
            "_id": current_user["_id"],
            "role": "asha",
            "is_active": True,
        },
        {
            "$set": {
                "password_hash": new_hash,
                "password_changed_at": datetime.now(timezone.utc),
            }
        },
    )

    return {
        "message": "Password changed successfully.",
    }


# -------------------- CREATE SINGLE ASHA ACCOUNT --------------------

@router.post("/admin/asha")
async def create_asha(
    payload: CreateAshaRequest,
    admin: dict = Depends(get_current_admin),
):
    phone = normalize_phone(payload.phone)

    if len(phone) != 10:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid 10-digit Indian phone number.",
        )

    asha_id = (
        payload.asha_id
        or f"ASHA-{secrets.token_hex(4).upper()}"
    ).strip().upper()

    existing = await asha_workers.find_one(
        {
            "$or": [
                {"phone": phone},
                {"asha_id": asha_id},
            ]
        }
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Phone number or ASHA ID already exists.",
        )

    initial_password = generate_initial_password()

    worker = {
        "asha_id": asha_id,
        "name": payload.name.strip(),
        "phone": phone,
        "password_hash": password_hash.hash(initial_password),
        "state": payload.state.strip(),
        "district": payload.district.strip(),
        "assigned_area": payload.assigned_area.strip(),
        "role": "asha",
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
        "created_by": admin["asha_id"],
    }

    await asha_workers.insert_one(worker)

    return {
        "message": "ASHA account created. Share this initial password securely once.",
        "asha": public_user(worker),
        "initial_password": initial_password,
    }


# -------------------- BULK ASHA ACCOUNT CREATION --------------------

@router.post("/admin/asha/bulk-csv")
async def bulk_create_asha(
    file: UploadFile = File(...),
    admin: dict = Depends(get_current_admin),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Upload a CSV file.",
        )

    raw = await file.read()

    if len(raw) > 1_000_000:
        raise HTTPException(
            status_code=413,
            detail="CSV must be smaller than 1 MB.",
        )

    try:
        decoded = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="CSV must be UTF-8 encoded.",
        )

    rows = csv.DictReader(io.StringIO(decoded))

    required = {
        "name",
        "phone",
        "state",
        "district",
        "assigned_area",
    }

    if (
        not rows.fieldnames
        or not required.issubset({h.strip() for h in rows.fieldnames})
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "CSV columns required: "
                "name,phone,state,district,assigned_area "
                "(asha_id optional)."
            ),
        )

    created = []
    errors = []

    for line_no, row in enumerate(rows, start=2):
        row = {
            str(k).strip(): (v or "").strip()
            for k, v in row.items()
            if k
        }

        phone = normalize_phone(row.get("phone", ""))

        asha_id = (
            row.get("asha_id")
            or f"ASHA-{secrets.token_hex(4).upper()}"
        ).strip().upper()

        if (
            not all(
                row.get(k)
                for k in (
                    "name",
                    "state",
                    "district",
                    "assigned_area",
                )
            )
            or len(phone) != 10
        ):
            errors.append({
                "line": line_no,
                "reason": "Missing required field or invalid 10-digit phone.",
            })
            continue

        existing = await asha_workers.find_one(
            {
                "$or": [
                    {"phone": phone},
                    {"asha_id": asha_id},
                ]
            }
        )

        if existing:
            errors.append({
                "line": line_no,
                "reason": "Phone number or ASHA ID already exists.",
            })
            continue

        initial_password = generate_initial_password()

        worker = {
            "asha_id": asha_id,
            "name": row["name"],
            "phone": phone,
            "password_hash": password_hash.hash(initial_password),
            "state": row["state"],
            "district": row["district"],
            "assigned_area": row["assigned_area"],
            "role": "asha",
            "is_active": True,
            "created_at": datetime.now(timezone.utc),
            "created_by": admin["asha_id"],
        }

        await asha_workers.insert_one(worker)

        created.append({
            **public_user(worker),
            "initial_password": initial_password,
        })

    return {
        "created_count": len(created),
        "error_count": len(errors),
        "created_accounts": created,
        "errors": errors,
    }


# -------------------- LIST ASHA ACCOUNTS --------------------

@router.get("/admin/asha")
async def list_asha_accounts(
    admin: dict = Depends(get_current_admin),
):
    cursor = asha_workers.find(
        {},
        {"password_hash": 0},
    ).sort("created_at", -1)

    return [
        dict(doc, _id=str(doc["_id"]))
        for doc in await cursor.to_list(2000)
    ]


# -------------------- ACTIVATE / DEACTIVATE ASHA --------------------

@router.patch("/admin/asha/{asha_id}/status")
async def set_asha_status(
    asha_id: str,
    is_active: bool,
    admin: dict = Depends(get_current_admin),
):
    if asha_id == admin["asha_id"]:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own admin account.",
        )

    result = await asha_workers.update_one(
        {
            "asha_id": asha_id,
            "role": "asha",
        },
        {
            "$set": {
                "is_active": is_active,
            }
        },
    )

    if not result.matched_count:
        raise HTTPException(
            status_code=404,
            detail="ASHA account not found.",
        )

    return {
        "message": "Account status updated.",
        "is_active": is_active,
    }


# -------------------- ADMIN PASSWORD RESET --------------------

@router.post("/admin/asha/{asha_id}/reset-password")
async def reset_asha_password(
    asha_id: str,
    admin: dict = Depends(get_current_admin),
):
    initial_password = generate_initial_password()

    result = await asha_workers.update_one(
        {
            "asha_id": asha_id,
            "role": "asha",
        },
        {
            "$set": {
                "password_hash": password_hash.hash(initial_password),
                "password_reset_at": datetime.now(timezone.utc),
            }
        },
    )

    if not result.matched_count:
        raise HTTPException(
            status_code=404,
            detail="ASHA account not found.",
        )

    return {
        "message": "Password reset. Share this password securely once.",
        "initial_password": initial_password,
    }
