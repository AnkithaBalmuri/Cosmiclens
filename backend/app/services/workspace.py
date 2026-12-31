import hashlib
import re
from pathlib import Path

from bson import ObjectId
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from app.core.config import Settings
from app.core.database import Database
from app.schemas.explorer import (
    Answer,
    Citation,
    DiscoveryView,
    DocumentView,
    MemoryFields,
)
from app.services.identity import now
from app.services.intelligence import analyse_vision, answer_question
from app.services.media import MediaStorage, image_metadata, pixel_analysis, prepare_image
from app.services.retrieval import chunk_pages, embed, extract_pages, retrieve


def object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Record not found")
    return ObjectId(value)


def owned(collection, value: str, owner_id):
    record = collection.find_one({"_id": object_id(value), "owner_id": owner_id})
    if not record:
        raise HTTPException(404, "Record not found")
    return record


def discovery_view(record) -> DiscoveryView:
    return DiscoveryView(id=str(record["_id"]), analysis=record.get("analysis"),
                         saved=record["saved"], created_at=record["created_at"],
                         kind=record.get("kind", "analysis"), memory=record.get("memory"),
                         metadata=record.get("metadata"), location=record.get("location"))


class Workspace:
    def __init__(self, database: Database, settings: Settings):
        self.database = database
        self.db = database.get()
        self.settings = settings
        self.media = MediaStorage(settings)

    def create_discovery(self, owner, raw: bytes, use_ai: bool, location=None) -> DiscoveryView:
        metadata = image_metadata(raw)
        image = prepare_image(raw)
        analysis = analyse_vision(image, self.settings) if use_ai else pixel_analysis(image)
        ref = self.media.put(image)
        try:
            original = self.media.put_original(raw, metadata["format"])
        except Exception:
            self.media.delete(ref)
            raise
        if (location is None or not any([location.latitude is not None, location.longitude is not None, location.place, location.city])) and metadata.get("latitude") is not None and metadata.get("longitude") is not None:
            from app.schemas.explorer import LocationFields
            location = LocationFields(latitude=metadata["latitude"], longitude=metadata["longitude"], location_source="exif")
        record = {"owner_id": owner, "image": ref, "original": original, "analysis": analysis.model_dump(),
                  "location": location.model_dump(mode="json") if location else None, "saved": False,
                  "kind": "analysis", "metadata": metadata,
                  "created_at": now(), "updated_at": now()}
        try:
            self.db.discoveries.insert_one(record)
        except Exception:
            self.media.delete(ref)
            self.media.delete(original)
            raise
        return discovery_view(record)

    def create_memory(self, owner, raw: bytes, fields: MemoryFields) -> DiscoveryView:
        metadata = image_metadata(raw)
        if fields.latitude is None and fields.longitude is None and metadata.get("latitude") is not None and metadata.get("longitude") is not None:
            fields = fields.model_copy(update={"latitude": metadata["latitude"], "longitude": metadata["longitude"], "location_source": "exif"})
        display = prepare_image(raw)
        original = self.media.put_original(raw, metadata["format"])
        try:
            image = self.media.put(display)
        except Exception:
            self.media.delete(original)
            raise
        record = {"owner_id": owner, "image": image, "original": original, "kind": "memory",
                  "analysis": None, "memory": fields.model_dump(mode="json"), "metadata": metadata,
                  "saved": False, "created_at": now(), "updated_at": now()}
        try:
            self.db.discoveries.insert_one(record)
        except Exception:
            self.media.delete(image)
            self.media.delete(original)
            raise
        return discovery_view(record)

    def update_memory(self, owner, value: str, fields: MemoryFields) -> DiscoveryView:
        record = owned(self.db.discoveries, value, owner)
        if record.get("kind") != "memory":
            raise HTTPException(422, "Only sky memories have journal fields")
        changes = {"memory": fields.model_dump(mode="json"), "updated_at": now()}
        self.db.discoveries.update_one({"_id": record["_id"], "owner_id": owner}, {"$set": changes})
        return discovery_view({**record, **changes})

    def list_discoveries(self, owner, search: str, category: str, saved: bool | None):
        query = {"owner_id": owner}
        if category:
            if category == "Memories":
                query["kind"] = "memory"
            else:
                query["analysis.category"] = category
        if saved is not None:
            query["saved"] = saved
        if search:
            match = {"$regex": re.escape(search), "$options": "i"}
            query["$or"] = [{field: match} for field in
                ("analysis.visual_description", "memory.title", "memory.place", "memory.city", "memory.notes")]
        return [discovery_view(item) for item in self.db.discoveries.find(query).sort("created_at", -1).limit(100)]

    def save_discovery(self, owner, value: str, saved: bool) -> DiscoveryView:
        record = owned(self.db.discoveries, value, owner)
        self.db.discoveries.update_one({"_id": record["_id"], "owner_id": owner},
                                       {"$set": {"saved": saved, "updated_at": now()}})
        record["saved"] = saved
        return discovery_view(record)

    def delete_discovery(self, owner, value: str) -> None:
        record = owned(self.db.discoveries, value, owner)
        self.media.delete(record["image"])
        if record.get("original"):
            self.media.delete(record["original"])
        self.db.discoveries.delete_one({"_id": record["_id"], "owner_id": owner})

    def research_root(self) -> Path:
        root = self.media.root.parent / "research"
        root.mkdir(parents=True, exist_ok=True)
        return root

    def add_document(self, owner, title: str, raw: bytes, extension: str, topic: str = "") -> DocumentView:
        if not title:
            raise HTTPException(422, "Document title is required")
        if not raw or len(raw) > 5 * 1024 * 1024:
            raise HTTPException(413, "Document must be at most 5 MB")
        checksum = hashlib.sha256(raw).hexdigest()
        if self.db.research_documents.find_one({"owner_id": owner, "checksum": checksum}):
            raise HTTPException(409, "This document has already been added")
        if self.db.research_documents.count_documents({"owner_id": owner}) >= 20:
            raise HTTPException(409, "Document limit reached")
        pages = extract_pages(raw, extension)
        chunks = chunk_pages(pages, self.settings.chunk_size, self.settings.chunk_overlap)
        try:
            vectors = embed([chunk["text"] for chunk in chunks], self.settings)
        except HTTPException as exc:
            if exc.status_code != 503:
                raise
            vectors = [None] * len(chunks)
        doc_id = ObjectId()
        record = {"_id": doc_id, "owner_id": owner, "title": title, "checksum": checksum, "file_data": raw,
                  "extension": extension, "topic": topic, "chunk_count": len(chunks), "created_at": now(), "updated_at": now()}
        def insert(session):
            self.db.research_documents.insert_one(record.copy(), session=session)
            self.db.document_chunks.insert_many([{"owner_id": owner, "document_id": doc_id,
                "title": title, "topic": topic, "page": chunk["page"], "chunk_id": index, "text": chunk["text"],
                "model": self.settings.embedding_model if vector is not None else None, "embedding": vector}
                for index, (chunk, vector) in enumerate(zip(chunks, vectors, strict=True))], session=session)
        try:
            self.database.transaction(insert)
        except DuplicateKeyError:
            raise HTTPException(409, "This document has already been added") from None
        return DocumentView(id=str(doc_id), title=title, created_at=record["created_at"], chunk_count=len(chunks))

    def delete_document(self, owner, value: str) -> None:
        record = owned(self.db.research_documents, value, owner)
        def remove(session):
            self.db.document_chunks.delete_many({"owner_id": owner, "document_id": record["_id"]}, session=session)
            self.db.research_documents.delete_one({"owner_id": owner, "_id": record["_id"]}, session=session)
        self.database.transaction(remove)
        key = record.get("file_key", "")
        if re.fullmatch(r"[0-9a-f]{32}", key):
            (self.research_root() / key).unlink(missing_ok=True)

    def ask(self, owner, question: str, conversation_id: str | None, discovery_id: str | None,
            theory_slug: str | None = None) -> Answer:
        question = question.strip()
        if len(question) < 3:
            raise HTTPException(422, "Enter a question of at least 3 characters")
        conversation = owned(self.db.ai_conversations, conversation_id, owner) if conversation_id else None
        history = []
        if conversation:
            records = list(self.db.ai_messages.find({"owner_id": owner, "conversation_id": conversation["_id"]})
                           .sort("created_at", -1).limit(8))
            history = [{"role": m["role"], "text": m["text"][:1500]} for m in reversed(records)]
        if not discovery_id and conversation and conversation.get("discovery_id"):
            previous = self.db.discoveries.find_one({"_id": conversation["discovery_id"], "owner_id": owner})
            discovery_id = str(previous["_id"]) if previous else None
        discovery = owned(self.db.discoveries, discovery_id, owner) if discovery_id else None
        prior = next((m["text"] for m in reversed(history) if m["role"] == "user"), "")
        search_question = question
        if prior and re.search(r"\b(it|its|they|them|that|those)\b", question, re.IGNORECASE) and len(question.split()) < 9:
            search_question = f"{question} {prior[:300]}"
        items = retrieve(self.db, owner, search_question, self.settings)
        sources = []
        if not theory_slug and conversation:
            theory_slug = conversation.get("theory_slug")
        if theory_slug:
            from app.services.theory_catalog import catalog

            theory = next((t for t in catalog() if t["slug"] == theory_slug), None)
            if not theory:
                raise HTTPException(404, "Theory not found")
            sources.append({"id": "S1", "title": theory["name"], "page": None,
                "url": theory["references"][0]["url"], "excerpt": " ".join([theory["advanced"],
                theory["evidence"], theory["limitations"], theory["acceptance"]])[:1200]})
        if discovery:
            analysis = discovery.get("analysis")
            memory = discovery.get("memory")
            if analysis:
                sources.append({"id": f"S{len(sources)+1}", "title": "Your image analysis (unverified)",
                    "page": None, "url": None,
                    "excerpt": f"{analysis['visual_description']} {analysis['uncertainty']}"})
            elif memory:
                sources.append({"id": f"S{len(sources)+1}", "title": memory["title"], "page": None,
                    "url": None, "excerpt": f"Personal journal entry: {memory['description']} {memory['notes']}"[:1200]})
        if re.search(r"\b(latest|recent|newly published|new research|recently published)\b", question, re.IGNORECASE):
            from app.services.space_updates import research_context

            live, _ = research_context(question)
            if not live:
                raise HTTPException(503, "No matching recent updates are available from the current public feeds. Try a more specific topic.")
            for item in live[:2]:
                sources.append({"id": f"S{len(sources)+1}", "title": item["title"], "page": None,
                    "url": item["url"], "excerpt": f"Published {item['published']} ({item['source']}). {item['summary']}"})
        for item in items[:5-len(sources)]:
            sources.append({"id": f"S{len(sources)+1}", "title": item.get("title", "Document"),
                            "page": item.get("page"), "url": item.get("source"), "excerpt": item["text"][:1200]})
        answer, cited, mode = answer_question(self.settings, question, history, sources)
        citations = [Citation(**source) for source in sources if source["id"] in cited]
        conv_id = conversation["_id"] if conversation else ObjectId()
        timestamp = now()
        def store(session):
            if not conversation:
                self.db.ai_conversations.insert_one({"_id": conv_id, "owner_id": owner,
                    "title": question[:80], "discovery_id": discovery["_id"] if discovery else None, "theory_slug": theory_slug,
                    "created_at": timestamp, "updated_at": timestamp}, session=session)
            else:
                self.db.ai_conversations.update_one({"_id": conv_id, "owner_id": owner},
                    {"$set": {"updated_at": timestamp, "discovery_id": discovery["_id"] if discovery else None,
                              "theory_slug": theory_slug}},
                    session=session)
            self.db.ai_messages.insert_many([
                {"owner_id": owner, "conversation_id": conv_id, "role": "user", "text": question,
                 "created_at": timestamp},
                {"owner_id": owner, "conversation_id": conv_id, "role": "assistant", "text": answer,
                 "citations": [c.model_dump() for c in citations], "mode": mode,
                 "created_at": now()},
            ], session=session)
        self.database.transaction(store)
        return Answer(conversation_id=str(conv_id), answer=answer, citations=citations, mode=mode)
