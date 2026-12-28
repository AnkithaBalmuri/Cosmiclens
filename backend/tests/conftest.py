import httpx
import mongomock
import pytest

from app.core.config import Settings, get_settings
from app.core.database import Database, get_database
from app.main import app

ORIGIN = "http://localhost:3000"
PASSWORD = "a long test password 123"
ACCOUNT = {"email": "ada@example.com", "password": PASSWORD, "confirm_password": PASSWORD, "display_name": "Ada"}


@pytest.fixture
def anyio_backend():
    return "asyncio"


class MockDatabase(Database):
    """Execute transaction callbacks in memory. This does not test MongoDB transactions."""

    def transaction(self, operation):
        self.get()
        return operation(None)


@pytest.fixture
def database(monkeypatch):
    client = mongomock.MongoClient(tz_aware=True)
    monkeypatch.setattr(type(client.admin), "command", lambda self, command: {"ok": 1})
    settings = Settings(mongodb_uri="mongodb://mock", app_env="test", _env_file=None)
    db = MockDatabase(settings, client)
    app.dependency_overrides[get_database] = lambda: db
    app.dependency_overrides[get_settings] = lambda: settings
    yield db
    app.dependency_overrides.clear()
    db.close()


@pytest.fixture
async def client(database):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://localhost:8000",
        headers={"Origin": ORIGIN},
    ) as client:
        yield client


async def register(client, **overrides):
    return await client.post("/api/auth/register", json={**ACCOUNT, **overrides,
        "confirm_password": overrides.get("password", PASSWORD)})


