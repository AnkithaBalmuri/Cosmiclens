from fastapi import APIRouter, HTTPException, Request, Response, status

from app.core.auth import (
    CsrfSessionDep,
    DatabaseDep,
    OriginDep,
    SessionDep,
    SettingsDep,
    clear_limit,
    clear_session_cookie,
    rate_limit,
    set_session_cookie,
)
from app.core.security import (
    csrf_token,
    hash_password,
    session_cookie_name,
    token_digest,
    verify_password,
)
from app.schemas.identity import (
    AuthView,
    LoginRequest,
    PasswordChange,
    RegisterRequest,
    UserPatch,
    UserView,
)
from app.services.identity import IdentityService, normalized_email

router = APIRouter(prefix="/api", tags=["identity"])


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def issue_session(service: IdentityService, user_id, response: Response, settings: SettingsDep,
                  request: Request) -> AuthView:
    # Revoke the browser's previous session when switching accounts.
    old = request.cookies.get(session_cookie_name(settings.app_env == "production"))
    if old:
        service.db.sessions.delete_one({"_id": token_digest(old)})
    user = service.view(user_id)
    token = service.create_session(user_id, settings.session_hours)
    set_session_cookie(response, token, settings)
    return AuthView(user=user, csrf_token=csrf_token(token))


@router.post("/auth/register", response_model=AuthView, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, request: Request, response: Response,
             database: DatabaseDep, settings: SettingsDep, _: OriginDep) -> AuthView:
    rate_limit(database, "register-ip", client_ip(request), 10)
    service = IdentityService(database)
    return issue_session(service, service.register(data), response, settings, request)


@router.post("/auth/login", response_model=AuthView)
def login(data: LoginRequest, request: Request, response: Response,
          database: DatabaseDep, settings: SettingsDep, _: OriginDep) -> AuthView:
    rate_limit(database, "login-ip", client_ip(request), 20)
    rate_limit(database, "login-email", normalized_email(str(data.email)), 5)
    service = IdentityService(database)
    user_id = service.login(data)
    clear_limit(database, "login-email", normalized_email(str(data.email)))
    return issue_session(service, user_id, response, settings, request)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, session: CsrfSessionDep, database: DatabaseDep,
           settings: SettingsDep) -> None:
    database.get().sessions.delete_one({"_id": token_digest(session.token)})
    clear_session_cookie(response, settings)


@router.get("/auth/me", response_model=AuthView)
def auth_me(response: Response, session: SessionDep, database: DatabaseDep) -> AuthView:
    response.headers["Cache-Control"] = "no-store"
    return AuthView(user=IdentityService(database).view(session.user_id), csrf_token=csrf_token(session.token))


@router.get("/users/me", response_model=UserView, tags=["users"])
def user_me(response: Response, session: SessionDep, database: DatabaseDep) -> UserView:
    response.headers["Cache-Control"] = "no-store"
    return IdentityService(database).view(session.user_id)


@router.patch("/users/me", response_model=UserView, tags=["users"])
def update_user(data: UserPatch, response: Response, session: CsrfSessionDep,
                database: DatabaseDep) -> UserView:
    response.headers["Cache-Control"] = "no-store"
    return IdentityService(database).update(session.user_id, data)


@router.post("/auth/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(data: PasswordChange, response: Response, session: CsrfSessionDep,
                    database: DatabaseDep, settings: SettingsDep) -> None:
    rate_limit(database, "password-change", str(session.user_id), 5)
    db = database.get()
    user = db.users.find_one({"_id": session.user_id})
    if not user or not verify_password(user["password_hash"], data.current_password.get_secret_value()):
        raise HTTPException(401, "Current password is incorrect")
    new_hash = hash_password(data.new_password.get_secret_value())
    from app.services.identity import now

    def apply(mongo_session):
        result = db.users.update_one({"_id": session.user_id, "password_hash": user["password_hash"]},
            {"$set": {"password_hash": new_hash, "updated_at": now()}}, session=mongo_session)
        if not result.matched_count:
            raise HTTPException(409, "Password changed concurrently. Please sign in again.")
        db.sessions.delete_many({"user_id": session.user_id}, session=mongo_session)

    database.transaction(apply)
    clear_session_cookie(response, settings)
