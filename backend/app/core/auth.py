import hashlib
import hmac
import math
from dataclasses import dataclass
from typing import Annotated

from bson import ObjectId
from fastapi import Depends, Header, HTTPException, Response, Security
from fastapi.security import APIKeyCookie
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.config import Settings, get_settings
from app.core.database import Database, get_database
from app.core.security import csrf_token, session_cookie_name
from app.services.identity import IdentityService, now

SettingsDep = Annotated[Settings, Depends(get_settings)]
DatabaseDep = Annotated[Database, Depends(get_database)]


cookie_scheme = APIKeyCookie(
    name=session_cookie_name(get_settings().app_env == "production"), auto_error=False,
    description="HttpOnly session cookie issued by registration or login.",
)


def require_origin(settings: SettingsDep, origin: Annotated[str | None, Header()] = None) -> None:
    if origin not in settings.frontend_origins:
        raise HTTPException(403, "Origin is not allowed")


OriginDep = Annotated[None, Depends(require_origin)]


@dataclass
class CurrentSession:
    user_id: ObjectId
    token: str


def current_session(database: DatabaseDep, token: Annotated[str | None, Security(cookie_scheme)]) -> CurrentSession:
    if not token:
        raise HTTPException(401, "Authentication required")
    return CurrentSession(IdentityService(database).session_user(token), token)


SessionDep = Annotated[CurrentSession, Depends(current_session)]


def require_csrf(session: SessionDep, _: OriginDep,
                 x_csrf_token: Annotated[str | None, Header()] = None) -> CurrentSession:
    supplied = x_csrf_token or ""
    if not supplied.isascii() or not hmac.compare_digest(supplied, csrf_token(session.token)):
        raise HTTPException(403, "Invalid CSRF token")
    return session


CsrfSessionDep = Annotated[CurrentSession, Depends(require_csrf)]


def set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    production = settings.app_env == "production"
    response.set_cookie(
        session_cookie_name(production), token, max_age=settings.session_hours * 3600,
        httponly=True, secure=production, samesite="lax", path="/",
    )
    response.headers["Cache-Control"] = "no-store"


def clear_session_cookie(response: Response, settings: Settings) -> None:
    production = settings.app_env == "production"
    response.delete_cookie(session_cookie_name(production), path="/", secure=production,
                           httponly=True, samesite="lax")
    response.headers["Cache-Control"] = "no-store"


def limit_key(scope: str, identifier: str) -> tuple[str, int]:
    window = int(now().timestamp()) // 900
    digest = hashlib.sha256(f"{scope}:{identifier}".encode()).hexdigest()
    return f"{scope}:{window}:{digest}", (window + 1) * 900


def clear_limit(database: Database, scope: str, identifier: str) -> None:
    key, _ = limit_key(scope, identifier)
    database.get().auth_limits.delete_one({"_id": key})


def rate_limit(database: Database, scope: str, identifier: str, maximum: int) -> None:
    """Shared fixed-window counter. TTL cleanup is asynchronous, so include the window in the key."""
    timestamp = now()
    key, end = limit_key(scope, identifier)
    expires = timestamp.fromtimestamp(end, tz=timestamp.tzinfo)
    collection = database.get().auth_limits
    update = {"$inc": {"count": 1}, "$setOnInsert": {"expires_at": expires}}
    try:
        record = collection.find_one_and_update(key_filter := {"_id": key}, update,
                                                upsert=True, return_document=ReturnDocument.AFTER)
    except DuplicateKeyError:
        record = collection.find_one_and_update(key_filter, update, return_document=ReturnDocument.AFTER)
    if record["count"] > maximum:
        seconds = max(1, math.ceil((expires - timestamp).total_seconds()))
        raise HTTPException(429, "Too many attempts. Try again later.", headers={"Retry-After": str(seconds)})
