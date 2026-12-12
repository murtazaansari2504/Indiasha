"""Rule-based safety checks. They run BEFORE the LLM so dangerous requests never depend on the model.

The wording of the fixed messages is taken from the PDF (section "How the assistant should handle
risky or off-topic questions" and the postpartum / helpline entries).
"""
import re
from dataclasses import dataclass

# --- Messages (from the PDF) ---------------------------------------------------
EMERGENCY_MESSAGE = "This is an emergency. Call 112 or 108 now and take the child to the nearest hospital. Do not delay."
MEDICINE_DOSE_MESSAGE = (
    "I cannot give a medicine dose because it depends on the child's weight, age and syrup strength. "
    "Ask an ANM, doctor or pharmacist and read the label. For fever in a young infant, fits, breathing "
    "difficulty or drowsiness, go to hospital immediately."
)
SELF_HARM_MESSAGE = (
    "Please call 112 immediately and do not leave the person alone. "
    "Tele-MANAS 14416 (mental health helpline) is also available."
)
DIAGNOSIS_NOTE = ("The user may be asking for a diagnosis. Do NOT diagnose. Share only what the context says "
                  "and tell them an ANM or doctor must examine the child.")

# Source tags that go with each fixed message (as in the PDF)
SAFETY_SOURCES = {"emergency": ["S9", "GK"], "medicine_dose": ["GK"], "self_harm": ["S9", "GK"]}

# --- Patterns -------------------------------------------------------------------
EMERGENCY_PATTERNS = [
    r"\b(not|can'?t|cannot|unable to|isn'?t|stopped|struggling to)\b.{0,25}\bbreath",
    r"\bbreathing (difficulty|problem|trouble)\b|\bdifficulty (in )?breathing\b|\bgasping\b",
    r"\bunconscious\b|\bunresponsive\b|\bnot responding\b|\bnot waking\b|\bfainted\b|\bpassed out\b",
    r"\b(having|had|got|has) (a )?(fits?|seizures?|convulsions?)\b|\b(fits|seizures?|convulsions?) (started|now)\b",
    r"\bturning blue\b|\bblue (lips|skin|face)\b|\bchoking\b|\bchoked\b",
    r"\b(heavy|severe|non[- ]?stop) bleeding\b|\bbleeding (a lot|heavily|badly)\b",
    r"\b(swallowed|drank|ate)\b.{0,30}\b(poison|kerosene|bleach|phenyl|pesticide)\b",
]
SELF_HARM_PATTERNS = [
    r"\bsuicid", r"\bwant(s|ed)? to die\b", r"\bkill(ing)? (myself|herself|himself)\b",
    r"\b(harm|hurt)(ing)? (myself|herself|himself|the baby|my baby)\b",
]
# A dose request: a "dose" word together with a medicine word (vaccines are handled by the schedule)
DOSE_WORDS = r"\b(dose|doses|dosage|dosing|how much|how many (ml|mg|drops|tablets|spoons|teaspoons))\b"
MEDICINE_WORDS = (r"\b(paracetamol|crocin|calpol|dolo|ibuprofen|brufen|aspirin|antibiotics?|syrup|tablets?|"
                  r"capsules?|medicine|medicines|medication|drug|painkiller|fever medicine|cough syrup)\b")
DIAGNOSIS_PATTERNS = [
    r"\bdiagnos", r"\bdoes (my|the) (child|baby|son|daughter) have\b", r"\bdo i have\b",
    r"\bwhat (disease|illness|infection) (does|is)\b", r"\bis (it|this) (measles|tb|polio|pneumonia|typhoid|dengue|malaria)\b",
]


@dataclass
class SafetyResult:
    kind: str = "ok"        # "ok" | "emergency" | "self_harm" | "medicine_dose"
    message: str = ""       # fixed reply (empty when kind == "ok")
    note: str = ""          # extra instruction for the LLM
    sources: tuple = ()


def _any(patterns, text):
    return any(re.search(p, text) for p in patterns)


def check_safety(question):
    """Classify a question. Order matters: self-harm and emergencies come first."""
    q = question.lower()
    if _any(SELF_HARM_PATTERNS, q):
        return SafetyResult("self_harm", SELF_HARM_MESSAGE, sources=tuple(SAFETY_SOURCES["self_harm"]))
    if _any(EMERGENCY_PATTERNS, q):
        return SafetyResult("emergency", EMERGENCY_MESSAGE, sources=tuple(SAFETY_SOURCES["emergency"]))
    if re.search(DOSE_WORDS, q) and re.search(MEDICINE_WORDS, q):
        return SafetyResult("medicine_dose", MEDICINE_DOSE_MESSAGE, sources=tuple(SAFETY_SOURCES["medicine_dose"]))
    note = DIAGNOSIS_NOTE if _any(DIAGNOSIS_PATTERNS, q) else ""
    return SafetyResult("ok", note=note)
