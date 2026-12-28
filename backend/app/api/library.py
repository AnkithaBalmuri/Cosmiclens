from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.core.auth import CsrfSessionDep, DatabaseDep, SessionDep
from app.services.celestial import get_object, search_objects
from app.services.guides import guides
from app.services.identity import now
from app.services.papers import search_papers
from app.services.space_updates import updates

router = APIRouter(prefix="/api", tags=["library"])


@router.get("/objects")
def objects(q: Annotated[str, Query(max_length=100)] = "", category: str = ""):
    return search_objects(q, category)


@router.get("/objects/{slug}")
def celestial_object(slug: str):
    return get_object(slug)


@router.get("/guides")
def guide_list(q: Annotated[str, Query(max_length=100)] = ""):
    return [g for g in guides() if q.casefold() in (g["title"] + " " + g["category"]).casefold()]


@router.get("/guides/{slug}")
def guide_detail(slug: str):
    guide = next((g for g in guides() if g["slug"] == slug), None)
    if not guide:
        raise HTTPException(404, "Article not found")
    return guide


class LibraryState(BaseModel):
    kind: Literal["object", "guide", "paper"]
    id: str = Field(min_length=1, max_length=100)
    saved: bool = False
    progress: int = Field(default=0, ge=0, le=100)
    notes: str = Field(default="", max_length=5000)


@router.get("/library/state")
def library_state(session: SessionDep, database: DatabaseDep):
    return [{"kind": d["kind"], "id": d["id"], "saved": d["saved"], "progress": d["progress"],
             "notes": d["notes"], "item": d.get("item")} for d in
            database.get().library_state.find({"owner_id": session.user_id}).limit(1000)]


@router.patch("/library/state")
def set_library_state(data: LibraryState, session: CsrfSessionDep, database: DatabaseDep):
    db = database.get()
    item = None
    if data.kind == "object":
        item = next((o for o in search_objects() if o["slug"] == data.id), None)
    elif data.kind == "guide":
        item = next((g for g in guides() if g["slug"] == data.id), None)
    else:
        item = db.public_papers.find_one({"_id": data.id}, {"_id": 0})
    if not item:
        raise HTTPException(404, "Library item not found")
    db.library_state.update_one({"owner_id": session.user_id, "kind": data.kind, "id": data.id},
        {"$set": {**data.model_dump(), "item": item, "updated_at": now()},
         "$setOnInsert": {"created_at": now()}}, upsert=True)
    return {"ok": True}


@router.get("/papers")
def papers(q: Annotated[str, Query(min_length=2, max_length=150)], database: DatabaseDep,
           author: str = "", year: int | None = None, category: str = "",
           sort: Literal["relevance", "newest"] = "relevance"):
    items, sources = search_papers(q, author, year, category, sort)
    for item in items:
        database.get().public_papers.replace_one({"_id": item["id"]}, item, upsert=True)
    return {"items": items, "sources": sources}


@router.get("/papers/{paper_id}")
def paper_detail(paper_id: str, database: DatabaseDep):
    item = database.get().public_papers.find_one({"_id": paper_id}, {"_id": 0})
    if not item:
        raise HTTPException(404, "Search for this paper first")
    return item


@router.get("/space-updates/articles/{article_id}")
def update_article(article_id: str, session: SessionDep, database: DatabaseDep):
    saved = database.get().saved_space_updates.find_one({"owner_id": session.user_id, "id": article_id})
    if saved:
        return saved["item"]
    archived = database.get().space_update_archive.find_one({"_id": article_id})
    if archived:
        return archived["content"]
    items, _ = updates()
    item = next((i for i in items if i["id"] == article_id), None)
    if not item:
        raise HTTPException(404, "This update is no longer in the current feed")
    return item
