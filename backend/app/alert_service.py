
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
    {
        "key": "1_month",
        "min_days": 28,
        "max_days": 30,
        "label": "in 1 month",
    },
    {
        "key": "1_week",
        "min_days": 6,
        "max_days": 7,
        "label": "in 1 week",
    },
    {
        "key": "2_days",
        "min_days": 1,
        "max_days": 2,
        "label": "in 2 days",
    },
    {
        "key": "due_date",
        "min_days": 0,
        "max_days": 0,
        "label": "today",
    },
]


def parse_date(date_val):
    """Safely converts string dates or datetime objects to timezone-aware datetimes."""

    if isinstance(date_val, str):
        cleaned_date = date_val.strip()

        if len(cleaned_date) == 7:
            # Format: 2026-08 -> defaults to first day of month
            dt = datetime.strptime(
                f"{cleaned_date}-01",
                "%Y-%m-%d"
            )

        elif len(cleaned_date) == 10:
            # Format: 2026-08-22
            dt = datetime.strptime(
                cleaned_date,
                "%Y-%m-%d"
            )

        else:
            dt = datetime.fromisoformat(
                cleaned_date.replace("Z", "+00:00")
            )

    elif isinstance(date_val, datetime):
        dt = date_val

    else:
        raise ValueError(f"Unknown date format: {date_val}")

    return (
        dt.replace(tzinfo=timezone.utc)
        if dt.tzinfo is None
        else dt
    )


def format_phone_number(phone_raw: str) -> str:
    """Ensures Indian phone numbers receive the +91 country prefix."""

    phone_str = (
        str(phone_raw)
        .strip()
        .replace(" ", "")
        .replace("-", "")
    )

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
    Scans assigned active children across four reminder milestones.

    Reminders:
    - 1 month before (28-30 days)
    - 1 week before (6-7 days)
    - 2 days before (1-2 days)
    - On the due date

    Safety:
    - Disabled by default.
    - Excludes children without an ASHA assignment.
    - Prevents duplicate reminders for the same milestone.
    """

    print(
        f"\n[ALERT SERVICE] Multi-stage scan initiated at "
        f"{datetime.now(timezone.utc).isoformat()}..."
    )

    # Safety: reminders are disabled unless explicitly enabled.
    if os.getenv("ALERTS_ENABLED", "false").lower() != "true":
        print(
            "[ALERT SERVICE] Disabled by configuration. "
            "No messages sent."
        )
        return {
            "status": "disabled",
            "notified_count": 0,
        }

    # Check Twilio configuration.
    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN or not TWILIO_FROM_NUMBER:
        print(
            "[WARN] Twilio credentials or sender number missing. "
            "Skipping reminders."
        )

        return {
            "status": "error",
            "message": "Twilio configuration missing",
        }

    try:
        twilio_client = Client(
            TWILIO_ACCOUNT_SID,
            TWILIO_AUTH_TOKEN
        )

        now = datetime.now(timezone.utc)

        # Only fetch active children assigned to an ASHA worker.
        child_docs = await children.find({
            "status": "active",
            "asha_id": {
                "$exists": True,
                "$nin": [None, ""]
            }
        }).to_list(2000)

        print(
            f"Fetched {len(child_docs)} assigned active "
            f"record(s) from MongoDB."
        )

        notified_count = 0

        for child in child_docs:

            due_date_raw = (
                child.get("due_date")
                or child.get("next_vaccine_due_month")
            )

            if not due_date_raw:
                continue

            # Parse due date.
            try:
                due_date = parse_date(due_date_raw)

            except Exception as err:
                print(
                    f"[ERROR] {child.get('child_id')}: "
                    f"Invalid due_date format -> {err}"
                )
                continue

            days_until_due = (
                due_date.date() - now.date()
            ).days

            sent_reminders = child.get("sent_reminders", [])

            # Find matching reminder milestone.
            matching_milestone = None

            for milestone in MILESTONES:
                if (
                    milestone["min_days"]
                    <= days_until_due
                    <= milestone["max_days"]
                ):
                    matching_milestone = milestone
                    break

            if not matching_milestone:
                continue

            stage_key = matching_milestone["key"]

            # Prevent duplicate alerts.
            if stage_key in sent_reminders:
                continue

            # Get parent phone number.
            parent_phone = (
                child.get("phone")
                or child.get("parent_phone")
            )

            if not parent_phone:
                print(
                    f"[SKIPPED] No parent phone for "
                    f"{child.get('child_id')}"
                )
                continue

            formatted_phone = format_phone_number(parent_phone)

            child_name = (
                child.get("name")
                or child.get("child_name")
                or "Child"
            )

            print(
                f"[MATCH] {stage_key}: {child_name} "
                f"due {matching_milestone['label']} "
                f"(Days: {days_until_due})."
            )

            try:
                # Initiate automated call.
                call = twilio_client.calls.create(
                    url=(
                        "https://webhooks.twilio.com/v1/"
                        "Voice/Template/voice_speech_recognition"
                    ),
                    to=formatted_phone,
                    from_=TWILIO_FROM_NUMBER,
                )

                print(
                    f"[Twilio Call Initiated] SID: {call.sid}"
                )

                # Send SMS reminder.
                message = twilio_client.messages.create(
                    to=formatted_phone,
                    from_=TWILIO_FROM_NUMBER,
                    body="sms_appointment_reminders",
                )

                print(
                    f"[Twilio SMS Sent] SID: {message.sid}"
                )

                # Update only this child's reminder record.
                await children.update_one(
                    {
                        "_id": child["_id"],
                        "asha_id": child["asha_id"],
                    },
                    {
                        "$addToSet": {
                            "sent_reminders": stage_key
                        },
                        "$set": {
                            "last_alert_stage": stage_key,
                            "last_alert_at": now,
                            "last_sms_sid": message.sid,
                            "last_call_sid": call.sid,
                            "reminder_sent": True,
                        },
                    },
                )

                print(
                    f"[MongoDB] Added '{stage_key}' to "
                    f"sent_reminders for {child.get('child_id')}\n"
                )

                notified_count += 1

            except Exception as exc:
                print(
                    f"[ERROR] Failed to send alerts to "
                    f"{formatted_phone}: {exc}\n"
                )

        print(
            f"[ALERT SERVICE] Completed. "
            f"Processed {notified_count} reminder(s).\n"
        )

        return {
            "status": "success",
            "notified_count": notified_count,
        }

    except Exception as e:
        print(f"[ALERT SERVICE ERROR] {e}")

        return {
            "status": "error",
            "detail": str(e),
        }
