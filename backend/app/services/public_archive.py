"""Non-destructive snapshots of public editorial and provider data."""
from datetime import UTC, datetime

from fastapi import HTTPException
from pymongo.errors import PyMongoError

from app.services.celestial import OBJECTS
from app.services.guides import guides
from app.services.theory_catalog import catalog


def sync_catalogs(database):
    db = database.get()
    timestamp = datetime.now(UTC)
    for collection, items in ((db.knowledge_articles, guides()), (db.scientific_theories, catalog()),
                              (db.celestial_objects, OBJECTS)):
        for item in items:
            collection.update_one({"_id": item["slug"]},
                {"$set": {"content": item, "updated_at": timestamp}, "$setOnInsert": {"created_at": timestamp}},
                upsert=True)


def archive_updates(database, items):
    try:
        db = database.get()
        for item in items:
            db.space_update_archive.update_one({"_id": item["id"]},
                {"$set": {"content": item, "retrieved_at": item["retrieved_at"]},
                 "$setOnInsert": {"created_at": datetime.now(UTC)}}, upsert=True)
    except (HTTPException, PyMongoError):
        # Public feeds remain usable if persistence is temporarily unavailable.
        return
