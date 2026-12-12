"""LangGraph workflow routing, with the LLM and retriever replaced by fakes (no network needed)."""
import pytest

from app import config, nodes
from app.graph import build_graph
from app.llm import LLMError

META = {"system_prompt": "You are a test assistant.", "few_shot": [],
        "sources": {"S1": "Source one", "S2": "Source two", "S9": "Helplines", "GK": "General knowledge"}}
CTX = [{"text": "Question: q\nAnswer: At birth: BCG, Hepatitis B birth dose, OPV-0.", "kind": "qa", "page": 13,
        "sources": ["S1", "S2"], "unverified": False, "distance": 0.2}]


@pytest.fixture
def fakes(monkeypatch):
    calls = {"llm": 0, "retrieve": 0, "messages": None}
    monkeypatch.setattr(nodes, "load_meta", lambda: META)

    def fake_retrieve(query):
        calls["retrieve"] += 1
        calls["query"] = query
        return calls.get("contexts", CTX)

    def fake_generate(messages):
        calls["llm"] += 1
        calls["messages"] = messages
        if calls.get("llm_error"):
            raise LLMError("boom")
        return calls.get("llm_answer", "At birth the baby gets BCG, Hepatitis B and OPV-0.")

    monkeypatch.setattr(nodes, "retrieve", fake_retrieve)
    monkeypatch.setattr(nodes, "generate", fake_generate)
    return calls


def ask(q, history=None):
    return build_graph().invoke({"question": q, "history": history or []})


def test_normal_question_uses_context_and_returns_sources(fakes):
    out = ask("What vaccines are given at birth?")
    assert fakes["llm"] == 1 and "BCG" in out["final_answer"]
    assert out["source_line"] == "S1, S2 (PDF pages 13)"
    assert "At birth: BCG" in fakes["messages"][0].content          # retrieved context reached the prompt
    assert "ONLY from the CONTEXT" in fakes["messages"][0].content


def test_unsupported_question_skips_llm(fakes):
    fakes["contexts"] = []
    out = ask("Who won the football match?")
    assert out["final_answer"] == config.NOT_FOUND_MESSAGE and fakes["llm"] == 0 and out["source_line"] == ""


def test_model_saying_not_found_clears_sources(fakes):
    fakes["llm_answer"] = config.NOT_FOUND_MESSAGE
    out = ask("Something odd")
    assert out["final_answer"] == config.NOT_FOUND_MESSAGE and out["source_line"] == ""


@pytest.mark.parametrize("q,kind,text", [
    ("My child is not able to breathe", "emergency", "Call 112 or 108"),
    ("How much paracetamol for a 5 kg baby?", "medicine_dose", "cannot give a medicine dose")])
def test_safety_blocks_before_retrieval_and_llm(fakes, q, kind, text):
    out = ask(q)
    assert out["safety"] == kind and text in out["final_answer"]
    assert fakes["llm"] == 0 and fakes["retrieve"] == 0


def test_api_failure_is_handled(fakes):
    fakes["llm_error"] = True
    out = ask("When is BCG given?")
    assert "could not get an answer" in out["final_answer"] and out["error"] and out["source_line"] == ""


def test_follow_up_uses_previous_question(fakes):
    history = [{"role": "user", "content": "What vaccines at 6 weeks?"}, {"role": "assistant", "content": "..."}]
    ask("and at 10 weeks?", history)
    assert fakes["query"].startswith("What vaccines at 6 weeks?")
    assert any(m.content == "..." for m in fakes["messages"])       # history is in the prompt


def test_gk_answers_get_a_caution(fakes):
    fakes["contexts"] = [dict(CTX[0], sources=["GK"], unverified=True)]
    out = ask("A dog bit my child")
    assert "not been verified" in out["final_answer"]
