"""The data that travels through the LangGraph workflow."""
from typing import Optional, TypedDict


class ChatState(TypedDict, total=False):
    question: str            # the user's question (cleaned by the input node)
    history: list            # earlier turns: [{"role": "user"|"assistant", "content": str}, ...]
    safety: str              # "ok" | "emergency" | "self_harm" | "medicine_dose"
    safety_note: str         # extra instruction for the LLM (e.g. do not diagnose)
    contexts: list           # chunks returned by the retriever
    answer: str              # raw answer text
    sources: list            # source references for the answer, e.g. [{"id": "S1", "title": ..., "pages": [4]}]
    final_answer: str        # text shown to the user
    source_line: str         # short source text, e.g. "S1, S2 (PDF pages 4, 13)"
    error: Optional[str]     # set when something failed (e.g. API error)
