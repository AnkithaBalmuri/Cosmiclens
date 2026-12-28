import hashlib
import io
import json
from functools import lru_cache
from pathlib import Path
from threading import Lock

import numpy as np
from fastapi import HTTPException
from fastembed import TextEmbedding
from pypdf import PdfReader

from app.core.config import Settings

_model_lock = Lock()
_models: dict[str, TextEmbedding] = {}


@lru_cache
def knowledge() -> list[dict]:
    return json.loads((Path(__file__).resolve().parents[1] / "knowledge.json").read_text(encoding="utf-8"))


def embed(texts: list[str], settings: Settings, query: bool = False) -> list[list[float]]:
    key = settings.embedding_model + "|" + str(Path(settings.embedding_cache).resolve())
    try:
        with _model_lock:
            if key not in _models:
                _models[key] = TextEmbedding(model_name=settings.embedding_model,
                                             cache_dir=settings.embedding_cache, threads=2)
            model = _models[key]
        vectors = model.query_embed(texts) if query else model.passage_embed(texts)
        return [vector.tolist() for vector in vectors]
    except Exception:  # noqa: BLE001 - embedding runtimes expose multiple provider-specific errors
        raise HTTPException(503, "Embedding model is unavailable. Check model configuration and cache access.") from None


def extract_pages(raw: bytes, extension: str) -> list[tuple[int, str]]:
    try:
        if extension == ".pdf":
            if not raw.startswith(b"%PDF-"):
                raise ValueError("Not a PDF")
            reader = PdfReader(io.BytesIO(raw), strict=False)
            if reader.is_encrypted or len(reader.pages) > 60:
                raise ValueError("Encrypted or oversized PDF")
            pages = [(i + 1, page.extract_text() or "") for i, page in enumerate(reader.pages)]
        elif extension == ".txt":
            pages = [(1, raw.decode("utf-8-sig"))]
        else:
            raise ValueError("Unsupported file")
    except Exception:  # noqa: BLE001 - PDF parsers can raise diverse errors on untrusted input
        raise HTTPException(422, "Use a readable UTF-8 text file or an unencrypted PDF of at most 60 pages") from None
    pages = [(page, " ".join(text.split())) for page, text in pages if text.strip()]
    if not pages or sum(len(text) for _, text in pages) > 250_000:
        raise HTTPException(422, "Document has no extractable text or exceeds 250,000 characters")
    return pages


def chunk_pages(pages: list[tuple[int, str]], size: int, overlap: int) -> list[dict]:
    if overlap >= size:
        raise ValueError("Chunk overlap must be smaller than chunk size")
    chunks = []
    for page, text in pages:
        start = 0
        while start < len(text):
            end = min(start + size, len(text))
            if end < len(text):
                boundary = text.rfind(" ", start + size // 2, end)
                if boundary > start:
                    end = boundary
            chunks.append({"page": page, "text": text[start:end]})
            if end == len(text):
                break
            start = max(start + 1, end - overlap)
    if len(chunks) > 500:
        raise HTTPException(422, "Document produces too many chunks")
    return chunks


def ensure_knowledge(db, settings: Settings) -> None:
    from app.services.theory_catalog import catalog

    model = settings.embedding_model
    missing = []
    theory_items = [{"slug": "theory-" + t["slug"], "title": t["name"], "category": t["category"],
        "source": t["references"][0]["url"], "text": " ".join([t["beginner"], t["advanced"],
        " ".join(t["principles"]), t["evidence"], t["limitations"], t["acceptance"]])} for t in catalog()]
    for item in [*knowledge(), *theory_items]:
        digest = hashlib.sha256(item["text"].encode()).hexdigest()
        key = f"{model}:{item['slug']}:{digest}"
        if not db.knowledge_vectors.find_one({"_id": key}, {"_id": 1}):
            missing.append((key, item))
    if missing:
        vectors = embed([item["text"] for _, item in missing], settings)
        for (key, item), vector in zip(missing, vectors, strict=True):
            db.knowledge_vectors.update_one({"_id": key}, {"$setOnInsert": {
                **item, "model": model, "embedding": vector,
            }}, upsert=True)


def retrieve(db, owner_id, question: str, settings: Settings, limit: int = 5) -> list[dict]:
    ensure_knowledge(db, settings)
    query = np.asarray(embed([question], settings, query=True)[0], dtype=np.float32)
    norm = float(np.linalg.norm(query))
    candidates = list(db.knowledge_vectors.find({"model": settings.embedding_model}))
    candidates += list(db.document_chunks.find({"owner_id": owner_id, "model": settings.embedding_model}).limit(10000))
    candidates += list(db.saved_space_updates.find({"owner_id": owner_id, "model": settings.embedding_model}).limit(500))
    ranked = []
    for item in candidates:
        vector = np.asarray(item["embedding"], dtype=np.float32)
        if vector.shape != query.shape:
            continue
        denominator = norm * float(np.linalg.norm(vector))
        score = float(np.dot(query, vector) / denominator) if denominator else 0
        if score >= 0.30:
            ranked.append((score, item))
    ranked.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in ranked[:limit]]
