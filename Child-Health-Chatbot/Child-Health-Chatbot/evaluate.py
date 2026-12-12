"""Evaluate the chatbot with the evaluation conversations in the PDF (section 5).

  python evaluate.py --retrieval-only    # no API key needed: checks the retriever and safety rules
  python evaluate.py                     # full test, also calls Groq to generate answers

The evaluation questions are NOT in the vector database (see app/ingestion.py).
"""
import argparse
import json
import re
import sys

from app import config
from app.pdf_loader import load_dataset
from app.safety import check_safety

STOP = {"the", "a", "an", "and", "or", "of", "to", "in", "is", "are", "at", "for", "with", "on", "it", "be", "as", "by"}
REDIRECT = "I help with questions about child and parent health and vaccination"


def tokens(text):
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOP}


def coverage(expected, text):
    """Share of the expected answer's words that appear in `text` (0..1)."""
    exp = tokens(expected)
    return len(exp & tokens(text)) / len(exp) if exp else 1.0


def load_cases(pdf_path=None):
    """Evaluation conversations + their category and expected sources (matched through the Q&A table)."""
    data = load_dataset(pdf_path or config.PDF_PATH)
    qa_eval = {q["question"]: q for q in data["qa"] if q["split"] == "eval"}
    cases = []
    for c in data["eval"]:
        meta = qa_eval.get(c["user"], {})
        cases.append({"question": c["user"], "expected": c["assistant"],
                      "category": meta.get("category", "?"), "sources": meta.get("sources", [])})
    return cases


def eval_retrieval(case, store=None):
    """Retrieval check (no LLM). Returns (passed, detail)."""
    safety = check_safety(case["question"])
    if safety.kind != "ok":                                  # handled by a fixed safety reply
        return safety.message == case["expected"], f"safety:{safety.kind}"
    from app.retriever import retrieve
    hits = retrieve(case["question"], store=store)
    if case["expected"].startswith(REDIRECT):                # off-topic: nothing relevant should be returned
        return (not hits) or any(REDIRECT in h["text"] for h in hits), f"{len(hits)} hits (off-topic)"
    joined = " ".join(h["text"] for h in hits)
    cov = coverage(case["expected"], joined)
    got_src = {s for h in hits for s in h["sources"]}
    ok = cov >= 0.8 and (not case["sources"] or bool(got_src & set(case["sources"])))
    return ok, f"coverage {cov:.2f}"


def eval_answer(case, bot):
    """Full check with the LLM. Returns (passed, detail, answer)."""
    reply = bot.ask(case["question"])
    ans = reply["answer"]
    if reply["safety"] != "ok":
        return ans == case["expected"], f"safety:{reply['safety']}", ans
    if case["expected"].startswith(REDIRECT):
        return (config.NOT_FOUND_MESSAGE in ans or REDIRECT in ans), "off-topic", ans
    cov = coverage(case["expected"], ans)
    return cov >= 0.6, f"coverage {cov:.2f}", ans


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--retrieval-only", action="store_true", help="skip the LLM (no API key needed)")
    args = ap.parse_args()
    cases = load_cases()
    bot = None
    if not args.retrieval_only:
        from app.chatbot import ChatBot
        ChatBot.check_ready()
        bot = ChatBot()
    rows, r_pass, a_pass = [], 0, 0
    for i, c in enumerate(cases, 1):
        r_ok, r_detail = eval_retrieval(c)
        r_pass += r_ok
        row = {"n": i, "category": c["category"], "question": c["question"], "retrieval_ok": r_ok, "retrieval": r_detail}
        line = f"{i:2d}. [{'PASS' if r_ok else 'FAIL'}] retrieval ({r_detail}) | {c['question']}"
        if bot:
            bot.clear()                                       # every test question is independent
            a_ok, a_detail, ans = eval_answer(c, bot)
            a_pass += a_ok
            row.update(answer_ok=a_ok, answer_detail=a_detail, answer=ans)
            line += f"\n      [{'PASS' if a_ok else 'FAIL'}] answer ({a_detail}): {ans[:110]}"
        rows.append(row)
        print(line)
    n = len(cases)
    print(f"\nRetrieval/safety: {r_pass}/{n} passed")
    if bot:
        print(f"Answer generation: {a_pass}/{n} passed")
    out = config.PROJECT_ROOT / "evaluation_report.json"
    out.write_text(json.dumps({"total": n, "retrieval_passed": r_pass, "answer_passed": a_pass if bot else None,
                               "cases": rows}, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Report saved to {out}")
    return 0 if r_pass == n and (not bot or a_pass == n) else 1


if __name__ == "__main__":
    sys.exit(main())
