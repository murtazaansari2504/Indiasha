"""Finds the most relevant PDF chunks for a question in ChromaDB."""
from langchain_chroma import Chroma

from app import config
from app.embeddings import get_embeddings


class KnowledgeBaseNotReady(Exception):
    """The vector database has not been created yet."""


_store = None


def get_store(db_path=None, embeddings=None):
    """Open the persistent ChromaDB collection (cached for the default path)."""
    global _store
    use_default = db_path is None and embeddings is None
    if use_default and _store is not None:
        return _store
    path = db_path or config.VECTOR_DB_PATH
    if not path.exists() or not any(path.iterdir()):
        raise KnowledgeBaseNotReady("The vector database is empty. Run:  python ingest.py")
    store = Chroma(collection_name=config.COLLECTION_NAME, embedding_function=embeddings or get_embeddings(),
                   persist_directory=str(path), collection_metadata={"hnsw:space": "cosine"})
    if store._collection.count() == 0:
        raise KnowledgeBaseNotReady("The vector database is empty. Run:  python ingest.py")
    if use_default:
        _store = store
    return store


def retrieve(query, k=None, store=None, max_distance=None):
    """Return up to k relevant chunks as dicts. An empty list means 'nothing reliable found'."""
    k = k or config.TOP_K
    max_distance = config.MAX_DISTANCE if max_distance is None else max_distance
    store = store or get_store()
    hits = store.similarity_search_with_score(query, k=config.FETCH_K)  # score = cosine distance (lower is better)
    results, seen = [], set()
    for doc, distance in hits:
        if distance > max_distance:
            continue
        m = doc.metadata
        key = " ".join(m.get("answer", doc.page_content).lower().split())
        if key in seen:                      # many paraphrased questions share one answer: keep one
            continue
        seen.add(key)
        results.append({
            "text": doc.page_content, "kind": m.get("kind"), "page": m.get("page"),
            "sources": [s for s in m.get("sources", "").split(",") if s],
            "unverified": bool(m.get("unverified")), "distance": round(float(distance), 3),
        })
        if len(results) == k:
            break
    return results
