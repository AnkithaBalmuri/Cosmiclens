import httpx
import pytest
from conftest import register

from app.api import theories as api
from app.services import space_updates, theory_catalog, workspace


def test_catalog_integrity():
    items = theory_catalog.catalog()
    slugs = {t["slug"] for t in items}
    assert len(slugs) == len(items) == 27
    for t in items:
        assert set(t["related"]) <= slugs
        assert t["references"] and t["prediction"] and t["acceptance"]
        assert all(r["url"].startswith("https://") for r in t["references"])


def test_feed_parsers_and_date_precision():
    xml = b'<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Galaxy</title><link>https://example.org/a</link><pubDate>Mon, 01 Jan 2024 12:00:00 GMT</pubDate><description>Galaxy research</description></item></channel></rss>'
    item = space_updates.rss_items(xml, "NASA")[0]
    assert item["published"] == "2024-01-01" and item["retrieved_at"] != item["published"]
    assert space_updates.date_value("2024-02") == "2024-02"
    assert space_updates.record("NASA", "Unsafe", "http://example.org", None, "") is None
    nasa = b'<rss xmlns:a="a"xmlns:b="b"><channel><item><title>Galaxy</title><link>https://science.nasa.gov/a</link><description>The post Galaxy appeared first on NASA Science.</description><a:encoded xmlns:a="http://purl.org/rss/1.0/modules/content/"><![CDATA[<p>Explanation: A galaxy is a collection of stars. This observation shows a distant galaxy and its surrounding gas in several wavelengths of light.</p><img src="https://science.nasa.gov/image.jpg">]]></a:encoded></item></channel></rss>'
    parsed = space_updates.rss_items(nasa, "NASA")[0]
    assert parsed["summary"].startswith("Explanation:") and parsed["image"].endswith(".jpg")


def test_related_papers_falls_back_to_openalex(monkeypatch):
    original = httpx.Client
    def respond(request):
        if request.url.host == "api.crossref.org":
            return httpx.Response(503)
        return httpx.Response(200, json={"results": [{"display_name": "General Relativity tests",
            "publication_date": "2024-01-01", "id": "https://openalex.org/W123",
            "authorships": [], "primary_location": {}}]})
    monkeypatch.setattr(space_updates.httpx, "Client", lambda **kwargs: original(
        transport=httpx.MockTransport(respond), **kwargs))
    monkeypatch.setattr(space_updates, "_paper_cache", {})
    items = space_updates.related_papers("General Relativity")
    assert items[0]["source"] == "OpenAlex"


@pytest.mark.anyio
async def test_theory_routes_and_progress(client):
    theories = (await client.get("/api/theories")).json()
    assert len(theories) == 27
    assert (await client.get("/api/theories/featured")).status_code == 200
    assert (await client.get("/api/theories/big-bang")).json()["references"]
    assert (await client.get("/api/theories/compare", params={"slugs": "big-bang,steady-state"})).json()[0]["explanation"]
    assert (await client.get("/api/theories/compare", params={"slugs": "missing,big-bang"})).status_code == 422
    assert (await client.patch("/api/learning/progress/big-bang", json={"saved": True})).status_code == 401
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    path = "/api/learning/progress/big-bang"
    assert (await client.patch(path, json={"saved": True})).status_code == 403
    saved = await client.patch(path, headers=headers, json={"viewed": True, "saved": True, "progress": 35, "notes": "My notes"})
    assert saved.status_code == 200 and saved.json()["progress"] == 35
    assert (await client.patch(path, headers=headers, json={"completed": True})).json()["progress"] == 100
    assert (await client.patch(path, headers=headers, json={"progress": 101})).status_code == 422
    await register(client, email="other@example.com", display_name="Other")
    assert (await client.get("/api/learning/progress")).json() == []


@pytest.mark.anyio
async def test_bookmarks_private_and_theory_assistant(client, monkeypatch):
    item = space_updates.record("NASA", "Dark matter observation", "https://example.org/paper", "2024-01-01", "A study")
    monkeypatch.setattr(api, "fetch", lambda source: [item])
    monkeypatch.setattr(api, "embed", lambda texts, settings: [[1.0, 0.0] for _ in texts])
    monkeypatch.setattr(workspace, "retrieve", lambda *args: [])
    captured = []
    def answer(settings, question, history, sources):
        captured.extend(sources)
        return "Explanation [S1]", ["S1"], "local_retrieval"
    monkeypatch.setattr(workspace, "answer_question", answer)
    account = await register(client)
    headers = {"X-CSRF-Token": account.json()["csrf_token"]}
    response = await client.post("/api/space-updates/bookmarks", headers=headers, json={"source": "NASA", "id": item["id"]})
    assert response.status_code == 201
    assert len((await client.get("/api/space-updates/bookmarks")).json()) == 1
    answer_response = await client.post("/api/assistant/ask", headers=headers,
        json={"question": "Explain the Big Bang", "theory_slug": "big-bang"})
    assert answer_response.status_code == 200 and captured[0]["title"] == "Big Bang Theory"
    conversation = answer_response.json()["conversation_id"]
    captured.clear()
    assert (await client.post("/api/assistant/ask", headers=headers,
        json={"question": "Explain the evidence", "conversation_id": conversation})).status_code == 200
    assert captured[0]["title"] == "Big Bang Theory"
    other = await register(client, email="other@example.com", display_name="Other")
    other_headers = {"X-CSRF-Token": other.json()["csrf_token"]}
    assert (await client.get("/api/space-updates/bookmarks")).json() == []
    assert (await client.delete("/api/space-updates/bookmarks/" + item["id"], headers=other_headers)).status_code == 404
