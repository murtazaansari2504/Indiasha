"""Ingestion: what goes into ChromaDB, and (importantly) what must stay out."""
from app.ingestion import build_documents


def test_documents_built_without_eval_data(data):
    docs = build_documents(data)
    assert len(docs) > 200
    kinds = {d.metadata["kind"] for d in docs}
    assert kinds == {"knowledge_base", "schedule", "qa"}
    text = "\n".join(d.page_content for d in docs)
    eval_questions = [q["question"] for q in data["qa"] if q["split"] == "eval"]
    for q in eval_questions:                       # no evaluation question may be in the knowledge base
        assert f"Question: {q}\n" not in text
    assert all(d.metadata.get("qa_id") for d in docs if d.metadata["kind"] == "qa")
    assert sum(d.metadata["kind"] == "qa" for d in docs) == 177


def test_schedule_chunks_grouped_by_age(data):
    docs = [d for d in build_documents(data) if d.metadata["kind"] == "schedule"]
    six = next(d for d in docs if "age: 6 weeks" in d.page_content)
    for v in ("OPV-1", "Pentavalent-1", "Rotavirus-1", "fIPV-1", "PCV-1"):
        assert v in six.page_content
    assert six.metadata["sources"] == "S1,S2,S6"


def test_metadata_keeps_sources_and_pages(data):
    for d in build_documents(data):
        assert isinstance(d.metadata["page"], int)
        assert isinstance(d.metadata["sources"], str)


def test_ingest_into_chroma(store):
    assert store._collection.count() > 200
