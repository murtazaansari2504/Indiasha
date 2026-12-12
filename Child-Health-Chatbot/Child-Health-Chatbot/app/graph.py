"""LangGraph workflow:  input -> safety -> retrieval -> generate -> response.
Safety problems and empty retrieval jump straight to the response (no LLM call)."""
from langgraph.graph import END, START, StateGraph

from app import nodes
from app.state import ChatState


def build_graph():
    g = StateGraph(ChatState)
    g.add_node("input", nodes.input_node)
    g.add_node("safety", nodes.safety_node)
    g.add_node("retrieval", nodes.retrieval_node)
    g.add_node("generate", nodes.generate_node)
    g.add_node("response", nodes.response_node)

    g.add_edge(START, "input")
    g.add_edge("input", "safety")
    g.add_conditional_edges("safety", nodes.route_after_safety, {"retrieval": "retrieval", "response": "response"})
    g.add_conditional_edges("retrieval", nodes.route_after_retrieval, {"generate": "generate", "response": "response"})
    g.add_edge("generate", "response")
    g.add_edge("response", END)
    return g.compile()
