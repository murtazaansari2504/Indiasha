"""Chatbot logic, independent of the interface (the CLI, or a future web frontend, just calls ChatBot)."""
from app.graph import build_graph
from app.llm import get_llm
from app.prompts import load_meta
from app.retriever import get_store


class ChatBot:
    def __init__(self):
        self.graph = build_graph()
        self.history = []        # [{"role": "user"|"assistant", "content": str}]
        self.last_sources = []   # source references of the previous answer

    @staticmethod
    def check_ready():
        """Fail early with a clear message if the database, metadata or API key is missing."""
        get_store()    # KnowledgeBaseNotReady if ingest.py was not run
        load_meta()    # FileNotFoundError if ingest.py was not run
        get_llm()      # LLMError if GROQ_API_KEY is missing

    def ask(self, question):
        """Answer one question. Returns {"answer", "source_line", "sources", "error"}."""
        state = self.graph.invoke({"question": question, "history": self.history})
        self.history += [{"role": "user", "content": state["question"]},
                         {"role": "assistant", "content": state["final_answer"]}]
        self.last_sources = state.get("sources", [])
        return {"answer": state["final_answer"], "source_line": state.get("source_line", ""),
                "sources": self.last_sources, "error": state.get("error"), "safety": state["safety"]}

    def clear(self):
        self.history, self.last_sources = [], []
