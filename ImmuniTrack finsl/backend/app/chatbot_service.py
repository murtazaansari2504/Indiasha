import os
import sys
import importlib.util
from pathlib import Path

# Path to the Child-Health-Chatbot directory
CHATBOT_DIR = Path(__file__).resolve().parent.parent.parent.parent / "Child-Health-Chatbot" / "Child-Health-Chatbot"

_rag_chatbot_instance = None
_rag_chatbot_loaded = False


def load_rag_chatbot():
    """Dynamically loads the RAG Chatbot from Child-Health-Chatbot without colliding with backend's app module."""
    global _rag_chatbot_instance, _rag_chatbot_loaded

    if _rag_chatbot_loaded:
        return _rag_chatbot_instance

    _rag_chatbot_loaded = True
    if not CHATBOT_DIR.exists():
        return None

    orig_sys_path = list(sys.path)
    orig_app_mod = sys.modules.get("app")

    try:
        if str(CHATBOT_DIR) not in sys.path:
            sys.path.insert(0, str(CHATBOT_DIR))

        if "app" in sys.modules:
            del sys.modules["app"]

        import app.chatbot as cb_module
        bot = cb_module.ChatBot()
        bot.check_ready()
        _rag_chatbot_instance = bot
        print("[CHATBOT] RAG Chatbot (LangGraph + ChromaDB + Groq) initialized successfully!")
    except Exception as e:
        print(f"[CHATBOT INFO] RAG Chatbot notice: {e}. Active mode: Abha AI Assistant.")
    finally:
        if orig_app_mod is not None:
            sys.modules["app"] = orig_app_mod
        sys.path = orig_sys_path

    return _rag_chatbot_instance


# Expanded healthcare & immunization knowledge base for fallback responses
KNOWLEDGE_RESPONSES = [
    {
        "keywords": ["schedule", "chart", "routine", "when to give", "due date", "months", "weeks"],
        "answer": (
            "📌 **National Immunization Schedule (India)**:\n\n"
            "• **At Birth**: BCG, OPV-0, Hepatitis B Birth Dose\n"
            "• **6 Weeks**: OPV-1, Pentavalent-1, Rotavirus-1, fIPV-1, PCV-1\n"
            "• **10 Weeks**: OPV-2, Pentavalent-2, Rotavirus-2\n"
            "• **14 Weeks**: OPV-3, Pentavalent-3, Rotavirus-3, fIPV-2, PCV-2\n"
            "• **9-12 Months**: Measles-Rubella (MR)-1, JE-1, PCV Booster\n"
            "• **16-24 Months**: MR-2, JE-2, DPT Booster-1, OPV Booster\n"
            "• **5-6 Years**: DPT Booster-2\n"
            "• **10 & 16 Years**: Tetanus & Adult Diphtheria (Td)"
        ),
        "source": "Ministry of Health & Family Welfare (MoHFW), Govt of India"
    },
    {
        "keywords": ["bcg", "tb", "tuberculosis"],
        "answer": (
            "💉 **BCG Vaccine Information**:\n\n"
            "• **Purpose**: Protects against childhood tuberculosis (TB) and TB meningitis.\n"
            "• **Timing**: Given at birth or as early as possible within the 1st year.\n"
            "• **Dose & Route**: 0.05 ml (until 1 month) or 0.1 ml intradermally on the left upper arm.\n"
            "• **Normal Reaction**: A small red papule develops after 2–3 weeks, forming a scar. No application of ointment is needed."
        ),
        "source": "Universal Immunization Programme (UIP) Guidelines"
    },
    {
        "keywords": ["pentavalent", "penta", "dpt", "hep b", "hib"],
        "answer": (
            "💉 **Pentavalent Vaccine Information**:\n\n"
            "• **Purpose**: Protects against 5 life-threatening diseases: Diphtheria, Pertussis (Whooping Cough), Tetanus, Hepatitis B, and Hib pneumonia/meningitis.\n"
            "• **Timing**: Given at 6 weeks, 10 weeks, and 14 weeks of age.\n"
            "• **Dose**: 0.5 ml Intramuscular (IM) in the anterolateral aspect of mid-thigh."
        ),
        "source": "UIP Operational Guidelines"
    },
    {
        "keywords": ["opv", "polio", "fipv"],
        "answer": (
            "💉 **Polio Immunization (OPV & fIPV)**:\n\n"
            "• **OPV (Oral Polio Vaccine)**: 2 drops orally at birth (OPV-0), 6 weeks, 10 weeks, 14 weeks, and booster at 16–24 months.\n"
            "• **fIPV (Fractional Inactivated Polio Vaccine)**: 0.1 ml intradermally at 6 weeks and 14 weeks."
        ),
        "source": "Polio Eradication Campaign Guidelines"
    },
    {
        "keywords": ["measles", "rubella", "mr"],
        "answer": (
            "💉 **Measles-Rubella (MR) Vaccine**:\n\n"
            "• **Purpose**: Protects against Measles (Rubeola) and Congenital Rubella Syndrome.\n"
            "• **Timing**: Dose 1 at 9–12 completed months; Dose 2 at 16–24 months.\n"
            "• **Route**: Subcutaneous on the right upper arm."
        ),
        "source": "MoHFW MR Eradication Guidelines"
    },
    {
        "keywords": ["rotavirus", "diarrhea"],
        "answer": (
            "💉 **Rotavirus Vaccine**:\n\n"
            "• **Purpose**: Prevents severe rotavirus diarrhea in infants.\n"
            "• **Timing**: Given at 6, 10, and 14 weeks.\n"
            "• **Dose**: 5 drops orally."
        ),
        "source": "UIP Guidelines"
    },
    {
        "keywords": ["fever", "side effect", "pain", "swelling", "adverse", "aefi"],
        "answer": (
            "⚠️ **Managing Common Post-Vaccination Reactions (AEFI)**:\n\n"
            "• **Mild Fever & Pain**: Common after Pentavalent or DPT. Give Paracetamol syrup (as prescribed by ASHA/doctor).\n"
            "• **Swelling at Injection Site**: Apply a cold cloth or cold compress. Do NOT rub the area.\n"
            "• **When to Refer**: Persistent high fever (>102°F), excessive crying for >3 hours, or seizures require immediate referral to a PHC/hospital."
        ),
        "source": "AEFI Surveillance Guidelines"
    },
    {
        "keywords": ["high risk", "dropout", "asha", "home visit", "follow up"],
        "answer": (
            "🩺 **ASHA Guidance for High-Risk & Missed Children**:\n\n"
            "1. **Identify Barriers**: Check distance to PHC, mother's education, or migration status.\n"
            "2. **Home Visit Protocol**: Visit within 2 days of a missed due date. Counsel parents using maternal-child protection (MCP) cards.\n"
            "3. **Catch-up Sessions**: Schedule catch-up immunization at Village Health Sanitation and Nutrition Days (VHSND)."
        ),
        "source": "ASHA Resource Book - MoHFW"
    },
    {
        "keywords": ["anc", "pregnant", "mother", "maternal", "nutrition", "iron", "folic"],
        "answer": (
            "🤱 **Maternal & Antenatal Care (ANC) Guidelines**:\n\n"
            "• **Minimum 4 ANC Visits**: Mandatory checkups during 1st trimester, 26 weeks, 32 weeks, and 36 weeks.\n"
            "• **Td Immunization**: 2 doses of Td (Tetanus & Adult Diphtheria) or 1 booster if previously vaccinated within 3 years.\n"
            "• **Supplements**: IFA (Iron Folic Acid) tablets for at least 180 days during pregnancy."
        ),
        "source": "Pradhan Mantri Surakshit Matritva Abhiyan (PMSMA)"
    }
]


def process_chat_message(user_message: str) -> dict:
    """
    Processes user queries using RAG Chatbot if available, or rich Health AI Assistant fallback.
    """
    clean_msg = user_message.strip()
    if not clean_msg:
        return {
            "answer": "Please enter a valid question regarding child immunization or health care.",
            "source": "ImmuniTrack Assistant",
            "safety": True
        }

    # 1. Check for emergency safety triggers first
    lower_msg = clean_msg.lower()
    if any(term in lower_msg for term in ["breathing", "unconscious", "fits", "convulsion", "severe bleeding", "poison"]):
        return {
            "answer": (
                "🚨 **EMERGENCY WARNING** 🚨\n\n"
                "The symptoms described may indicate a critical medical emergency. "
                "Please immediately contact **112** or **108** (National Ambulance Service) "
                "or take the child to the nearest Primary Health Centre (PHC) / Hospital immediately."
            ),
            "source": "National Health Emergency Guidelines",
            "safety": False
        }

    # 2. Try RAG Chatbot
    bot = load_rag_chatbot()
    if bot:
        try:
            res = bot.ask(clean_msg)
            return {
                "answer": res.get("answer", ""),
                "source": res.get("source_line") or (", ".join(res.get("sources", [])) if res.get("sources") else "PDF Knowledge Base"),
                "sources": res.get("sources", []),
                "safety": res.get("safety", True)
            }
        except Exception as err:
            print(f"[CHATBOT WARN] RAG ask error: {err}")

    # 3. Fallback Knowledge Engine
    for kb in KNOWLEDGE_RESPONSES:
        if any(kw in lower_msg for kw in kb["keywords"]):
            return {
                "answer": kb["answer"],
                "source": kb["source"],
                "safety": True
            }

    # Generic helpful response
    return {
        "answer": (
            "💡 **Abha AI Health Assistant**:\n\n"
            f"Regarding your query on *\"{clean_msg}\"*:\n"
            "Child immunization is vital for preventing life-threatening diseases. "
            "Under the Universal Immunization Programme (UIP), vaccines like BCG, OPV, Pentavalent, Rotavirus, and MR are provided free of cost at government health centers.\n\n"
            "For personalized medical advice, please consult your local ASHA worker or Medical Officer at the nearest Primary Health Centre (PHC)."
        ),
        "source": "Abha AI Knowledge Base",
        "safety": True
    }
