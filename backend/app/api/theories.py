import re
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from pymongo import ReturnDocument

from app.core.auth import CsrfSessionDep, DatabaseDep, SessionDep, SettingsDep, rate_limit
from app.services.identity import now
from app.services.public_archive import archive_updates
from app.services.retrieval import embed
from app.services.space_updates import fetch, related_papers, updates
from app.services.theory_catalog import catalog, compare_theories

router = APIRouter(prefix="/api", tags=["theories and space updates"])


def get_theory(slug: str):
    item = next((t for t in catalog() if t["slug"] == slug), None)
    if not item:
        raise HTTPException(404, "Theory not found")
    return item


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ProgressPatch(Strict):
    viewed: bool = False
    saved: bool | None = None
    completed: bool | None = None
    progress: Annotated[int, Field(ge=0, le=100)] | None = None
    notes: Annotated[str, Field(max_length=5000)] | None = None


class Bookmark(Strict):
    source: Literal["NASA", "ESA", "arXiv", "Crossref", "OpenAlex"]
    id: Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


def progress_view(doc):
    return {"slug": doc["slug"], "saved": doc.get("saved", False), "completed": doc.get("completed", False),
            "progress": doc.get("progress", 0), "notes": doc.get("notes", ""),
            "viewed_at": doc.get("viewed_at"), "updated_at": doc["updated_at"]}


@router.get("/theories")
def theories(q: Annotated[str, Query(max_length=100)] = "", category: str = ""):
    return [t for t in catalog() if (not category or t["category"] == category)
            and q.casefold() in " ".join((t["name"], t["category"], t["beginner"])).casefold()]


@router.get("/theories/featured")
def featured():
    items = catalog()
    return items[datetime.now(UTC).date().toordinal() % len(items)]


@router.get("/theories/compare")
def compare(slugs: Annotated[str, Query(max_length=400)]):
    values = slugs.split(",")
    valid = {t["slug"] for t in catalog()}
    if not 2 <= len(values) <= 4 or len(set(values)) != len(values) or not set(values) <= valid:
        raise HTTPException(422, "Choose two to four distinct theories")
    return compare_theories(values)


@router.get("/theories/{slug}")
def theory_detail(slug: str):
    return get_theory(slug)


@router.get("/theories/{slug}/research")
def theory_research(slug: str):
    item = get_theory(slug)
    try:
        return related_papers(item["name"])
    except Exception:  # noqa: BLE001 - external metadata providers may return malformed responses
        raise HTTPException(502, "Research publication search is currently unavailable") from None


@router.get("/learning/progress")
def learning_progress(session: SessionDep, database: DatabaseDep):
    return [progress_view(d) for d in database.get().theory_progress.find({"owner_id": session.user_id})
            .sort("updated_at", -1)]


@router.patch("/learning/progress/{slug}")
def update_progress(slug: str, data: ProgressPatch, session: CsrfSessionDep, database: DatabaseDep):
    get_theory(slug)
    values = data.model_dump(exclude_unset=True, exclude_none=True, exclude={"viewed"})
    if data.viewed:
        values["viewed_at"] = now()
    values["updated_at"] = now()
    if values.get("completed"):
        values["progress"] = 100
    elif "progress" in values:
        values["completed"] = values["progress"] == 100
    doc = database.get().theory_progress.find_one_and_update(
        {"owner_id": session.user_id, "slug": slug},
        {"$set": values, "$setOnInsert": {"created_at": now()}}, upsert=True, return_document=ReturnDocument.AFTER)
    return progress_view(doc)


@router.get("/space-updates")
def space_updates(database: DatabaseDep, q: Annotated[str, Query(max_length=100)] = "", category: str = "",
                  sort: Literal["newest", "oldest"] = "newest", source: str = ""):
    items, status = updates()
    archive_updates(database, items)
    items = [i for i in items if (not category or i["category"] == category)
             and (not source or i["source"] == source)
             and q.casefold() in (i["title"] + " " + i["summary"]).casefold()]
    items.sort(key=lambda i: i["published"] or "", reverse=sort == "newest")
    return {"items": items, "sources": status}


@router.get("/space-updates/bookmarks")
def bookmarks(session: SessionDep, database: DatabaseDep):
    return [d["item"] for d in database.get().saved_space_updates.find({"owner_id": session.user_id})
            .sort("created_at", -1).limit(500)]


@router.post("/space-updates/bookmarks", status_code=201)
def save_update(data: Bookmark, session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep):
    rate_limit(database, "save-update", str(session.user_id), 60)
    try:
        item = next((i for i in fetch(data.source) if i["id"] == data.id), None)
    except Exception:  # noqa: BLE001 - external feed failures are reported without provider details
        raise HTTPException(502, "Source is currently unavailable") from None
    if not item:
        raise HTTPException(404, "Update is no longer in the current feed")
    text = f"{item['title']}. {item['summary']}"
    vector = embed([text], settings)[0]
    database.get().saved_space_updates.update_one({"owner_id": session.user_id, "id": data.id},
        {"$set": {"item": item, "title": item["title"], "text": text, "source": item["url"],
                  "embedding": vector, "model": settings.embedding_model, "updated_at": now()},
         "$setOnInsert": {"created_at": now()}}, upsert=True)
    return item


@router.delete("/space-updates/bookmarks/{value}", status_code=204)
def remove_update(value: str, session: CsrfSessionDep, database: DatabaseDep):
    if not re.fullmatch(r"[a-f0-9]{64}", value):
        raise HTTPException(404, "Bookmark not found")
    result = database.get().saved_space_updates.delete_one({"owner_id": session.user_id, "id": value})
    if not result.deleted_count:
        raise HTTPException(404, "Bookmark not found")
