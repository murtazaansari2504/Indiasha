import asyncio
import getpass
import re
from datetime import datetime, timezone

from app.auth import password_hash
from app.database import asha_workers, client


def normalize_phone(value: str) -> str:
    return re.sub(r"\D", "", value or "")


async def main():
    print("Create the first ImmuniTrack administrator account.")
    name = input("Administrator name: ").strip()
    phone = normalize_phone(input("Phone (10 digits): "))
    asha_id = input("Admin ID (e.g. ADMIN-001): ").strip().upper() or "ADMIN-001"
    password = getpass.getpass("Strong password (minimum 12 characters): ")
    confirm = getpass.getpass("Confirm password: ")

    if len(name) < 2 or len(phone) != 10:
        raise SystemExit("Name or phone number is invalid.")
    if len(password) < 12 or password != confirm:
        raise SystemExit("Passwords must match and contain at least 12 characters.")

    if await asha_workers.find_one({"$or": [{"role": "admin"}, {"phone": phone}, {"asha_id": asha_id}]}):
        raise SystemExit("An admin, phone number, or ID already exists. No changes made.")

    await asha_workers.insert_one({
        "asha_id": asha_id,
        "name": name,
        "phone": phone,
        "password_hash": password_hash.hash(password),
        "role": "admin",
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
    })
    print("Administrator created successfully. Keep these credentials private.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    finally:
        client.close()
