from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError
from starlette.concurrency import run_in_threadpool

from app.api.auth import router as auth_router
from app.api.explorer import router as explorer_router
from app.api.health import router as health_router
from app.api.library import router as library_router
from app.api.theories import router as theories_router
from app.core.config import get_settings
from app.core.database import get_database
from app.services.public_archive import sync_catalogs

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    database = get_database()
    if await run_in_threadpool(database.state) == "connected":
        try:
            await run_in_threadpool(sync_catalogs, database)
        except (HTTPException, PyMongoError):
            # Editorial content remains available from the bundled catalog.
            pass
    try:
        yield
    finally:
        await run_in_threadpool(database.close)


app = FastAPI(
    title="CosmicLens API", version="0.2.0", lifespan=lifespan,
    docs_url=None if settings.app_env == "production" else "/docs",
    redoc_url=None if settings.app_env == "production" else "/redoc",
    openapi_url=None if settings.app_env == "production" else "/openapi.json",
)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.frontend_origins, allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Content-Type", "X-CSRF-Token"],
)
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(explorer_router)
app.include_router(theories_router)
app.include_router(library_router)


@app.middleware("http")
async def private_responses(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith(("/api/auth/", "/api/users/", "/api/discoveries", "/api/memories", "/api/library/state", "/api/research/", "/api/assistant/", "/api/learning/", "/api/space-updates/bookmarks")):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Never return Pydantic's input or context, which can contain passwords.
    errors = []
    for error in exc.errors():
        location = list(error["loc"])
        message = error["msg"]
        if request.url.path in {"/api/auth/login", "/api/auth/register"}:
            field = location[1] if len(location) > 1 and location[0] == "body" else None
            if field == "email":
                message = "Enter a valid email address, such as name@example.com."
            elif field == "password":
                if error["type"] == "too_short" and request.url.path.endswith("register"):
                    message = "Use at least 12 characters for your password."
                elif error["type"] == "too_long":
                    message = "Use no more than 128 characters for your password."
                else:
                    message = "Enter a valid password."
            elif field == "display_name":
                message = "Enter a display name between 1 and 80 characters."
            elif field == "confirm_password":
                message = "Confirm your password. Both passwords must match."
            else:
                message = "Check the submitted fields."
        errors.append({"loc": location, "msg": message, "type": error["type"]})
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(PyMongoError)
async def database_error(request: Request, exc: PyMongoError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": "Database is unavailable"})
