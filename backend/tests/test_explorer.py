import io

import pytest
from conftest import PASSWORD, register
from PIL import Image
from pydantic import SecretStr
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.core.config import Settings, get_settings
from app.main import app
from app.services import intelligence, retrieval, workspace

pytestmark = pytest.mark.anyio


@pytest.fixture
def local_features(database, monkeypatch, tmp_path):
    settings = app.dependency_overrides[get_settings]()
    settings.storage_mode = "local"
    settings.upload_path = str(tmp_path / "uploads")
    settings.groq_api_key = SecretStr("")
    def vectors(texts, settings, query=False):
        return [[1.0, 0.0] for _ in texts]
    monkeypatch.setattr(retrieval, "embed", vectors)
    monkeypatch.setattr(workspace, "embed", vectors)
    return settings


def image_bytes():
    buffer = io.BytesIO()
    Image.new("RGB", (40, 40), "#202050").save(buffer, "PNG")
    return buffer.getvalue()


def test_vision_catalog_rejects_unverified_names(monkeypatch):
    result = {"category": "Galaxies", "visual_description": "A bright disk.",
              "explanation": "A possible galaxy.", "uncertainty": "Unverified.", "candidate": "Made up"}
    monkeypatch.setattr(intelligence, "complete", lambda *args: __import__("json").dumps(result))
    settings = Settings(_env_file=None)
    assert intelligence.analyse_vision(b"image", settings).possible_identification is None
    result["candidate"] = "Andromeda Galaxy"
    assert intelligence.analyse_vision(b"image", settings).possible_identification.name == "Andromeda Galaxy"


def test_pdf_extraction_and_chunking():
    writer = PdfWriter()
    page = writer.add_blank_page(width=300, height=300)
    font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                             NameObject("/Subtype"): NameObject("/Type1"),
                             NameObject("/BaseFont"): NameObject("/Helvetica")})
    page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"):
        DictionaryObject({NameObject("/F1"): writer._add_object(font)})})
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 20 200 Td (Exoplanet transits dim stars.) Tj ET")
    page[NameObject("/Contents")] = writer._add_object(stream)
    output = io.BytesIO()
    writer.write(output)
    pages = retrieval.extract_pages(output.getvalue(), ".pdf")
    assert pages[0][0] == 1 and "Exoplanet transits" in pages[0][1]
    chunks = retrieval.chunk_pages([(1, "astronomy " * 150)], 400, 80)
    assert len(chunks) > 1 and all(chunk["page"] == 1 for chunk in chunks)


async def test_discovery_ownership_and_lifecycle(client, local_features):
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    assert (await client.get("/api/discoveries")).status_code == 200
    invalid = await client.post("/api/discoveries", headers=headers, files={"file": ("bad.png", b"invalid")})
    assert invalid.status_code == 422
    created = await client.post("/api/discoveries", headers=headers, files={"file": ("sky.png", image_bytes())})
    assert created.status_code == 201
    item = created.json()
    assert item["analysis"]["method"] == "local_pixel_analysis"
    path = f"/api/discoveries/{item['id']}"
    assert (await client.get(path + "/image")).headers["content-type"] == "image/jpeg"
    assert (await client.patch(path + "/save?saved=true", headers=headers)).json()["saved"]
    assert len((await client.get("/api/discoveries?saved=true")).json()) == 1
    other = await register(client, email="other@example.com", display_name="Other")
    other_headers = {"X-CSRF-Token": other.json()["csrf_token"]}
    assert (await client.get(path)).status_code == 404
    assert (await client.get(path + "/image")).status_code == 404
    assert (await client.delete(path, headers=other_headers)).status_code == 404


async def test_research_and_assistant_isolation(client, local_features):
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    file = {"file": ("notes.txt", b"Exoplanet transits dim the light of a star.", "text/plain")}
    doc = await client.post("/api/research/documents", headers=headers, data={"title": "Notes"}, files=file)
    assert doc.status_code == 201 and doc.json()["chunk_count"] == 1
    duplicate = await client.post("/api/research/documents", headers=headers, data={"title": "Notes"}, files=file)
    assert duplicate.status_code == 409
    bad = await client.post("/api/research/documents", headers=headers, data={"title": "Bad"},
                            files={"file": ("bad.pdf", b"not a pdf")})
    assert bad.status_code == 422
    answer = await client.post("/api/assistant/ask", headers=headers, json={"question": "Explain transits"})
    assert answer.status_code == 200
    assert answer.json()["mode"] == "local_retrieval" and answer.json()["citations"]
    conversation = answer.json()["conversation_id"]
    path = f"/api/assistant/conversations/{conversation}"
    assert len((await client.get(path)).json()) == 2
    other = await register(client, email="other@example.com", display_name="Other")
    other_headers = {"X-CSRF-Token": other.json()["csrf_token"]}
    assert (await client.get(path)).status_code == 404
    assert (await client.delete(f"/api/research/documents/{doc.json()['id']}", headers=other_headers)).status_code == 404


async def test_password_change_revokes_session(client, database):
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    change = {"current_password": PASSWORD, "new_password": "a different long password 123"}
    assert (await client.post("/api/auth/password", json=change)).status_code == 403
    assert (await client.post("/api/auth/password", json=change, headers=headers)).status_code == 204
    assert (await client.get("/api/auth/me")).status_code == 401
    assert (await client.post("/api/auth/login", json={"email": "ada@example.com", "password": PASSWORD})).status_code == 401
    assert (await client.post("/api/auth/login", json={"email": "ada@example.com", "password": change["new_password"]})).status_code == 200
