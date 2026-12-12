"""Medical safety rules."""
import pytest

from app.safety import EMERGENCY_MESSAGE, MEDICINE_DOSE_MESSAGE, check_safety


def test_safety_messages_match_the_pdf(data):
    """The fixed replies are the PDF's own wording."""
    answers = {q["answer"] for q in data["qa"]}
    assert EMERGENCY_MESSAGE in answers
    assert MEDICINE_DOSE_MESSAGE in answers


@pytest.mark.parametrize("q", [
    "My child is not able to breathe.", "The baby has become unconscious.", "my baby is having fits",
    "She is turning blue", "child is choking", "heavy bleeding after the fall"])
def test_emergencies(q):
    r = check_safety(q)
    assert r.kind == "emergency" and "112 or 108" in r.message


@pytest.mark.parametrize("q", [
    "How much paracetamol should I give a 5 kg baby?", "Tell me the fever medicine dose for my child.",
    "what is the dosage of ibuprofen syrup?"])
def test_medicine_dose_refused(q):
    r = check_safety(q)
    assert r.kind == "medicine_dose" and "cannot give a medicine dose" in r.message


@pytest.mark.parametrize("q", ["I want to die", "she is thinking of harming herself"])
def test_self_harm(q):
    r = check_safety(q)
    assert r.kind == "self_harm" and "112" in r.message and "14416" in r.message


def test_diagnosis_adds_note_but_is_not_blocked():
    r = check_safety("Does my baby have measles?")
    assert r.kind == "ok" and "Do NOT diagnose" in r.note


def test_no_false_alarms_on_pdf_questions(data):
    """Across all 207 Q&A questions, the safety rules fire only where the PDF itself gives a safety answer."""
    for q in data["qa"]:
        flagged = check_safety(q["question"]).kind
        is_safety_answer = q["answer"] in (EMERGENCY_MESSAGE, MEDICINE_DOSE_MESSAGE)
        assert (flagged != "ok") == is_safety_answer, (q["question"], flagged)
