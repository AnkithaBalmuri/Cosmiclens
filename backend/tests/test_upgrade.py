import json

import pytest
from conftest import register
from test_explorer import image_bytes

from app.core.config import get_settings
from app.main import app
from app.services import papers

pytestmark = pytest.mark.anyio


async def test_memory_without_analysis_and_edit(client, tmp_path):
    settings = app.dependency_overrides[get_settings]()
    settings.storage_mode = "local"
    settings.upload_path = str(tmp_path / "uploads")
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    raw = image_bytes()
    meta = await client.post("/api/discoveries/metadata", headers=headers, files={"file": ("sky.png", raw)})
    assert meta.json()["width"] == 40
    created = await client.post("/api/memories", headers=headers, files={"file": ("sky.png", raw)},
        data={"fields": json.dumps({"title": "Evening sky", "date": "2026-12-28",
            "time": "19:30", "place": "Hyderabad", "latitude": 17.4, "longitude": 78.5})})
    assert created.status_code == 201, created.text
    item = created.json()
    assert item["kind"] == "memory" and item["analysis"] is None
    assert item["memory"]["date"] == "2026-12-28"
    original = await client.get(f"/api/discoveries/{item['id']}/original")
    assert original.content == raw and original.headers["content-type"] == "image/png"
    edited = await client.patch(f"/api/memories/{item['id']}", headers=headers,
        json={**item["memory"], "title": "Sunset"})
    assert edited.status_code == 200 and edited.json()["memory"]["title"] == "Sunset"
    assert len((await client.get("/api/discoveries", params={"q": "Sunset"})).json()) == 1
    assert (await client.delete(f"/api/discoveries/{item['id']}", headers=headers)).status_code == 204


async def test_internal_catalog_and_reading_state(client, monkeypatch):
    monkeypatch.setattr("app.services.celestial.object_image", lambda name: None)
    objects = (await client.get("/api/objects", params={"q": "M31"})).json()
    assert objects[0]["slug"] == "andromeda-galaxy"
    assert (await client.get("/api/objects/andromeda-galaxy")).json()["distance"]
    guides = (await client.get("/api/guides")).json()
    assert len(guides) == 15
    assert (await client.get("/api/guides/black-holes")).json()["references"]
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    result = await client.patch("/api/library/state", headers=headers,
        json={"kind": "guide", "id": "black-holes", "saved": True, "progress": 100})
    assert result.status_code == 200
    assert (await client.get("/api/library/state")).json()[0]["progress"] == 100


def test_scholarly_metadata_parsing():
    result = papers.crossref({"message": {"items": [{"title": ["A real supplied title"],
        "DOI": "10.1234/example", "URL": "https://doi.org/10.1234/example",
        "published": {"date-parts": [[2024]]}, "author": [{"given": "A", "family": "Author"}],
        "abstract": "<p>Supplied abstract</p>"}]}})
    assert result[0]["authors"] == ["A Author"] and result[0]["year"] == 2024
    assert result[0]["abstract"] == "Supplied abstract"
