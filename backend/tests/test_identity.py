from datetime import UTC, datetime, timedelta

import pytest
from conftest import ACCOUNT, ORIGIN, PASSWORD, register
from fastapi import Response
from pymongo.errors import PyMongoError

from app.core.auth import set_session_cookie
from app.core.config import Settings
from app.core.database import Database, get_database
from app.core.security import session_cookie_name
from app.main import app

pytestmark = pytest.mark.anyio


async def test_registration_and_duplicate(client, database):
    response = await register(client)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["email"] == ACCOUNT["email"]
    assert body["user"]["preferences"] == {"theme": "dark", "distance_unit": "km"}
    assert "password" not in response.text and "password_hash" not in response.text
    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    stored = database.get().users.find_one({"email": ACCOUNT["email"]})
    assert stored["password_hash"].startswith("$argon2id$")
    assert stored["password_hash"] != PASSWORD
    assert database.get().user_profiles.count_documents({}) == 1
    assert database.get().user_preferences.count_documents({}) == 1
    duplicate = await register(client, email="ADA@example.com")
    assert duplicate.status_code == 409
    assert database.get().users.count_documents({}) == 1


async def test_login_and_invalid_password(client):
    await register(client)
    client.cookies.clear()
    bad = await client.post("/api/auth/login", json={"email": ACCOUNT["email"], "password": "wrong"})
    assert bad.status_code == 401
    unknown = await client.post("/api/auth/login", json={"email": "other@example.com", "password": "wrong"})
    assert unknown.status_code == 401 and unknown.json() == bad.json()
    good = await client.post("/api/auth/login", json={"email": ACCOUNT["email"], "password": PASSWORD})
    assert good.status_code == 200
    me = await client.get("/api/auth/me")
    assert me.status_code == 200 and me.json() == good.json()
    assert (await client.get("/api/users/me")).json()["email"] == ACCOUNT["email"]


async def test_protection_csrf_and_profile_update(client, database):
    assert (await client.get("/api/auth/me")).status_code == 401
    assert (await client.get("/api/users/me")).status_code == 401
    response = await register(client)
    csrf = response.json()["csrf_token"]
    patch = {"display_name": "Ada Lovelace", "bio": "Observer", "preferences": {"theme": "light", "distance_unit": "mi"}}
    assert (await client.patch("/api/users/me", json=patch)).status_code == 403
    headers = {"X-CSRF-Token": csrf}
    assert (await client.patch("/api/users/me", json=patch, headers={**headers, "Origin": "https://evil.example"})).status_code == 403
    updated = await client.patch("/api/users/me", json=patch, headers=headers)
    assert updated.status_code == 200, updated.text
    assert updated.json()["display_name"] == "Ada Lovelace"
    assert updated.json()["preferences"]["distance_unit"] == "mi"
    assert (await client.get("/api/users/me")).json() == updated.json()
    forbidden = await client.patch("/api/users/me", json={"user_id": "someone-else"}, headers=headers)
    assert forbidden.status_code == 422
    assert database.get().user_profiles.find_one({})["display_name"] == "Ada Lovelace"


async def test_logout_revokes_session(client):
    response = await register(client)
    csrf = response.json()["csrf_token"]
    token = client.cookies.get(session_cookie_name(False))
    assert (await client.post("/api/auth/logout")).status_code == 403
    result = await client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf})
    assert result.status_code == 204
    assert "Max-Age=0" in result.headers["set-cookie"]
    assert (await client.get("/api/auth/me")).status_code == 401
    client.cookies.set(session_cookie_name(False), token)
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_profiles_are_scoped_to_session(client):
    first = await register(client)
    first_cookie = client.cookies.get(session_cookie_name(False))
    second = await register(client, email="grace@example.com", display_name="Grace")
    assert second.status_code == 201
    assert (await client.get("/api/users/me")).json()["display_name"] == "Grace"
    updated = await client.patch("/api/users/me", json={"display_name": "Grace Hopper"},
                                 headers={"X-CSRF-Token": second.json()["csrf_token"]})
    assert updated.status_code == 200
    assert first.json()["user"]["id"] != updated.json()["id"]
    # Switching accounts revoked the previous browser session.
    client.cookies.clear()
    client.cookies.set(session_cookie_name(False), first_cookie)
    assert (await client.get("/api/users/me")).status_code == 401


async def test_production_cookie_flags():
    response = Response()
    set_session_cookie(response, "test-token", Settings(app_env="production", _env_file=None))
    cookie = response.headers["set-cookie"]
    assert "__Host-cosmiclens_session=" in cookie
    assert "Secure" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie


async def test_expired_session(client, database):
    await register(client)
    database.get().sessions.update_many({}, {"$set": {"expires_at": datetime.now(UTC) - timedelta(seconds=1)}})
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_validation_and_origin_do_not_leak_password(client):
    result = await register(client, password="secret")
    assert result.status_code == 422 and "secret" not in result.text
    denied = await client.post("/api/auth/register", json=ACCOUNT, headers={"Origin": "https://evil.example"})
    assert denied.status_code == 403


async def test_auth_validation_identifies_fields_without_echoing_values(client):
    result = await register(client, email="person@localhost", password="short-key", display_name=" ")
    assert result.status_code == 422
    errors = {entry["loc"][1]: entry for entry in result.json()["detail"]}
    assert set(errors) == {"email", "password", "confirm_password", "display_name"}
    assert "12 characters" in errors["password"]["msg"]
    assert "short-key" not in result.text
    assert all("input" not in entry and "ctx" not in entry for entry in errors.values())
    login = await client.post("/api/auth/login", json={"email": "person@localhost", "password": "x"})
    assert login.status_code == 422
    assert login.json()["detail"][0]["loc"] == ["body", "email"]


async def test_trimmed_email_and_display_name(client):
    response = await register(client, email="  Ada@example.com  ", display_name="  Ada  ")
    assert response.status_code == 201
    assert response.json()["user"]["display_name"] == "Ada"
    login = await client.post("/api/auth/login", json={"email": " ada@example.com ", "password": PASSWORD})
    assert login.status_code == 200
    denied = await client.post("/api/auth/register", json=ACCOUNT, headers={"Origin": "null"})
    assert denied.status_code == 403


async def test_rate_limit(client):
    for _ in range(5):
        result = await client.post("/api/auth/login", json={"email": ACCOUNT["email"], "password": "wrong"})
        assert result.status_code == 401
    limited = await client.post("/api/auth/login", json={"email": ACCOUNT["email"], "password": "wrong"})
    assert limited.status_code == 429 and int(limited.headers["Retry-After"]) > 0


async def test_database_health_and_unavailable(client, database, monkeypatch):
    assert (await client.get("/api/health")).json()["database"] == "connected"
    unconfigured = Database(Settings(mongodb_uri="", _env_file=None))
    app.dependency_overrides[get_database] = lambda: unconfigured
    assert (await client.get("/api/health")).json()["database"] == "unconfigured"
    assert (await client.get("/api/v1/ready")).status_code == 503
    assert (await register(client)).status_code == 503

    def fail():
        raise PyMongoError("sensitive connection details")

    monkeypatch.setattr(database, "get", fail)
    app.dependency_overrides[get_database] = lambda: database
    assert (await client.get("/api/health")).json()["database"] == "unavailable"
    result = await register(client)
    assert result.status_code == 503 and "sensitive" not in result.text


async def test_cors_and_api_documentation(client):
    response = await client.get("/api/health")
    assert response.headers["access-control-allow-origin"] == ORIGIN
    denied = await client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in denied.headers
    paths = (await client.get("/openapi.json")).json()["paths"]
    for path, method in [("/api/auth/register", "post"), ("/api/auth/login", "post"),
                         ("/api/auth/logout", "post"), ("/api/auth/me", "get"),
                         ("/api/users/me", "get"), ("/api/users/me", "patch"), ("/api/health", "get")]:
        assert method in paths[path]
