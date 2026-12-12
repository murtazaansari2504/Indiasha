import os
from datetime import datetime, timezone
from twilio.rest import Client
from app.database import children
from app.config import (
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
)

# 4 Automated Reminder Milestones
MILESTONES = [
    {"key": "1_month",  "min_days": 28, "max_days": 30, "label": "in 1 month"},
    {"key": "1_week",   "min_days": 6,  "max_days": 7,  "label": "in 1 week"},
    {"key": "2_days",   "min_days": 1,  "max_days": 2,  "label": "in 2 days"},
    {"key": "due_date", "min_days": 0,  "max_days": 0,  "label": "today"},
]


def parse_date(date_val):
    """Safely converts string dates or datetime objects to timezone-aware datetimes."""
    if isinstance(date_val, str):
        cleaned_date = date_val.strip()
        if len(cleaned_date) == 7:  # Format: "2026-08" -> Defaults to 1st of the month
            dt = datetime.strptime(f"{cleaned_date}-01", "%Y-%m-%d")
        elif len(cleaned_date) == 10:  # Format: "2026-08-22"
            dt = datetime.strptime(cleaned_date, "%Y-%m-%d")
        else:
            dt = datetime.fromisoformat(cleaned_date.replace("Z", "+00:00"))
    elif isinstance(date_val, datetime):
        dt = date_val
    else:
        raise ValueError(f"Unknown date format: {date_val}")
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def format_phone_number(phone_raw: str) -> str:
    """Ensures 10-digit Indian numbers receive the +91 country prefix for Twilio."""
    phone_str = str(phone_raw).strip().replace(" ", "").replace("-", "")
    if phone_str.startswith("+91"):
        return phone_str
    if phone_str.startswith("91") and len(phone_str) == 12:
        return f"+{phone_str}"
    if len(phone_str) == 10:
        return f"+91{phone_str}"
    if not phone_str.startswith("+"):
        return f"+91{phone_str}"
    return phone_str


async def scan_and_dispatch_alerts():
    """
    Scans MongoDB Atlas children collection across 4 distinct milestones:
    - 1 month before (28-30 days)
    - 1 week before (6-7 days)
    - 2 days before (1-2 days)
    - On the due date (0 days)
    """
    print(f"\n[ALERT SERVICE] Multi-stage scan initiated at {datetime.now(timezone.utc).isoformat()}...")

    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN:
        print("  [WARN] Twilio credentials missing from environment. Skipping.")
        return {"status": "error", "message": "Twilio credentials missing"}

    try:
        twilio_client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        now = datetime.now(timezone.utc)
        
        child_docs = await children.find({"status": "active"}).to_list(2000)
        print(f"  Fetched {len(child_docs)} record(s) from MongoDB.")

        notified_count = 0

        for child in child_docs:
            due_date_raw = child.get("due_date") or child.get("next_vaccine_due_month")
            if not due_date_raw:
                continue

            try:
                due_date = parse_date(due_date_raw)
            except Exception as err:
                print(f"  [ERROR] {child.get('child_id')}: Invalid due_date format -> {err}")
                continue

            days_until_due = (due_date.date() - now.date()).days
            sent_reminders = child.get("sent_reminders", [])

            # Check if current day difference matches one of the 4 milestone intervals
            matching_milestone = None
            for m in MILESTONES:
                if m["min_days"] <= days_until_due <= m["max_days"]:
                    matching_milestone = m
                    break

            if not matching_milestone:
                continue

            stage_key = matching_milestone["key"]

            # Prevent duplicate alerts for the same milestone stage
            if stage_key in sent_reminders:
                continue

            parent_phone = child.get("phone") or child.get("parent_phone")
            if not parent_phone:
                print(f"  -> [SKIPPED] No parent phone for {child.get('child_id')}")
                continue

            formatted_phone = format_phone_number(parent_phone)
            child_name = child.get("name") or child.get("child_name", "Child")
            print(f"  -> Match [{stage_key}]: {child_name} due {matching_milestone['label']} (Days: {days_until_due}). Target: {formatted_phone}")

            try:
                # 1. Place automated call using Twilio voice webhook
                call = twilio_client.calls.create(
                    url="https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition",
                    to=formatted_phone,
                    from_=TWILIO_FROM_NUMBER,
                )
                print(f"     [Twilio Call Initiated] SID: {call.sid}")

                # 2. Send SMS using Twilio predefined template
                message = twilio_client.messages.create(
                    to=formatted_phone,
                    from_=TWILIO_FROM_NUMBER,
                    body="sms_appointment_reminders",
                )
                print(f"     [Twilio SMS Sent] SID: {message.sid}")

                # 3. Add milestone key to sent_reminders array in MongoDB
                await children.update_one(
                    {"_id": child["_id"]},
                    {
                        "$addToSet": {"sent_reminders": stage_key},
                        "$set": {
                            "last_alert_stage": stage_key,
                            "last_alert_at": now,
                            "last_sms_sid": message.sid,
                            "last_call_sid": call.sid,
                            "reminder_sent": True,
                        }
                    },
                )
                print(f"     [MongoDB] Added '{stage_key}' to sent_reminders for {child.get('child_id')}\n")
                notified_count += 1

            except Exception as exc:
                print(f"     [ERROR] Failed to send alerts via Twilio to {formatted_phone}: {exc}\n")

        print(f"[ALERT SERVICE] Done. Processed alerts for {notified_count} record(s).\n")
        return {"status": "success", "notified_count": notified_count}

    except Exception as e:
        print(f"[ALERT SERVICE ERROR] {e}")
        return {"status": "error", "detail": str(e)}