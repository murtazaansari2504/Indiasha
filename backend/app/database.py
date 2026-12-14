import certifi
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import MONGO_URI, MONGO_DB

client = AsyncIOMotorClient(
    MONGO_URI,
    tlsCAFile=certifi.where(),
    serverSelectionTimeoutMS=10000,
    connectTimeoutMS=10000,
    socketTimeoutMS=15000,
)
db = client[MONGO_DB]

children = db["children"]
tasks = db["tasks"]
predictions = db["predictions"]
asha_workers = db["asha_workers"]
vaccine_inventory = db["vaccine_inventory"]
svg_imports = db["svg_imports"]


async def ensure_indexes():
    try:
        await children.create_index("child_id", unique=True)
        await children.create_index("phone")
        await children.create_index("due_date")
        await children.create_index("asha_id")
        await tasks.create_index("child_id")
        await tasks.create_index("asha_id")
        await predictions.create_index("asha_id")
        await vaccine_inventory.create_index("asha_id")
        await asha_workers.create_index("asha_id", unique=True)
        await asha_workers.create_index("phone", unique=True)
        print("[DATABASE] MongoDB indexes verified successfully.")
    except Exception as e:
        print(f"[DATABASE WARN] Index verification skipped: {e}")
