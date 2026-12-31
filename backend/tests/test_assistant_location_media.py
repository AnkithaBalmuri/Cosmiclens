import io

import mongomock
import pytest
from bson import ObjectId
from fastapi import HTTPException
from PIL import Image, TiffImagePlugin
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from app.schemas.explorer import LocationFields, MemoryFields
from app.services import intelligence, media, retrieval
from app.services.workspace import Workspace


def settings(**values):
    return Settings(_env_file=None, **values)


def no_embedding(*args, **kwargs):
    raise HTTPException(503, "Semantic search is temporarily unavailable")


@pytest.mark.parametrize(("question", "expected"), [
    ("What is a black hole?", "Black Hole"),
    ("How are black holes formed?", "Black Hole"),
    ("What happens inside a black hole?", "Black Hole"),
    ("What is a neutron star?", "Neutron"),
    ("How do galaxies form?", "galax"),
    ("Explain the Big Bang theory.", "Big Bang"),
])
def test_lexical_fallback(monkeypatch, question, expected):
    monkeypatch.setattr(retrieval, "embed", no_embedding)
    items = retrieval.retrieve(mongomock.MongoClient().db, "owner", question, settings())
    assert items
    assert expected.lower() in items[0]["title"].lower()


def test_semantic_vectors_can_be_used(monkeypatch):
    db = mongomock.MongoClient().db
    db.knowledge_vectors.insert_one({"model": "test", "title": "Mapped concept",
                                     "text": "A relevant passage", "embedding": [1.0, 0.0]})
    monkeypatch.setattr(retrieval, "embed", lambda *a, **kw: [[1.0, 0.0]])
    assert retrieval.retrieve(db, "owner", "unmatchedterm", settings(embedding_model="test"))[0]["title"] == "Mapped concept"


def test_answer_modes_and_provider_failure(monkeypatch):
    sources = [{"id": "S1", "title": "Black holes", "excerpt": "An event horizon bounds a black hole."}]
    answer, ids, mode = intelligence.answer_question(settings(), "What is a black hole?", [], sources)
    assert mode == "local_retrieval" and ids == ["S1"] and "event horizon" in answer
    configured = settings(groq_api_key=SecretStr("test-only"))
    monkeypatch.setattr(intelligence, "complete", lambda *a: '{"answer":"An event horizon [S1].","citations":["S1"]}')
    assert intelligence.answer_question(configured, "What is a black hole?", [], sources)[2] == "groq"
    def unavailable(*args):
        raise HTTPException(429, "Rate limited")
    monkeypatch.setattr(intelligence, "complete", unavailable)
    assert intelligence.answer_question(configured, "What is a black hole?", [], sources)[2] == "local_retrieval"
    assert not intelligence.answer_question(settings(), "unrelated", [], [])[1]


def picture(with_gps=False):
    image = Image.new("RGB", (40, 30), "navy")
    output = io.BytesIO()
    if with_gps:
        exif = Image.Exif()
        rational = TiffImagePlugin.IFDRational
        exif[34853] = {1: "N", 2: (rational(12), rational(30), rational(0)),
                       3: "E", 4: (rational(77), rational(15), rational(0))}
        exif[306] = "2024:03:02 21:15:00"
        image.save(output, "JPEG", exif=exif)
    else:
        image.save(output, "PNG")
    return output.getvalue()


def test_exif_and_coordinates():
    metadata = media.image_metadata(picture(True))
    assert metadata["latitude"] == pytest.approx(12.5)
    assert metadata["longitude"] == pytest.approx(77.25)
    assert metadata["capture_date"] == "2024-03-02"
    assert media.image_metadata(picture())["latitude"] is None
    with pytest.raises(ValidationError):
        LocationFields(latitude=91, longitude=0)


def test_cloud_upload_and_failure(monkeypatch):
    storage = media.MediaStorage(settings(storage_mode="cloudinary", cloudinary_url=SecretStr("cloudinary://test:test@demo")))
    monkeypatch.setattr(media.cloudinary.uploader, "upload", lambda *a, **kw: {
        "public_id": "test/image", "format": "jpg", "secure_url": "https://example.com/image.jpg"})
    assert storage.put(picture())["key"] == "test/image"
    def fail(*args, **kwargs):
        raise OSError("unavailable")
    monkeypatch.setattr(media.cloudinary.uploader, "upload", fail)
    with pytest.raises(HTTPException) as exc:
        storage.put(picture())
    assert exc.value.status_code == 502


def test_memory_and_analysis_location_persist(tmp_path):
    class Database:
        def __init__(self):
            self.db = mongomock.MongoClient().db
        def get(self):
            return self.db
        def transaction(self, fn):
            return fn(None)
    db = Database()
    workspace = Workspace(db, settings(storage_mode="local", upload_path=str(tmp_path)))
    owner = ObjectId()
    fields = MemoryFields(title="Observing night", latitude=12.5, longitude=77.25,
                          place="Observatory", location_source="map")
    memory = workspace.create_memory(owner, picture(), fields)
    assert memory.memory.latitude == 12.5
    location = LocationFields(latitude=12.5, longitude=77.25, location_source="search")
    discovery = workspace.create_discovery(owner, picture(), False, location)
    assert discovery.location.longitude == 77.25
    stored = db.db.discoveries.find_one({"_id": ObjectId(discovery.id)})
    assert stored["location"]["location_source"] == "search"


def test_document_remains_searchable_without_embeddings(monkeypatch, tmp_path):
    class Database:
        def __init__(self):
            self.db = mongomock.MongoClient().db
        def get(self):
            return self.db
        def transaction(self, fn):
            return fn(None)

    db = Database()
    monkeypatch.setattr("app.services.workspace.embed", no_embedding)
    monkeypatch.setattr(retrieval, "embed", no_embedding)
    workspace = Workspace(db, settings(storage_mode="local", upload_path=str(tmp_path)))
    owner = ObjectId()
    document = workspace.add_document(owner, "Observing notes",
        b"Quasar spectroscopy reveals emission lines in distant active galaxies.", ".txt")
    assert db.db.research_documents.find_one()["file_data"]
    results = retrieval.retrieve(db.db, owner, "quasar spectroscopy", workspace.settings)
    assert results[0]["title"] == "Observing notes"
    assert document.chunk_count == 1
    workspace.delete_document(owner, document.id)
    assert db.db.research_documents.count_documents({}) == 0


def test_image_decode_failure():
    with pytest.raises(HTTPException) as exc:
        media.prepare_image(b"not an image")
    assert exc.value.status_code == 422
