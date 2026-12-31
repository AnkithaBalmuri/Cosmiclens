from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile
from pydantic import ValidationError

from app.core.auth import CsrfSessionDep, DatabaseDep, SessionDep, SettingsDep, rate_limit
from app.schemas.explorer import (
    Answer,
    AskRequest,
    DiscoveryView,
    DocumentView,
    LocationFields,
    MemoryFields,
)
from app.services import nasa
from app.services.media import MAX_IMAGE_BYTES, MediaStorage, image_metadata
from app.services.retrieval import knowledge
from app.services.workspace import Workspace, owned

router = APIRouter(prefix="/api", tags=["explorer"])


@router.get("/explorer/config")
def capabilities(session: SessionDep, settings: SettingsDep):
    return {"vision_configured": bool(settings.groq_api_key.get_secret_value() and settings.groq_vision_model),
            "assistant_mode": "groq" if settings.groq_api_key.get_secret_value() else "local_retrieval",
            "storage": "cloudinary" if MediaStorage(settings).cloud else "local"}


@router.get("/space/library")
def library(q: Annotated[str, Query(max_length=100)] = ""):
    search = q.strip().casefold()
    return [item for item in knowledge() if search in
            f"{item['category']} {item['title']} {item['text']}".casefold()]


@router.get("/space/highlight")
def highlight(settings: SettingsDep):
    return nasa.highlight(settings)


@router.get("/space/search")
def search(q: Annotated[str, Query(min_length=2, max_length=100)]):
    return nasa.search(q)


@router.post("/discoveries", response_model=DiscoveryView, status_code=201)
def upload_discovery(session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep,
                     file: Annotated[UploadFile, File()], use_ai: Annotated[bool, Form()] = False,
                     location: Annotated[str | None, Form(max_length=1500)] = None):
    rate_limit(database, "image-upload", str(session.user_id), 20)
    return Workspace(database, settings).create_discovery(session.user_id, file.file.read(MAX_IMAGE_BYTES + 1), use_ai, location_fields(location))


@router.post("/discoveries/metadata")
def metadata(session: CsrfSessionDep, file: Annotated[UploadFile, File()]):
    return image_metadata(file.file.read(MAX_IMAGE_BYTES + 1))


def location_fields(value: str | None) -> LocationFields | None:
    if not value:
        return None
    try:
        return LocationFields.model_validate_json(value)
    except ValidationError:
        raise HTTPException(422, "Check the location fields.") from None


def memory_fields(value: str) -> MemoryFields:
    try:
        return MemoryFields.model_validate_json(value)
    except ValidationError:
        raise HTTPException(422, "Check the memory title, date and location fields.") from None


@router.post("/memories", response_model=DiscoveryView, status_code=201)
def create_memory(session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep,
                  file: Annotated[UploadFile, File()], fields: Annotated[str, Form(max_length=12000)]):
    return Workspace(database, settings).create_memory(
        session.user_id, file.file.read(MAX_IMAGE_BYTES + 1), memory_fields(fields))


@router.patch("/memories/{value}", response_model=DiscoveryView)
def update_memory(value: str, fields: MemoryFields, session: CsrfSessionDep,
                  database: DatabaseDep, settings: SettingsDep):
    return Workspace(database, settings).update_memory(session.user_id, value, fields)


@router.get("/discoveries", response_model=list[DiscoveryView])
def discoveries(session: SessionDep, database: DatabaseDep, settings: SettingsDep,
                q: Annotated[str, Query(max_length=100)] = "", category: Annotated[str, Query(max_length=40)] = "",
                saved: bool | None = None):
    return Workspace(database, settings).list_discoveries(session.user_id, q, category, saved)


@router.get("/discoveries/{value}", response_model=DiscoveryView)
def discovery(value: str, session: SessionDep, database: DatabaseDep, settings: SettingsDep):
    from app.services.workspace import discovery_view
    return discovery_view(owned(database.get().discoveries, value, session.user_id))


@router.get("/discoveries/{value}/image")
def image(value: str, session: SessionDep, database: DatabaseDep, settings: SettingsDep):
    record = owned(database.get().discoveries, value, session.user_id)
    return Response(Workspace(database, settings).media.read(record["image"]), media_type="image/jpeg",
                    headers={"Cache-Control": "private, no-store"})


@router.get("/discoveries/{value}/original")
def original(value: str, session: SessionDep, database: DatabaseDep, settings: SettingsDep):
    record = owned(database.get().discoveries, value, session.user_id)
    ref = record.get("original") or record["image"]
    mime = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
    return Response(Workspace(database, settings).media.read(ref),
                    media_type=mime.get(ref.get("format"), "image/jpeg"),
                    headers={"Cache-Control": "private, no-store"})


@router.patch("/discoveries/{value}/save", response_model=DiscoveryView)
def save(value: str, saved: bool, session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep):
    return Workspace(database, settings).save_discovery(session.user_id, value, saved)


@router.delete("/discoveries/{value}", status_code=204)
def delete(value: str, session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep):
    Workspace(database, settings).delete_discovery(session.user_id, value)


@router.post("/research/documents", response_model=DocumentView, status_code=201)
def upload_document(session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep,
                    file: Annotated[UploadFile, File()], title: Annotated[str, Form(min_length=1, max_length=120)],
                    topic: Annotated[str, Form(max_length=80)] = ""):
    rate_limit(database, "document-upload", str(session.user_id), 10)
    extension = Path(file.filename or "").suffix.lower()
    return Workspace(database, settings).add_document(session.user_id, title.strip(),
        file.file.read(5*1024*1024+1), extension, topic.strip())


@router.get("/research/documents", response_model=list[DocumentView])
def documents(session: SessionDep, database: DatabaseDep):
    return [DocumentView(id=str(d["_id"]), title=d["title"], created_at=d["created_at"], chunk_count=d["chunk_count"])
            for d in database.get().research_documents.find({"owner_id": session.user_id}, {"file_data": 0}).sort("created_at", -1).limit(100)]


@router.delete("/research/documents/{value}", status_code=204)
def delete_document(value: str, session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep):
    Workspace(database, settings).delete_document(session.user_id, value)


@router.post("/assistant/ask", response_model=Answer)
def ask(data: AskRequest, session: CsrfSessionDep, database: DatabaseDep, settings: SettingsDep):
    rate_limit(database, "assistant", str(session.user_id), 30)
    return Workspace(database, settings).ask(session.user_id, data.question, data.conversation_id,
                                             data.discovery_id, data.theory_slug)


@router.get("/assistant/conversations")
def conversations(session: SessionDep, database: DatabaseDep):
    return [{"id": str(c["_id"]), "title": c["title"], "updated_at": c["updated_at"]}
            for c in database.get().ai_conversations.find({"owner_id": session.user_id}).sort("updated_at", -1).limit(100)]


@router.get("/assistant/conversations/{value}")
def messages(value: str, session: SessionDep, database: DatabaseDep):
    conv = owned(database.get().ai_conversations, value, session.user_id)
    return [{"role": m["role"], "text": m["text"], "citations": m.get("citations", []), "mode": m.get("mode")}
            for m in database.get().ai_messages.find({"owner_id": session.user_id, "conversation_id": conv["_id"]})
            .sort("created_at", 1).limit(200)]


@router.delete("/assistant/conversations/{value}", status_code=204)
def delete_conversation(value: str, session: CsrfSessionDep, database: DatabaseDep):
    db = database.get()
    conv = owned(db.ai_conversations, value, session.user_id)
    def remove(mongo_session):
        db.ai_messages.delete_many({"owner_id": session.user_id, "conversation_id": conv["_id"]}, session=mongo_session)
        db.ai_conversations.delete_one({"_id": conv["_id"], "owner_id": session.user_id}, session=mongo_session)
    database.transaction(remove)
