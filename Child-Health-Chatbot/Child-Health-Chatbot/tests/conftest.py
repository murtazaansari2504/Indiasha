import re
import warnings
import zlib

import pytest

from app import config
from app.pdf_loader import load_dataset


@pytest.fixture(scope="session")
def data():
    """The parsed PDF (needs data/dataset_english.pdf)."""
    return load_dataset(config.PDF_PATH)


class HashingEmbeddings:
    """Offline stand-in for the real embedding model: hashed bag-of-words vectors (unit length).
    Only used when the Sentence Transformers model cannot be loaded (e.g. no internet)."""
    DIM = 1024

    def _vec(self, text):
        v = [0.0] * self.DIM
        for w in re.findall(r"[a-z0-9]+", text.lower()):
            v[zlib.crc32(w.encode()) % self.DIM] += 1.0
        norm = sum(x * x for x in v) ** 0.5 or 1.0
        return [x / norm for x in v]

    def embed_documents(self, texts):
        return [self._vec(t) for t in texts]

    def embed_query(self, text):
        return self._vec(text)


@pytest.fixture(scope="session")
def embeddings():
    """Real model if available, otherwise the offline stand-in (with a warning)."""
    try:
        from app.embeddings import get_embeddings
        emb = get_embeddings()
        emb.embed_query("test")
        return emb
    except Exception as exc:
        warnings.warn(f"Real embedding model not available ({type(exc).__name__}); using HashingEmbeddings")
        return HashingEmbeddings()


@pytest.fixture(scope="session")
def store(tmp_path_factory, embeddings):
    """A temporary ChromaDB built from the PDF (does not touch your real vectorstore)."""
    from app.ingestion import ingest
    from app.retriever import get_store
    path = tmp_path_factory.mktemp("db") / "chroma"
    ingest(db_path=path, embeddings=embeddings, verbose=False)
    return get_store(db_path=path, embeddings=embeddings)
