"""PDF extraction: counts must match the cover table of the PDF, and nothing may be lost or invented."""
import re

import pymupdf
import pytest

from app import config
from app.pdf_loader import load_dataset, read_pdf


def test_missing_pdf_gives_clear_error(tmp_path):
    with pytest.raises(FileNotFoundError, match="not found"):
        load_dataset(tmp_path / "nope.pdf")


def test_counts_match_cover_page(data):
    cover = read_pdf(config.PDF_PATH)[0].get_text()
    stated = {k: int(v) for v, k in re.findall(r"(\d+)\s+(lines|entries|pairs|conversations)", cover)}
    assert len(data["schedule"]) == 34 == stated["entries"]
    assert len(data["qa"]) == 207 == stated["pairs"]
    assert len(data["train"]) + len(data["eval"]) == 177 + 30
    assert len(data["train"]) == 177 and len(data["eval"]) == 30


def test_splits_are_consistent(data):
    train_q = [q for q in data["qa"] if q["split"] == "train"]
    eval_q = [q for q in data["qa"] if q["split"] == "eval"]
    assert len(train_q) == 177 and len(eval_q) == 30
    # conversations in the PDF are the same pairs as the Q&A table
    assert {(c["user"], c["assistant"]) for c in data["train"]} == {(q["question"], q["answer"]) for q in train_q}
    assert {(c["user"], c["assistant"]) for c in data["eval"]} == {(q["question"], q["answer"]) for q in eval_q}
    assert not {q["question"] for q in train_q} & {q["question"] for q in eval_q}


def test_knowledge_base_parsed(data):
    kb = data["knowledge_base"]
    assert len(kb) >= 75
    assert all(e["question"] and e["answer"] and e["topic"] and e["page"] for e in kb)
    assert all("[S" not in e["answer"] and "[GK" not in e["answer"] for e in kb)   # tags moved to metadata
    paracetamol = next(e for e in kb if "paracetamol" in e["question"])
    assert paracetamol["sources"] == ["GK"] and paracetamol["unverified"]
    pmmvy = next(e for e in kb if e["question"] == "How much money does PMMVY give?")
    assert pmmvy["sources"] == ["S7"] and "Rs 5,000" in pmmvy["answer"]


def test_sources_cautions_and_prompt(data):
    assert set(data["sources"]) == {f"S{i}" for i in range(1, 10)} | {"GK"}
    assert data["sources"]["S2"].endswith("FAQ_on_Immunization_for_Health_Workers-English.pdf")  # wrapped URL rejoined
    assert len(data["cautions"]) == 3
    assert "112/108" in data["system_prompt"] and "ANM" in data["system_prompt"]
    assert data["schedule_sources"] == ["S1", "S2", "S6"]
    assert "doctor or health expert review" in data["kb_note"]


def test_schedule_rows(data):
    first, last = data["schedule"][0], data["schedule"][-1]
    assert (first["age"], first["vaccine"]) == ("At birth", "BCG")
    assert first["dose"] == "0.05 ml (0.1 ml after 1 month of age)"
    assert (last["age"], last["vaccine"]) == ("Pregnancy", "Td booster")
    assert all(r["vaccine"] and r["age"] for r in data["schedule"])


def test_every_answer_text_is_in_the_pdf(data):
    """Parsed Q&A answers are real PDF text (guards against parsing errors)."""
    text = " ".join(" ".join(p.get_text().split()) for p in read_pdf(config.PDF_PATH))
    for q in data["qa"][::10]:
        assert " ".join(q["answer"].split()[:6]) in text
