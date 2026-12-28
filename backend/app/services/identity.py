from datetime import UTC, datetime, timedelta
from typing import Any

from bson import ObjectId
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from app.core.database import Database
from app.core.security import (
    dummy_password_hash,
    hash_password,
    needs_rehash,
    new_session_token,
    token_digest,
    verify_password,
)
from app.schemas.identity import LoginRequest, Preferences, RegisterRequest, UserPatch, UserView


def now() -> datetime:
    return datetime.now(UTC)


def normalized_email(email: str) -> str:
    return email.strip().casefold()


class IdentityService:
    def __init__(self, database: Database):
        self.database = database
        self.db = database.get()

    def register(self, data: RegisterRequest) -> ObjectId:
        email = normalized_email(str(data.email))
        password_hash = hash_password(data.password.get_secret_value())
        user_id = ObjectId()
        timestamp = now()

        def create(session: Any) -> None:
            self.db.users.insert_one({
                "_id": user_id, "email": email, "password_hash": password_hash,
                "created_at": timestamp, "updated_at": timestamp,
            }, session=session)
            self.db.user_profiles.insert_one({
                "user_id": user_id, "display_name": data.display_name, "bio": None,
                "created_at": timestamp, "updated_at": timestamp,
            }, session=session)
            self.db.user_preferences.insert_one({
                "user_id": user_id, **Preferences().model_dump(),
                "created_at": timestamp, "updated_at": timestamp,
            }, session=session)

        try:
            self.database.transaction(create)
        except DuplicateKeyError:
            raise HTTPException(409, "Email is already registered") from None
        return user_id

    def login(self, data: LoginRequest) -> ObjectId:
        user = self.db.users.find_one({"email": normalized_email(str(data.email))})
        stored = user["password_hash"] if user else dummy_password_hash()
        valid = verify_password(stored, data.password.get_secret_value())
        if not user or not valid:
            raise HTTPException(401, "Invalid email or password")
        if needs_rehash(stored):
            self.db.users.update_one(
                {"_id": user["_id"], "password_hash": stored},
                {"$set": {"password_hash": hash_password(data.password.get_secret_value()),
                          "updated_at": now()}},
            )
        return user["_id"]

    def create_session(self, user_id: ObjectId, hours: int) -> str:
        token = new_session_token()
        timestamp = now()
        self.db.sessions.insert_one({
            "_id": token_digest(token), "user_id": user_id, "created_at": timestamp,
            "expires_at": timestamp + timedelta(hours=hours),
        })
        return token

    def session_user(self, token: str) -> ObjectId:
        if len(token) != 43 or not token.isascii():
            raise HTTPException(401, "Authentication required")
        session = self.db.sessions.find_one({"_id": token_digest(token), "expires_at": {"$gt": now()}})
        if not session or not self.db.users.find_one({"_id": session["user_id"]}, {"_id": 1}):
            raise HTTPException(401, "Authentication required")
        return session["user_id"]

    def view(self, user_id: ObjectId) -> UserView:
        user = self.db.users.find_one({"_id": user_id}, {"password_hash": 0})
        profile = self.db.user_profiles.find_one({"user_id": user_id})
        prefs = self.db.user_preferences.find_one({"user_id": user_id})
        if not user or not profile or not prefs:
            raise HTTPException(503, "User record is incomplete")
        return UserView(
            id=str(user_id), email=user["email"], display_name=profile["display_name"],
            bio=profile.get("bio"), preferences=Preferences(
                theme=prefs["theme"], distance_unit=prefs["distance_unit"]
            ), created_at=user["created_at"], updated_at=user["updated_at"],
        )

    def update(self, user_id: ObjectId, data: UserPatch) -> UserView:
        changes = data.model_dump(exclude_unset=True)
        prefs = changes.pop("preferences", {})
        timestamp = now()

        def apply(session: Any) -> None:
            if changes:
                result = self.db.user_profiles.update_one(
                    {"user_id": user_id}, {"$set": {**changes, "updated_at": timestamp}}, session=session
                )
                if not result.matched_count:
                    raise HTTPException(503, "User record is incomplete")
            if prefs:
                result = self.db.user_preferences.update_one(
                    {"user_id": user_id}, {"$set": {**prefs, "updated_at": timestamp}}, session=session
                )
                if not result.matched_count:
                    raise HTTPException(503, "User record is incomplete")
            self.db.users.update_one({"_id": user_id}, {"$set": {"updated_at": timestamp}}, session=session)

        self.database.transaction(apply)
        return self.view(user_id)
