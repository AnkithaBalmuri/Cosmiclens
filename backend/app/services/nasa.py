from datetime import UTC, datetime
from threading import Lock
from time import monotonic
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

from app.core.config import Settings

_highlight_lock = Lock()
_highlight_cache: tuple[float, dict] | None = None


def safe_url(value: str | None) -> str | None:
    if not value:
        return None
    parsed = urlsplit(value)
    return value if parsed.scheme == "https" and parsed.hostname and not parsed.username else None


def highlight(settings: Settings) -> dict:
    global _highlight_cache
    with _highlight_lock:
        if _highlight_cache and monotonic() < _highlight_cache[0]:
            return _highlight_cache[1]
    key = settings.nasa_api_key.get_secret_value() or "DEMO_KEY"
    try:
        response = httpx.get("https://api.nasa.gov/planetary/apod", params={"api_key": key}, timeout=8)
        response.raise_for_status()
        data = response.json()
        result = {"title": data["title"], "date": data["date"], "description": data["explanation"],
                "url": safe_url(data.get("url")), "thumbnail": safe_url(data.get("thumbnail_url")),
                "media_type": data.get("media_type"), "credit": data.get("copyright", "Credit not supplied by APOD"),
                "source": "https://apod.nasa.gov/apod/astropix.html", "kind": "apod"}
        ttl = 900
    except (httpx.HTTPError, KeyError, ValueError):
        # NASA's image archive remains useful when the APOD service is down.
        results = search("Hubble nebula")
        if not results:
            raise HTTPException(502, "NASA daily highlight is currently unavailable") from None
        day = datetime.now(UTC).date()
        item = results[day.toordinal() % len(results)]
        result = {"title": item["title"], "date": day.isoformat(), "description": item["description"],
                  "url": item["thumbnail"], "thumbnail": item["thumbnail"], "media_type": "image",
                  "credit": item["credit"], "source": item["source"], "kind": "archive"}
        ttl = 120
    with _highlight_lock:
        _highlight_cache = (monotonic() + ttl, result)
    return result


def search(query: str) -> list[dict]:
    try:
        response = httpx.get("https://images-api.nasa.gov/search",
            params={"q": query, "media_type": "image", "page_size": 12}, timeout=20)
        response.raise_for_status()
        results = []
        for item in response.json().get("collection", {}).get("items", []):
            data = (item.get("data") or [{}])[0]
            nasa_id = data.get("nasa_id", "")
            thumbnail = next((safe_url(link.get("href")) for link in item.get("links", [])
                              if link.get("render") == "image" and safe_url(link.get("href"))), None)
            if nasa_id and thumbnail:
                from urllib.parse import quote
                results.append({"id": nasa_id, "title": data.get("title", "Untitled"),
                    "description": data.get("description", "")[:1500], "thumbnail": thumbnail,
                    "credit": data.get("secondary_creator") or data.get("photographer") or "See NASA record for credits",
                    "source": "https://images.nasa.gov/details/" + quote(nasa_id, safe="")})
        return results
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        raise HTTPException(502, "NASA image search is currently unavailable") from None
