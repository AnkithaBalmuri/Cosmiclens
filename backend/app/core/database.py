from collections.abc import Callable
from functools import lru_cache
from threading import Lock
from typing import Any, TypeVar

from fastapi import HTTPException
from pymongo import ASCENDING, MongoClient
from pymongo.errors import PyMongoError

from app.core.config import Settings, get_settings

T = TypeVar("T")


class Database:
    """One pooled client per process. Index initialization is retried after failures."""

    def __init__(self, settings: Settings, client: Any = None):
        self.settings = settings
        self.client = client
        self._initialized = False
        self._lock = Lock()

    def _connect(self) -> None:
        if self.client is None:
            uri = self.settings.mongodb_uri.get_secret_value()
            if not uri:
                raise HTTPException(503, "Database is not configured")
            try:
                self.client = MongoClient(
                    uri, serverSelectionTimeoutMS=3000, connectTimeoutMS=3000,
                    socketTimeoutMS=5000, tz_aware=True,
                )
            except (PyMongoError, ValueError):
                raise HTTPException(503, "Database is unavailable") from None

    def get(self) -> Any:
        if not self._initialized:
            with self._lock:
                if not self._initialized:
                    self._connect()
                    try:
                        db = self.client[self.settings.mongodb_database]
                        db.command("ping")
                        db.users.create_index("email", unique=True)
                        db.user_profiles.create_index("user_id", unique=True)
                        db.user_preferences.create_index("user_id", unique=True)
                        db.sessions.create_index("expires_at", expireAfterSeconds=0)
                        db.sessions.create_index([("user_id", ASCENDING)])
                        db.auth_limits.create_index("expires_at", expireAfterSeconds=0)
                        db.discoveries.create_index([("owner_id", 1), ("created_at", -1)])
                        db.research_documents.create_index([("owner_id", 1), ("checksum", 1)], unique=True)
                        db.document_chunks.create_index([("owner_id", 1), ("document_id", 1)])
                        db.ai_conversations.create_index([("owner_id", 1), ("updated_at", -1)])
                        db.ai_messages.create_index([("owner_id", 1), ("conversation_id", 1), ("created_at", 1)])
                        db.theory_progress.create_index([("owner_id", 1), ("slug", 1)], unique=True)
                        db.theory_progress.create_index([("owner_id", 1), ("viewed_at", -1)])
                        db.saved_space_updates.create_index([("owner_id", 1), ("id", 1)], unique=True)
                        db.library_state.create_index([("owner_id", 1), ("kind", 1), ("id", 1)], unique=True)
                        db.public_papers.create_index("retrieved_at")
                    except (PyMongoError, ValueError):
                        raise HTTPException(503, "Database is unavailable") from None
                    self._initialized = True
        return self.client[self.settings.mongodb_database]

    def state(self) -> str:
        try:
            db = self.get()
            db.command("ping")
            return "connected"
        except (HTTPException, PyMongoError, ValueError):
            return "unconfigured" if not self.settings.mongodb_uri.get_secret_value() else "unavailable"

    def transaction(self, operation: Callable[[Any], T]) -> T:
        self.get()
        with self.client.start_session() as session:
            return session.with_transaction(operation)

    def close(self) -> None:
        if self.client is not None:
            self.client.close()
        self.client = None
        self._initialized = False


@lru_cache
def get_database() -> Database:
    return Database(get_settings())
