"""Read the PDF and build the ChromaDB vector database:  python ingest.py"""
import sys

from app.ingestion import ingest

if __name__ == "__main__":
    try:
        ingest()
    except FileNotFoundError as exc:
        print(f"Error: {exc}")
        sys.exit(1)
    except Exception as exc:
        print(f"Ingestion failed: {exc}")
        sys.exit(1)
