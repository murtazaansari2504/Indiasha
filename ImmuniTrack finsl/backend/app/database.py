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

# Collections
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
        await tasks.create_index("child_id")
        print("[DATABASE] MongoDB Atlas indexes verified successfully.")
    except Exception as e:
        print(f"[DATABASE WARN] Index verify skipped: {e}")