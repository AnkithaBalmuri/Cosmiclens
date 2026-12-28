"""Public research feeds with bounded caching and explicit partial failures."""
import hashlib
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from html import unescape
from html.parser import HTMLParser
from threading import Lock
from urllib.parse import urlsplit
from xml.etree import ElementTree

import httpx

SOURCES = ("NASA", "ESA", "arXiv", "Crossref", "OpenAlex")
_cache: dict[str, tuple[float, list[dict]]] = {}
_paper_cache: dict[str, tuple[float, list[dict]]] = {}
_lock = Lock()
KEYWORDS = [
    ("black-hole-information", ("information paradox",)),
    ("hawking-radiation", ("hawking radiation",)),
    ("gravitational-waves", ("gravitational wave", "ligo", "merger")),
    ("dark-energy", ("dark energy", "accelerating universe")),
    ("dark-matter", ("dark matter",)),
    ("general-relativity", ("general relativity", "relativistic gravity")),
    ("inflation", ("cosmic inflation", "inflationary")),
    ("big-bang", ("big bang", "cosmic microwave background", "early universe")),
    ("nebular-hypothesis", ("protoplanetary", "planet formation", "planetary disk")),
    ("stellar-evolution", ("stellar evolution", "supernova", "stellar evolution")),
    ("quantum-mechanics", ("quantum mechanics",)),
]
NS = {"a": "http://www.w3.org/2005/Atom", "media": "http://search.yahoo.com/mrss/",
      "dc": "http://purl.org/dc/elements/1.1/"}
ASTRONOMY = re.compile(r"\b(astro\w*|cosmolog\w*|cosmic|galax\w*|stellar|stars?|exoplanet\w*|"
    r"planet\w*|solar|black holes?|gravitational|universe|telescope\w*|quasars?|pulsars?|nebula\w*|"
    r"supernova\w*|lunar|moon|mars|venus|jupiter|saturn|asteroid\w*|comets?|heliosph\w*)\b", re.IGNORECASE)


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.images = []
        self.paragraphs = []
        self._paragraph = None

    def handle_data(self, data):
        self.parts.append(data)
        if self._paragraph is not None:
            self._paragraph.append(data)

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            self.images.extend(value for key, value in attrs if key == "src" and value)
        if tag == "p":
            self._paragraph = []

    def handle_endtag(self, tag):
        if tag == "p" and self._paragraph is not None:
            self.paragraphs.append(" ".join(" ".join(self._paragraph).split()))
            self._paragraph = None


def plain(value: str | None, limit: int = 500) -> str:
    parser = PlainText()
    parser.feed(value or "")
    return " ".join(unescape(" ".join(parser.parts)).split())[:limit]


def image_from_html(value: str | None):
    parser = PlainText()
    parser.feed(value or "")
    return next((safe_link(url) for url in parser.images if safe_link(url)), None)


def safe_link(value: str | None) -> str | None:
    if not value:
        return None
    url = urlsplit(value)
    return value if url.scheme == "https" and url.hostname and not url.username else None


def date_value(value) -> str | None:
    if not value:
        return None
    if isinstance(value, str) and re.fullmatch(r"\d{4}(-\d{2})?", value):
        return value
    try:
        return datetime.fromisoformat(value).date().isoformat()
    except (ValueError, AttributeError):
        try:
            return parsedate_to_datetime(value).date().isoformat()
        except (ValueError, TypeError, OverflowError):
            return None


def classify(title: str, summary: str):
    text = (title + " " + summary).casefold()
    related = next((slug for slug, terms in KEYWORDS if any(term in text for term in terms)), None)
    if related in {"dark-energy", "dark-matter", "big-bang", "inflation"}:
        category = "Cosmology"
    elif related in {"hawking-radiation", "black-hole-information"} or "black hole" in text:
        category = "Black Holes"
    elif "exoplanet" in text or "planet" in text:
        category = "Planetary Science"
    elif "webb" in text or "hubble" in text or "telescope" in text:
        category = "Observations"
    elif related == "stellar-evolution":
        category = "Stars"
    else:
        category = "Astrophysics"
    return category, related


def record(source, title, url, published, summary, image=None, **metadata):
    url = safe_link(url)
    if not url or not title:
        return None
    title, summary = plain(title, 240), plain(summary)
    category, related = classify(title, summary)
    doi = metadata.get("doi")
    identity = "doi:" + doi.removeprefix("https://doi.org/").casefold() if doi else url
    return {"id": hashlib.sha256(identity.encode()).hexdigest(), "source": source, "title": title, "url": url,
            "published": date_value(published), "retrieved_at": datetime.now(UTC).isoformat(),
            "summary": summary, "image": safe_link(image), "category": category, "related_theory": related,
            **metadata}


def rss_items(content: bytes, source: str):
    # NASA's feed occasionally omits whitespace between namespace attributes.
    if source == "NASA":
        head, separator, body = content.partition(b"<channel>")
        content = head.replace(b'"xmlns:', b'" xmlns:') + separator + body
    root = ElementTree.fromstring(content)
    items = []
    for item in root.findall(".//item")[:20]:
        link = item.findtext("link")
        if source == "NASA" and link and ("/earth/" in link or "/earth-observatory/" in link):
            continue
        description = item.findtext("description") or ""
        content = item.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or ""
        if source == "NASA" and "appeared first on NASA Science" in plain(description):
            article = PlainText()
            article.feed(content)
            paragraphs = [p for p in article.paragraphs if len(p) >= 100 and
                not p.startswith(("The post ", "Discover the cosmos!", "Editor's note:", "Editor’s note:"))]
            explanation = next((p for p in paragraphs if p.startswith("Explanation:")), None)
            description = explanation or next(iter(paragraphs), "")
        media = item.find("media:content", NS)
        image = media.get("url") if media is not None else None
        if not image:
            enclosure = item.find("enclosure")
            image = enclosure.get("url") if enclosure is not None and "image" in enclosure.get("type", "") else None
        if not image:
            thumbnail = item.find("media:thumbnail", NS)
            image = thumbnail.get("url") if thumbnail is not None else image_from_html(description)
        if not image:
            image = image_from_html(content)
        items.append(record(source, item.findtext("title"), link, item.findtext("pubDate"), description, image))
    return [i for i in items if i]


def arxiv_items(content: bytes):
    root = ElementTree.fromstring(content)
    items = []
    for item in root.findall("a:entry", NS):
        url = item.findtext("a:id", namespaces=NS)
        if url and url.startswith("http://arxiv.org/"):
            url = "https://" + url[7:]
        authors = [a.findtext("a:name", namespaces=NS) for a in item.findall("a:author", NS)]
        items.append(record("arXiv", item.findtext("a:title", namespaces=NS), url,
            item.findtext("a:published", namespaces=NS), item.findtext("a:summary", namespaces=NS),
            authors=authors, doi=item.findtext("{http://arxiv.org/schemas/atom}doi"),
            journal=None, kind="preprint"))
    return [i for i in items if i]


def crossref_items(data):
    items = []
    for item in data["message"]["items"]:
        date = (item.get("published", {}).get("date-parts") or [[]])[0]
        published = "-".join(str(v).zfill(2) for v in date) if len(date) == 3 else (
            f"{date[0]}-{date[1]:02d}" if len(date) == 2 else str(date[0]) if len(date) == 1 else None)
        authors = [" ".join(filter(None, (a.get("given"), a.get("family")))) for a in item.get("author", [])]
        items.append(record("Crossref", (item.get("title") or [""])[0], item.get("URL"), published,
            item.get("abstract"), authors=authors[:12], doi=item.get("DOI"),
            journal=(item.get("container-title") or [None])[0], kind="publication"))
    return [i for i in items if i]


def openalex_items(data):
    items = []
    for item in data.get("results", []):
        inverted = item.get("abstract_inverted_index") or {}
        words = sorted((pos, word) for word, positions in inverted.items() for pos in positions)
        abstract = " ".join(word for _, word in words[:100])
        location = (item.get("primary_location") or {}).get("source") or {}
        url = item.get("doi") or item.get("id")
        authors = [a.get("author", {}).get("display_name") for a in item.get("authorships", [])]
        items.append(record("OpenAlex", item.get("display_name"), url, item.get("publication_date"), abstract,
            authors=authors[:12], doi=(item.get("doi") or "").removeprefix("https://doi.org/") or None,
            journal=location.get("display_name"), kind="publication"))
    return [i for i in items if i]


def fetch(source: str) -> list[dict]:
    with _lock:
        cached = _cache.get(source)
        if cached and cached[0] > time.monotonic():
            return cached[1]
    today = datetime.now(UTC).date().isoformat()
    urls = {
        "NASA": ("https://science.nasa.gov/feed/", {}),
        "ESA": ("https://www.esa.int/rssfeed/Our_Activities/Space_Science", {}),
        "arXiv": ("https://export.arxiv.org/api/query", {"search_query":
                  "(cat:astro-ph.GA OR cat:astro-ph.CO OR cat:astro-ph.EP OR cat:astro-ph.HE OR cat:astro-ph.SR OR cat:astro-ph.IM)", "start": 0,
                  "max_results": 15, "sortBy": "submittedDate", "sortOrder": "descending"}),
        "Crossref": ("https://api.crossref.org/works", {"query": "astronomy astrophysics", "rows": 40,
                     "sort": "published", "order": "desc", "filter": f"type:journal-article,until-pub-date:{today}"}),
        "OpenAlex": ("https://api.openalex.org/works", {"search": "astronomy astrophysics", "per-page": 40,
                     "sort": "publication_date:desc", "filter": f"primary_topic.field.id:31,to_publication_date:{today}"}),
    }
    url, params = urls[source]
    with httpx.Client(timeout=18, follow_redirects=True, headers={"User-Agent": "CosmicLens/0.2"}) as client:
        response = client.get(url, params=params)
        response.raise_for_status()
        if len(response.content) > 5_000_000:
            raise ValueError("Feed too large")
        if source in {"NASA", "ESA"}:
            items = rss_items(response.content, source)
        elif source == "arXiv":
            items = arxiv_items(response.content)
        elif source == "Crossref":
            items = crossref_items(response.json())
        else:
            items = openalex_items(response.json())
        if source in {"Crossref", "OpenAlex"}:
            items = [i for i in items if ASTRONOMY.search(i["title"] + " " + i["summary"])][:15]
    with _lock:
        _cache[source] = (time.monotonic() + 900, items)
    return items


def updates():
    def attempt(source):
        try:
            return source, fetch(source), True
        except (httpx.HTTPError, ValueError, KeyError, TypeError, ElementTree.ParseError):
            return source, [], False
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(attempt, SOURCES))
    unique = {}
    for _, entries, _ in results:
        for item in entries:
            unique.setdefault(item["id"], item)
    items = list(unique.values())
    items.sort(key=lambda item: item["published"] or "", reverse=True)
    return items, {source: ok for source, _, ok in results}


def related_papers(query: str):
    with _lock:
        cached = _paper_cache.get(query)
        if cached and cached[0] > time.monotonic():
            return cached[1]
    today = datetime.now(UTC).date().isoformat()
    terms = set(re.findall(r"[a-z]{3,}", query.casefold())) - {"theory", "models", "hypothesis", "and", "the"}
    if query == "M-Theory":
        terms = {"m-theory"}

    def relevant(items):
        matches = [i for i in items if terms and all(term in i["title"].casefold() for term in terms)]
        return sorted(matches, key=lambda i: i["published"] or "", reverse=True)[:5]

    with httpx.Client(timeout=22, follow_redirects=True) as client:
        try:
            response = client.get("https://api.crossref.org/works",
                params={"query.title": query, "rows": 25, "filter": f"type:journal-article,until-pub-date:{today}"})
            response.raise_for_status()
            result = relevant(crossref_items(response.json()))
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            result = []
        if not result:
            response = client.get("https://api.openalex.org/works",
                params={"search": query, "per-page": 25, "filter": f"to_publication_date:{today}"})
            response.raise_for_status()
            result = relevant(openalex_items(response.json()))
    with _lock:
        _paper_cache[query] = (time.monotonic() + 3600, result)
    return result


def research_context(question: str):
    items, status = updates()
    words = set(re.findall(r"[a-z]{4,}", question.casefold())) - {
        "what", "which", "have", "with", "that", "from", "latest", "recent", "research", "papers", "paper", "about",
        "does", "challenges", "theory", "theories", "space", "news", "published", "existing", "models", "model"}
    words = {"cosmolog" if w.startswith("cosmolog") else w for w in words}
    cutoff = (datetime.now(UTC) - timedelta(days=730)).date().isoformat()
    ranked = [(sum(word in (i["title"] + " " + i["summary"]).casefold() for word in words), i)
              for i in items if i.get("published") and cutoff <= i["published"] <= datetime.now(UTC).date().isoformat()]
    ranked.sort(key=lambda pair: (pair[0], pair[1]["published"]), reverse=True)
    return [i for score, i in ranked[:3] if score > 0], status
