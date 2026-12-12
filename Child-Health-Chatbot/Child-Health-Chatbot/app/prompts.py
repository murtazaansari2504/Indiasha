"""Prompt building. The base system prompt comes from the PDF (section 4); rules below make the
model use ONLY the retrieved context."""
import json

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from app import config

RULES = f"""
STRICT RULES
1. Answer ONLY from the CONTEXT below. Do not use any outside or general medical knowledge, and do not guess.
2. If the CONTEXT does not clearly answer the question, reply with exactly this sentence and nothing else:
   "{config.NOT_FOUND_MESSAGE}"
3. Never give medicine doses and never prescribe medicines. Vaccine details (dose volume, site) may be quoted
   only when they appear in the CONTEXT. If the CONTEXT says a dose must come from an ANM/doctor, say that.
4. Never diagnose. If the situation is uncertain, tell the user to ask an ANM or doctor.
5. If the CONTEXT lists danger signs or says to go to hospital, tell the user to go to hospital immediately,
   and to call 112 or 108 in an emergency.
6. If a context item is marked "general knowledge, not verified", say in one short sentence that this part is
   general knowledge and not verified against an official source.
7. Use simple English and short sentences. Keep the answer brief. Do not mention "CONTEXT", chunk numbers or
   source codes (S1, S2...) in your answer; sources are added separately.
8. Use the earlier conversation only to understand follow-up questions. Facts must still come from the CONTEXT.
"""


def load_meta():
    """Load system prompt, source titles and few-shot examples saved during ingestion."""
    if not config.META_PATH.is_file():
        raise FileNotFoundError("Dataset metadata not found. Run:  python ingest.py")
    return json.loads(config.META_PATH.read_text(encoding="utf-8"))


def format_context(contexts):
    """Number the retrieved chunks and label where each came from."""
    parts = []
    for i, c in enumerate(contexts, 1):
        label = ", ".join(c["sources"]) or "no source id"
        flag = " | general knowledge, not verified against an official source" if c["unverified"] else ""
        parts.append(f"[{i}] (source: {label}; PDF page {c['page']}{flag})\n{c['text']}")
    return "\n\n".join(parts)


def build_messages(question, contexts, history, meta, note=""):
    """Assemble the chat messages: system prompt + rules + context + few-shot + history + question."""
    system = meta["system_prompt"] + "\n" + RULES
    if note:
        system += "\nEXTRA INSTRUCTION: " + note
    system += "\n\nCONTEXT:\n" + format_context(contexts)
    messages = [SystemMessage(content=system)]
    for ex in meta.get("few_shot", []):                # style examples from the training conversations
        messages += [HumanMessage(content=ex["user"]), AIMessage(content=ex["assistant"])]
    for turn in history[-2 * config.HISTORY_TURNS:]:
        cls = HumanMessage if turn["role"] == "user" else AIMessage
        messages.append(cls(content=turn["content"]))
    messages.append(HumanMessage(content=question))
    return messages
