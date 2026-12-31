from __future__ import annotations

import hashlib
import io
import json
import re
import time
from functools import lru_cache
from pathlib import Path
from threading import Lock

import numpy as np
from fastapi import HTTPException
from pypdf import PdfReader

from app.core.config import Settings

_model_lock = Lock()
_models: dict[str, object] = {}
_failures: dict[str, float] = {}
_index_lock = Lock()
_editorial_vectors: dict[str, list[dict]] = {}


@lru_cache
def knowledge() -> list[dict]:
    return json.loads((Path(__file__).resolve().parents[1] / "knowledge.json").read_text(encoding="utf-8"))


def embed(texts: list[str], settings: Settings, query: bool = False) -> list[list[float]]:
    key = settings.embedding_model + "|" + str(Path(settings.embedding_cache).resolve())
    try:
        with _model_lock:
            if key not in _models:
                if time.monotonic() - _failures.get(key, float("-inf")) < 60:
                    raise RuntimeError("Model initialization recently failed")
                try:
                    from fastembed import TextEmbedding
                    _models[key] = TextEmbedding(model_name=settings.embedding_model,
                        cache_dir=settings.embedding_cache, threads=2,
                        local_files_only=settings.embedding_local_only)
                    _failures.pop(key, None)
                except Exception:
                    _failures[key] = time.monotonic()
                    raise
            model = _models[key]
        vectors = model.query_embed(texts) if query else model.passage_embed(texts)
        return [vector.tolist() for vector in vectors]
    except Exception:  # noqa: BLE001 - model runtimes raise provider-specific exceptions
        raise HTTPException(503, "Semantic search is temporarily unavailable") from None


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


_STOP = {"a", "an", "the", "is", "are", "was", "were", "what", "how", "why", "when", "where",
             "does", "do", "can", "could", "would", "tell", "me", "about", "explain", "happens",
             "happen", "of", "to", "in", "on", "and", "or", "for", "with", "from", "it", "its",
             "this", "that", "science", "please"}
_ALIASES = {"form": "formation", "formed": "formation", "forming": "formation", "forms": "formation",
            "blackholes": "blackhole", "galaxies": "galaxy", "stars": "star",
            "holes": "hole", "radiation": "radiation", "nebulas": "nebula", "nebulae": "nebula"}

def terms(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower().replace("black holes", "black hole"))
    return {_ALIASES.get(w, w) for w in words if w not in _STOP and len(w) > 2}

@lru_cache
def editorial_items() -> tuple[dict, ...]:
    from app.services.theory_catalog import catalog
    theories = [{"slug": "theory-" + t["slug"], "title": t["name"], "category": t["category"],
                 "source": t["references"][0]["url"] if t["references"] else None,
                 "text": " ".join([t["beginner"], t["advanced"], " ".join(t["principles"]),
                                   t["evidence"], t["limitations"]])} for t in catalog()]
    return (*knowledge(), *theories)

def lexical_rank(items: list[dict], question: str, limit: int) -> list[dict]:
    query = terms(question)
    if not query:
        return []
    ranked = []
    for item in items:
        title = terms(item.get("title", ""))
        category = terms(item.get("category", "") + " " + item.get("topic", ""))
        body = terms(item.get("text", ""))
        overlap = query & (title | category | body)
        if not overlap:
            continue
        score = 5 * len(query & title) + 2 * len(query & category) + len(query & body)
        if len(overlap) < len(query) / 2:
            score *= 0.5
        ranked.append((score, item))
    ranked.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in ranked[:limit]]

def editorial_vectors(settings: Settings) -> list[dict]:
    key = settings.embedding_model + "|" + str(Path(settings.embedding_cache).resolve())
    with _index_lock:
        if key not in _editorial_vectors:
            items = editorial_items()
            vectors = embed([item["text"] for item in items], settings)
            if len(_editorial_vectors) >= 4:
                _editorial_vectors.clear()
            _editorial_vectors[key] = [{**item, "embedding": vector}
                for item, vector in zip(items, vectors, strict=True)]
        return _editorial_vectors[key]


def retrieve(db, owner_id, question: str, settings: Settings, limit: int = 5) -> list[dict]:
    # The lexical index is always available, including for documents without vectors.
    documents = list(db.document_chunks.find({"owner_id": owner_id}).limit(10000))
    saved = list(db.saved_space_updates.find({"owner_id": owner_id}).limit(500))
    lexical = lexical_rank([*editorial_items(), *documents, *saved], question, limit)
    try:
        query = np.asarray(embed([question], settings, query=True)[0], dtype=np.float32)
        norm = float(np.linalg.norm(query))
        # Use existing vectors without forcing a full corpus re-index on a request.
        candidates = list(db.knowledge_vectors.find({"model": settings.embedding_model}))
        if not candidates:
            candidates = editorial_vectors(settings)
        candidates += [item for item in [*documents, *saved] if item.get("model") == settings.embedding_model]
        ranked = []
        for item in candidates:
            if "embedding" not in item:
                continue
            vector = np.asarray(item["embedding"], dtype=np.float32)
            if vector.shape != query.shape:
                continue
            denominator = norm * float(np.linalg.norm(vector))
            score = float(np.dot(query, vector) / denominator) if denominator else 0
            if score >= 0.45:
                ranked.append((score, item))
        ranked.sort(key=lambda pair: pair[0], reverse=True)
        if not lexical:
            return [item for _, item in ranked[:limit]]
        # Prefer exact topic matches; semantic results can fill remaining slots.
        results = list(lexical)
        seen = {(i.get("title"), i.get("text")) for i in results}
        for _, item in ranked:
            identity = (item.get("title"), item.get("text"))
            if len(results) >= limit:
                break
            if identity not in seen:
                results.append(item)
                seen.add(identity)
        return results
    except HTTPException as exc:
        if exc.status_code != 503:
            raise
        return lexical
