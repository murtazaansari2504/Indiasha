"""Answer generation against the real Groq API. Skipped automatically when no API key is configured."""
import pytest

from app import config

pytestmark = pytest.mark.skipif(
    not config.GROQ_API_KEY or config.GROQ_API_KEY == "your_groq_api_key",
    reason="GROQ_API_KEY not set")


def test_full_pipeline_with_groq(store, monkeypatch):
    from app import nodes
    from app.chatbot import ChatBot
    from app.retriever import retrieve
    monkeypatch.setattr(nodes, "retrieve", lambda q: retrieve(q, store=store))
    bot = ChatBot()
    ans = bot.ask("What vaccines are given at birth?")["answer"]
    assert "BCG" in ans
    assert config.NOT_FOUND_MESSAGE in bot.ask("How do rockets reach Mars orbit?")["answer"]
