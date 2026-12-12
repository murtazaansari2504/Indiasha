"""Turns the parsed PDF into chunks and stores them in ChromaDB.

What is indexed (retrieval knowledge base):
  - knowledge base entries      (one chunk per question + answer)
  - vaccine schedule            (one chunk per age group)
  - Q&A pairs with split=train  (one chunk per pair)
What is NOT indexed:
  - Q&A pairs with split=eval and the evaluation conversations -> kept only for testing
  - Training conversations: they repeat the Q&A train pairs, so they are used as
    few-shot style examples in the prompt instead of being indexed a second time.
"""
import json
import shutil

from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app import config
from app.embeddings import get_embeddings
from app.pdf_loader import load_dataset

# Chunks are small Q&A units, so this only splits unusually long text
splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)


def _meta(kind, sources, page, **extra):
    # ChromaDB metadata must be str/int/float/bool, so lists become comma-separated text
    return {"kind": kind, "sources": ",".join(sources), "page": page, **extra}


def build_documents(data):
    """Create LangChain Documents from the parsed dataset (no model or database needed)."""
    docs = []

    for e in data["knowledge_base"]:
        docs.append(Document(
            page_content=f"Topic: {e['topic']}\nQuestion: {e['question']}\nAnswer: {e['answer']}",
            metadata=_meta("knowledge_base", e["sources"], e["page"], question=e["question"],
                           answer=e["answer"], unverified=e["unverified"])))

    if data["cautions"]:
        text = "\n".join("- " + c["text"] for c in data["cautions"])
        docs.append(Document(
            page_content="Cautions about the source documents:\n" + text,
            metadata=_meta("knowledge_base", [], data["cautions"][0]["page"], question="Cautions",
                           answer=text, unverified=False)))

    # Vaccine schedule: group the rows by age so "what is due at 6 weeks?" finds one complete chunk
    groups = {}
    for row in data["schedule"]:
        groups.setdefault(row["age"], []).append(row)
    for age, rows in groups.items():
        lines = []
        for r in rows:
            line = f"- {r['vaccine']}: protects against {r['protects_against']}; dose: {r['dose']}; route/site: {r['route_site']}"
            if r["note"]:
                line += f"; note: {r['note']}"
            lines.append(line)
        text = f"National immunisation schedule, age: {age}\n" + "\n".join(lines)
        docs.append(Document(
            page_content=text,
            metadata=_meta("schedule", data["schedule_sources"], rows[0]["page"], question=f"Schedule at {age}",
                           answer=text, unverified=False)))

    for qa in data["qa"]:
        if qa["split"] != "train":       # evaluation pairs must never reach the knowledge base
            continue
        docs.append(Document(
            page_content=f"Question: {qa['question']}\nAnswer: {qa['answer']}",
            metadata=_meta("qa", qa["sources"], qa["page"], question=qa["question"], answer=qa["answer"],
                           unverified="GK" in qa["sources"], qa_id=qa["id"], category=qa["category"])))

    # Split long chunks (rare); give each chunk a stable id
    chunks = splitter.split_documents(docs)
    return chunks


def save_meta(data):
    """Save the pieces the chatbot needs at run time (all taken from the PDF)."""
    few_shot = [{"user": t["user"], "assistant": t["assistant"]} for t in data["train"][:config.FEW_SHOT_EXAMPLES]]
    meta = {"system_prompt": data["system_prompt"], "sources": data["sources"],
            "kb_note": data["kb_note"], "few_shot": few_shot}
    config.META_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.META_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


def ingest(pdf_path=None, db_path=None, embeddings=None, verbose=True):
    """Read the PDF, embed the chunks and rebuild the ChromaDB collection. Returns the chunk count."""
    pdf_path = pdf_path or config.PDF_PATH
    db_path = db_path or config.VECTOR_DB_PATH
    data = load_dataset(pdf_path)                      # raises FileNotFoundError if the PDF is missing
    docs = build_documents(data)
    if not docs:
        raise RuntimeError("No content could be extracted from the PDF.")
    if verbose:
        print(f"Extracted {len(data['knowledge_base'])} knowledge-base entries, {len(data['schedule'])} schedule rows, "
              f"{len(data['qa'])} Q&A pairs ({sum(q['split'] == 'train' for q in data['qa'])} train / "
              f"{sum(q['split'] == 'eval' for q in data['qa'])} eval).")
        print(f"Indexing {len(docs)} chunks (evaluation data excluded)...")

    if db_path.exists():                               # rebuild from scratch so re-running never duplicates
        shutil.rmtree(db_path)
    db_path.mkdir(parents=True, exist_ok=True)
    store = Chroma(collection_name=config.COLLECTION_NAME, embedding_function=embeddings or get_embeddings(),
                   persist_directory=str(db_path), collection_metadata={"hnsw:space": "cosine"})
    store.add_documents(docs, ids=[f"chunk-{i:04d}" for i in range(len(docs))])
    if db_path == config.VECTOR_DB_PATH:
        save_meta(data)
    if verbose:
        print(f"Done. Vector database saved to {db_path}")
    return len(docs)
