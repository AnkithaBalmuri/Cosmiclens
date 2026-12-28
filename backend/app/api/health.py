from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.auth import DatabaseDep

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "cosmiclens-api"
    version: str = "0.1.0"


@router.get("/api/v1/health", response_model=HealthResponse)
def legacy_health() -> HealthResponse:
    """Process liveness, retained for Stage 1 clients."""
    return HealthResponse()


class DatabaseHealth(HealthResponse):
    database: Literal["connected", "unconfigured", "unavailable"]


@router.get("/api/health", response_model=DatabaseHealth)
def health(database: DatabaseDep) -> DatabaseHealth:
    return DatabaseHealth(database=database.state())


@router.get("/api/v1/ready")
def readiness(database: DatabaseDep) -> dict[str, str]:
    state = database.state()
    if state != "connected":
        raise HTTPException(503, "Database is not configured" if state == "unconfigured"
                            else "Database is unavailable")
    return {"status": "ready", "database": "ok"}
