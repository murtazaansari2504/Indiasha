"""Reads the dataset PDF with PyMuPDF and turns it back into structured records.

The PDF is a rendering of five files. Page layout tells us which part is which:
  1. Knowledge base      - headings (bold 11.5pt), questions (bold 9.5pt), answers (9pt)
  2. Vaccine schedule    - one table
  3. Q&A review          - one table (id, split, category, question, answer, sources)
  4. Training set        - system prompt table + conversation table
  5. Evaluation set      - conversation table
Nothing is invented here: every record is text read from the PDF plus its page number.
"""
import re
from pathlib import Path

import pymupdf  # PyMuPDF

# Text styles used by the PDF (font name contains "Bold", size in points)
H2_SIZE, QUESTION_SIZE = 11.5, 9.5
FOOTER_Y = 790          # lines below this y-position are page footers
TAG_RE = re.compile(r"\s*\[((?:S\d+|GK)(?:\s*,\s*(?:S\d+|GK))*)\]")
SECTION_RE = re.compile(r"^(\d)\.\s")
TABLE_HEADERS = {"age", "id", "#"}  # first cell of a repeated table header row


def read_pdf(pdf_path):
    """Open the PDF. Raises a clear error if it is missing."""
    path = Path(pdf_path)
    if not path.is_file():
        raise FileNotFoundError(f"Dataset PDF not found: {path}. Put it at data/dataset_english.pdf")
    return pymupdf.open(str(path))


def split_sources(text):
    """'Answer. [S1,S2]' -> ('Answer.', ['S1', 'S2']). Source tags are removed from the text."""
    ids = []
    for m in TAG_RE.finditer(text):
        ids += [s.strip() for s in m.group(1).split(",")]
    return TAG_RE.sub("", text).strip(), list(dict.fromkeys(ids))


def _clean(cell):
    return " ".join((cell or "").split())


def _page_lines(page, table_boxes):
    """Text lines of a page (in reading order) as (text, kind, y) - tables and footers are skipped."""
    lines = []
    for block in page.get_text("dict", sort=True)["blocks"]:
        for line in block.get("lines", []):
            spans = [s for s in line["spans"] if s["text"].strip()]
            if not spans:
                continue
            x0, y0, x1, y1 = line["bbox"]
            if y0 > FOOTER_Y:
                continue
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            if any(b[0] <= cx <= b[2] and b[1] <= cy <= b[3] for b in table_boxes):
                continue
            main = max(spans, key=lambda s: len(s["text"]))  # style of the longest span
            text = "".join(s["text"] for s in line["spans"]).strip()
            bold = "Bold" in main["font"]
            size = round(main["size"], 1)
            if bold and size >= 16:
                kind = "h1"
            elif bold and size == H2_SIZE:
                kind = "h2"
            elif bold and size == QUESTION_SIZE:
                kind = "question"
            else:
                kind = "text"
            lines.append((text, kind))
    return lines


def load_dataset(pdf_path):
    """Parse the whole PDF. Returns a dict with all five dataset parts."""
    doc = read_pdf(pdf_path)
    data = {
        "knowledge_base": [], "cautions": [], "sources": {}, "kb_note": "",
        "schedule": [], "schedule_sources": [], "qa": [], "train": [], "eval": [],
        "system_prompt": "", "page_count": len(doc),
    }
    section = None          # current section number (1-5)
    topic = None            # current H2 heading in the knowledge base
    topic_sources = []
    q_text, q_page, answer = None, None, []
    bullets = []            # lines of the Cautions / Sources lists
    in_prompt = False       # True while reading the system prompt box (section 4)

    def flush_answer():
        nonlocal q_text, answer
        if q_text and answer:
            ans, ids = split_sources(" ".join(answer))
            data["knowledge_base"].append({
                "topic": topic, "question": q_text, "answer": ans, "sources": ids,
                "page": q_page, "unverified": "GK" in ids,
            })
        q_text, answer = None, []

    def flush_bullets():
        nonlocal bullets
        items, cur = [], None
        for ln in bullets:
            if ln.startswith("• "):
                cur = ln[2:]
                items.append(cur)
            elif items:
                # A URL wrapped across lines has no space at the wrap point
                glue = "" if items[-1].split(" ")[-1].startswith("http") else " "
                items[-1] += glue + ln
        if topic == "Cautions":
            data["cautions"] = [{"text": t, "page": q_page} for t in items]
        elif topic == "Sources":
            for t in items:
                key, _, rest = t.partition(": ")
                data["sources"][key.strip()] = rest.strip()
        bullets = []

    for page in doc:
        pno = page.number + 1
        tables = page.find_tables().tables
        lines = _page_lines(page, [t.bbox for t in tables])

        # ---- text lines (headings, knowledge-base answers) ----
        prev_kind = None
        for text, kind in lines:
            if kind == "h1":
                m = SECTION_RE.match(text)
                if m:
                    flush_answer(); flush_bullets()
                    section = int(m.group(1))
                    topic = None
                continue
            if section == 4:
                # The one-cell "System prompt" box is not detected as a table, so read it as text
                if text == "System prompt":
                    in_prompt = True
                elif in_prompt:
                    data["system_prompt"] = (data["system_prompt"] + " " + text).strip()
                continue
            if section != 1:
                continue
            if kind == "h2":
                flush_answer(); flush_bullets()
                topic, tags = split_sources(text)
                if topic.startswith("National Immunisation Schedule"):
                    data["schedule_sources"] = tags
                q_page = pno
            elif kind == "question":
                if prev_kind == "question" and q_text:      # question wrapped on two lines
                    q_text += " " + text
                else:
                    flush_answer()
                    q_text, q_page = text, pno
            elif topic in ("Cautions", "Sources"):
                bullets.append(text)
            elif q_text:
                answer.append(text)
            elif topic is None and text.startswith("Prepared"):
                data["kb_note"] = text
            elif topic is None and data["kb_note"]:
                data["kb_note"] += " " + text               # note wrapped on a second line
            prev_kind = kind
        # a question can be the last line of a page: keep it open, answer continues on next page

        # ---- tables ----
        for t in tables:
            rows = [[_clean(c) for c in r] for r in t.extract()]
            for r in rows:
                if not any(r) or r[0].lower() in TABLE_HEADERS or r[0] == "System prompt":
                    continue
                if section == 2:
                    data["schedule"].append(dict(zip(
                        ["age", "vaccine", "protects_against", "dose", "route_site", "note"], r), page=pno))
                elif section == 3:
                    data["qa"].append({
                        "id": r[0], "split": r[1], "category": r[2], "question": r[3], "answer": r[4],
                        "sources": [s.strip() for s in r[5].split(",") if s.strip()], "page": pno})
                elif section in (4, 5) and len(r) == 3:
                    item = {"user": r[1], "assistant": r[2], "page": pno}
                    data["train" if section == 4 else "eval"].append(item)
    flush_answer(); flush_bullets()
    # The knowledge base is read as text, so answers that wrap over a page break are already joined.
    return data
