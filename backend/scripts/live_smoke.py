"""Live integration smoke test. Creates and removes only its own disposable account."""
import io
import secrets
import uuid

import httpx
from PIL import Image, ImageDraw

from app.core.config import get_settings
from app.core.database import get_database
from app.services.workspace import Workspace


def main():
    email = f"cosmiclens-smoke-{uuid.uuid4().hex}@example.com"
    password = secrets.token_urlsafe(24)
    db_service = get_database()
    db = db_service.get()
    settings = get_settings()
    results = []
    def check(label, response, expected):
        results.append((label, response.status_code, response.status_code in expected))
        return response
    with httpx.Client(base_url="http://localhost:8000", headers={"Origin": "http://localhost:3000"}, timeout=120) as client:
        try:
            check("health", client.get("/api/health"), {200})
            reg = check("registration", client.post("/api/auth/register", json={"email": email, "password": password,
                "confirm_password": password, "display_name": "Integration check"}), {201})
            if reg.status_code != 201:
                return
            csrf = {"X-CSRF-Token": reg.json()["csrf_token"]}
            check("duplicate", client.post("/api/auth/register", json={"email": email, "password": password,
                "confirm_password": password, "display_name": "Integration check"}), {409})
            check("profile", client.get("/api/users/me"), {200})
            image = Image.new("RGB", (256, 256), "#08091c")
            draw = ImageDraw.Draw(image)
            for _ in range(70):
                x, y = secrets.randbelow(256), secrets.randbelow(256)
                draw.ellipse((x, y, x+2, y+2), fill="white")
            buffer = io.BytesIO()
            image.save(buffer, "PNG")
            payload = buffer.getvalue()
            for label, use_ai in [("image upload", "false"), ("AI vision upload", "true")]:
                upload = check(label, client.post("/api/discoveries", headers=csrf,
                    files={"file": ("sky.png", payload, "image/png")}, data={"use_ai": use_ai}), {201})
                if upload.status_code == 201:
                    did = upload.json()["id"]
                    check(label + " image read", client.get(f"/api/discoveries/{did}/image"), {200})
                    check(label + " save", client.patch(f"/api/discoveries/{did}/save?saved=true", headers=csrf), {200})
            check("document ingestion", client.post("/api/research/documents", headers=csrf,
                data={"title": "Smoke test astronomy"}, files={"file": ("notes.txt",
                b"Exoplanet transits cause a measurable dip in the brightness of a host star.", "text/plain")}), {201})
            answer = check("grounded assistant", client.post("/api/assistant/ask", headers=csrf,
                json={"question": "How do exoplanet transits detect planets?"}), {200})
            if answer.status_code == 200:
                cid = answer.json()["conversation_id"]
                check("conversation history", client.get(f"/api/assistant/conversations/{cid}"), {200})
                results.append(("answer citations", len(answer.json()["citations"]), bool(answer.json()["citations"])))
            check("NASA search", client.get("/api/space/search", params={"q": "galaxies"}), {200})
            highlight = check("NASA highlight", client.get("/api/space/highlight"), {200})
            if highlight.status_code == 200:
                print("NASA highlight source:", highlight.json()["kind"])
            check("logout", client.post("/api/auth/logout", headers=csrf), {204})
            check("protected after logout", client.get("/api/users/me"), {401})
            check("incorrect password", client.post("/api/auth/login", json={"email": email, "password": "incorrect"}), {401})
            check("login", client.post("/api/auth/login", json={"email": email, "password": password}), {200})
            check("session persistence", client.get("/api/auth/me"), {200})
        finally:
            user = db.users.find_one({"email": email})
            if user:
                owner = user["_id"]
                workspace = Workspace(db_service, settings)
                for item in db.discoveries.find({"owner_id": owner}):
                    workspace.delete_discovery(owner, str(item["_id"]))
                for item in db.research_documents.find({"owner_id": owner}):
                    workspace.delete_document(owner, str(item["_id"]))
                for name in ("ai_messages", "ai_conversations", "user_profiles", "user_preferences"):
                    db[name].delete_many({"owner_id": owner} if name.startswith("ai_") else {"user_id": owner})
                db.sessions.delete_many({"user_id": owner})
                db.users.delete_one({"_id": owner, "email": email})
            print("\n".join(f"{label}: {status} {'PASS' if ok else 'FAIL'}" for label, status, ok in results))
            if any(not ok for _, _, ok in results):
                raise SystemExit(1)


if __name__ == "__main__":
    main()
