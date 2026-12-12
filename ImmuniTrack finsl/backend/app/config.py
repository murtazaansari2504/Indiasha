import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env from backend directory, project directory, or workspace root
for env_path in [BASE_DIR / ".env", BASE_DIR.parent / ".env", BASE_DIR.parent.parent / ".env"]:
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=True)

# Direct standard shard string with SSL & TLS bypass parameters
DEFAULT_ATLAS_URI = (
    "mongodb://piyushmatrixclubvit_db_user:Piyush123@"
    "ac-diadm5f-shard-00-00.lbbopbs.mongodb.net:27017,"
    "ac-diadm5f-shard-00-01.lbbopbs.mongodb.net:27017,"
    "ac-diadm5f-shard-00-02.lbbopbs.mongodb.net:27017/Vaccine"
    "?ssl=true&replicaSet=atlas-gyerpf-shard-0&authSource=admin&retryWrites=true&w=majority"
    "&tlsAllowInvalidCertificates=true&serverSelectionTimeoutMS=10000"
)

MONGO_URI = os.getenv("MONGODB_URL", os.getenv("MONGO_URI", DEFAULT_ATLAS_URI))
MONGO_DB = os.getenv("MONGO_DB", "Vaccine")

TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM_NUMBER = os.getenv("TWILIO_FROM_NUMBER", "+17372212163")

CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]