"""Central configuration. All settings come from the .env file (never hardcode keys)."""
import os
from pathlib import Path

from dotenv import load_dotenv

# Project root = the folder that contains main.py (one level above /app)
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")


def _path(value: str) -> Path:
    """Resolve a path from .env relative to the project root (works on Windows and Linux)."""
    p = Path(value)
    return p if p.is_absolute() else (PROJECT_ROOT / p).resolve()


# --- Environment settings -------------------------------------------------
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2").strip()
VECTOR_DB_PATH = _path(os.getenv("VECTOR_DB_PATH", "./vectorstore/chroma_db"))

# --- Fixed project settings -----------------------------------------------
PDF_PATH = _path(os.getenv("PDF_PATH", "./data/dataset_english.pdf"))
META_PATH = VECTOR_DB_PATH.parent / "dataset_meta.json"  # system prompt, source list, few-shot examples
COLLECTION_NAME = "health_kb"

# Retrieval
FETCH_K = 12          # candidates fetched from ChromaDB before de-duplication
TOP_K = 4             # chunks finally sent to the LLM
MAX_DISTANCE = float(os.getenv("MAX_DISTANCE", "0.75"))  # cosine distance; larger = less similar -> rejected

# Conversation
HISTORY_TURNS = 4     # previous question/answer pairs kept in the prompt
FEW_SHOT_EXAMPLES = 3  # training conversations used as style examples

# The exact sentence required when the PDF has no answer
NOT_FOUND_MESSAGE = (
    "I couldn't find reliable information about this in my available knowledge base. "
    "Please consult a qualified doctor or health worker."
)
