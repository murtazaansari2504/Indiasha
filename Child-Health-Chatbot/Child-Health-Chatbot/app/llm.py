"""Groq LLM access (OpenAI GPT-OSS through the Groq API)."""
from langchain_groq import ChatGroq

from app import config


class LLMError(Exception):
    """The LLM could not be used (missing key, network problem, API error...)."""


_llm = None


def get_llm():
    """Create the Groq chat model once. Raises LLMError if the API key is not configured."""
    global _llm
    if _llm is None:
        if not config.GROQ_API_KEY or config.GROQ_API_KEY == "your_groq_api_key":
            raise LLMError("GROQ_API_KEY is not set. Copy .env.example to .env and add your Groq API key.")
        _llm = ChatGroq(model=config.GROQ_MODEL, api_key=config.GROQ_API_KEY,
                        temperature=0, max_retries=2, timeout=60)
    return _llm


def generate(messages):
    """Send chat messages to the model and return the answer text."""
    llm = get_llm()
    try:
        reply = llm.invoke(messages)
    except Exception as exc:  # network errors, rate limits, invalid model id, bad key...
        raise LLMError(f"Groq API call failed: {exc}") from exc
    text = (reply.content or "").strip() if isinstance(reply.content, str) else str(reply.content).strip()
    if not text:
        raise LLMError("The model returned an empty answer.")
    return text
