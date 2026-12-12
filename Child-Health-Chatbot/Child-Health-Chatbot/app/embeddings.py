"""Local embeddings with Sentence Transformers (runs on your PC, no API needed)."""
from functools import lru_cache

from langchain_huggingface import HuggingFaceEmbeddings

from app import config


@lru_cache(maxsize=1)
def get_embeddings():
    """Load the embedding model once. The first run downloads it (about 90 MB) and caches it."""
    return HuggingFaceEmbeddings(
        model_name=config.EMBEDDING_MODEL,
        encode_kwargs={"normalize_embeddings": True},  # cosine similarity works best with unit vectors
    )
