"""Public scholarly metadata from Crossref, OpenAlex and arXiv."""
import hashlib
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from xml.etree import ElementTree

import httpx
from fastapi import HTTPException

from app.services.space_updates import NS, plain


def abstract_sections(abstract):
    labels = re.compile(r"\b(methods?|methodology|results|findings|conclusions?|limitations)\s*:", re.IGNORECASE)
    matches = list(labels.finditer(abstract))
    result = {}
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(abstract)
        label = match.group(1).casefold()
        key = "methodology" if label.startswith("method") else "limitations" if label == "limitations" else "findings"
        result[key] = (result.get(key, "") + " " + abstract[match.end():end].strip()).strip()
    return result


def normalize(source, title, authors, year, journal, doi, abstract, keywords, url):
    if not title or not url or not url.startswith("https://"):
        return None
    identity = (doi or url).lower().removeprefix("https://doi.org/")
    abstract = plain(abstract, 16000)
    return {"id": hashlib.sha256(identity.encode()).hexdigest(), "source": source,
        "title": plain(title, 500), "authors": [a for a in authors if a], "year": year,
        "journal": journal, "doi": doi, "abstract": abstract, "sections": abstract_sections(abstract),
        "keywords": keywords[:20], "url": url, "retrieved_at": datetime.now(UTC).isoformat()}


def crossref(data):
    result = []
    for p in data.get("message", {}).get("items", []):
        date = (p.get("published", {}).get("date-parts") or [[]])[0]
        authors = [" ".join(filter(None, (a.get("given"), a.get("family")))) for a in p.get("author", [])]
        result.append(normalize("Crossref", (p.get("title") or [""])[0], authors,
            date[0] if date else None, (p.get("container-title") or [None])[0],
            p.get("DOI"), p.get("abstract"), p.get("subject", []), p.get("URL")))
    return [p for p in result if p]


def openalex(data):
    result = []
    for p in data.get("results", []):
        words = sorted((i, w) for w, positions in (p.get("abstract_inverted_index") or {}).items() for i in positions)
        authors = [(a.get("author") or {}).get("display_name") for a in p.get("authorships", [])]
        source = (p.get("primary_location") or {}).get("source") or {}
        result.append(normalize("OpenAlex", p.get("display_name"), authors, p.get("publication_year"),
            source.get("display_name"), (p.get("doi") or "").removeprefix("https://doi.org/") or None,
            " ".join(w for _, w in words), [k["display_name"] for k in p.get("keywords", []) if k.get("display_name")],
            p.get("doi") or p.get("id")))
    return [p for p in result if p]


def arxiv(content):
    root = ElementTree.fromstring(content)
    result = []
    for p in root.findall("a:entry", NS):
        url = (p.findtext("a:id", namespaces=NS) or "").replace("http://arxiv.org/", "https://arxiv.org/")
        date = p.findtext("a:published", namespaces=NS) or ""
        authors = [a.findtext("a:name", namespaces=NS) for a in p.findall("a:author", NS)]
        doi = p.findtext("{http://arxiv.org/schemas/atom}doi")
        result.append(normalize("arXiv", p.findtext("a:title", namespaces=NS), authors,
            int(date[:4]) if date[:4].isdigit() else None, "arXiv preprint", doi,
            p.findtext("a:summary", namespaces=NS), [], url))
    return [p for p in result if p]


def search_papers(query, author="", year=None, category="", sort="relevance"):
    def fetch(provider):
        try:
            with httpx.Client(timeout=20, follow_redirects=True) as client:
                if provider == "Crossref":
                    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", query, flags=re.IGNORECASE)
                    if doi.startswith("10.") and "/" in doi:
                        response = client.get("https://api.crossref.org/works/" + doi)
                        response.raise_for_status()
                        return crossref({"message": {"items": [response.json()["message"]]}})
                    params = {"query": query, "rows": 25, "filter": "type:journal-article"}
                    response = client.get("https://api.crossref.org/works", params=params)
                    response.raise_for_status()
                    return crossref(response.json())
                if provider == "OpenAlex":
                    response = client.get("https://api.openalex.org/works", params={"search": query, "per-page": 25})
                    response.raise_for_status()
                    return openalex(response.json())
                response = client.get("https://export.arxiv.org/api/query", params={
                    "search_query": "all:" + query, "start": 0, "max_results": 15})
                response.raise_for_status()
                return arxiv(response.content)
        except (httpx.HTTPError, ValueError, KeyError, TypeError, ElementTree.ParseError):
            return None

    providers = ["Crossref"] if query.startswith("10.") or "doi.org/10." in query else ["Crossref", "OpenAlex", "arXiv"]
    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(pool.map(fetch, providers))
    status = {name: result is not None for name, result in zip(providers, responses, strict=True)}
    if not any(status.values()):
        raise HTTPException(502, "Scholarly providers are currently unavailable")
    unique = {}
    for result in responses:
        for p in result or []:
            unique.setdefault(p["id"], p)
    items = list(unique.values())
    if author:
        items = [p for p in items if author.casefold() in " ".join(p["authors"]).casefold()]
    if year:
        items = [p for p in items if p["year"] == year]
    if category:
        items = [p for p in items if category.casefold() in " ".join(p["keywords"] + [p["title"]]).casefold()]
    if sort == "newest":
        items.sort(key=lambda p: p["year"] or 0, reverse=True)
    return items, status
