"""Retrieval accuracy on the evaluation questions (which are NOT in the index)."""
import pytest

from evaluate import eval_retrieval, load_cases
from app.retriever import KnowledgeBaseNotReady, get_store, retrieve


def test_missing_database_gives_clear_error(tmp_path, embeddings):
    with pytest.raises(KnowledgeBaseNotReady):
        get_store(db_path=tmp_path / "empty", embeddings=embeddings)


def test_retrieval_returns_sources_and_pages(store):
    hits = retrieve("What vaccines are given at birth?", store=store)
    assert hits and all(h["page"] and "distance" in h for h in hits)
    assert any("BCG" in h["text"] for h in hits)


def test_dedupes_paraphrased_answers(store):
    hits = retrieve("When is BCG given?", store=store, max_distance=2.0)
    answers = [h["text"].split("Answer:")[-1].strip() for h in hits]
    assert len(answers) == len(set(answers))


def test_unsupported_question_returns_nothing(store):
    assert retrieve("Where should I invest in the share market, which stock?", store=store, max_distance=0.3) == []


def test_evaluation_questions_retrieval_accuracy(store, embeddings):
    # The 80% target is meant for the real Sentence Transformers model. The offline stand-in used when the
    # model cannot be downloaded is only good enough to test the plumbing, so the check is skipped there.
    if type(embeddings).__name__ == "HashingEmbeddings":
        pytest.skip("real embedding model not available (no internet?) - run again after the first download")
    cases = load_cases()
    passed = [eval_retrieval(c, store=store)[0] for c in cases]
    rate = sum(passed) / len(cases)
    failed = [c["question"] for c, ok in zip(cases, passed) if not ok]
    assert rate >= 0.8, f"retrieval accuracy {rate:.0%}; failed: {failed}"
