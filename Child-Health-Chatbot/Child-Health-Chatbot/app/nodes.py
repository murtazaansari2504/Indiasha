"""The five workflow steps (LangGraph nodes). Each takes the state and returns the fields it changes."""
from app import config
from app.llm import LLMError, generate
from app.prompts import build_messages, load_meta
from app.retriever import KnowledgeBaseNotReady, retrieve
from app.safety import check_safety


def make_source_refs(source_ids, pages, meta):
    """Build source references from ids (S1...) and PDF pages."""
    titles = meta.get("sources", {})
    return [{"id": sid, "title": titles.get(sid, ""), "pages": sorted(set(pages))} for sid in source_ids]


# 1. Input ---------------------------------------------------------------------
def input_node(state):
    """Accept the question, tidy spaces and reset the per-question fields."""
    return {"question": " ".join(state["question"].split()), "safety": "ok", "safety_note": "",
            "contexts": [], "sources": [], "answer": "", "error": None}


# 2. Safety --------------------------------------------------------------------
def safety_node(state):
    """Catch emergencies, self-harm and medicine-dose requests before any retrieval or LLM call."""
    result = check_safety(state["question"])
    update = {"safety": result.kind, "safety_note": result.note}
    if result.kind != "ok":
        update["answer"] = result.message
        update["sources"] = make_source_refs(result.sources, [], _meta(required=False))
    return update


def route_after_safety(state):
    return "response" if state["safety"] != "ok" else "retrieval"


# 3. Retrieval -----------------------------------------------------------------
def retrieval_node(state):
    """Search ChromaDB. Short follow-ups ("and at 10 weeks?") are combined with the previous question."""
    query = state["question"]
    previous = [t["content"] for t in state.get("history", []) if t["role"] == "user"]
    if previous and len(query.split()) < 8:
        query = previous[-1] + " " + query
    try:
        contexts = retrieve(query)
    except KnowledgeBaseNotReady as exc:
        return {"contexts": [], "answer": str(exc), "error": str(exc)}
    if not contexts:                                   # nothing similar enough in the PDF
        return {"contexts": [], "answer": config.NOT_FOUND_MESSAGE}
    return {"contexts": contexts}


def route_after_retrieval(state):
    return "generate" if state["contexts"] else "response"


# 4. Answer generation ---------------------------------------------------------
def generate_node(state):
    """Ask the Groq model to answer from the retrieved context only."""
    meta = _meta()
    messages = build_messages(state["question"], state["contexts"], state.get("history", []), meta,
                              state.get("safety_note", ""))
    try:
        answer = generate(messages)
    except LLMError as exc:
        return {"answer": "Sorry, I could not get an answer right now. Please try again. "
                          "For an emergency call 112 or 108.", "error": str(exc)}
    if config.NOT_FOUND_MESSAGE.lower() in answer.lower():   # model found nothing in the context
        return {"answer": config.NOT_FOUND_MESSAGE, "contexts": []}
    ids = [s for c in state["contexts"] for s in c["sources"]]
    pages = [c["page"] for c in state["contexts"]]
    return {"answer": answer, "sources": make_source_refs(list(dict.fromkeys(ids)), pages, meta)}


# 5. Response ------------------------------------------------------------------
def response_node(state):
    """Return the final answer with its source references."""
    answer = state["answer"]
    refs = state.get("sources", [])
    ids = [r["id"] for r in refs]
    if "GK" in ids and state["safety"] == "ok" and "not verified" not in answer.lower():
        answer += "\n(Note: part of this is general knowledge and has not been verified against an official source.)"
    line = ""
    if refs:
        pages = sorted({p for r in refs for p in r["pages"]})
        line = ", ".join(ids) + (f" (PDF pages {', '.join(map(str, pages))})" if pages else "")
    return {"final_answer": answer, "source_line": line}


def _meta(required=True):
    """Dataset metadata. Fixed safety replies still work without it (they just show no source titles)."""
    try:
        return load_meta()
    except FileNotFoundError:
        if required:
            raise
        return {}
