# CosmicLens

CosmicLens is an astronomy image explorer and research assistant built with Next.js, FastAPI and MongoDB. It includes private accounts, image analysis, a NASA archive browser, a sourced knowledge library and document-grounded conversations.

## Run locally in PowerShell

Use Python 3.12+, Node.js 20.9+ and npm. From the project root, set up the backend.

```powershell
Set-Location 'C:\Users\ankit\Documents\Codex\2026-12-28\new-chat'
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e '.[dev]'
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Configure the Atlas URI in `.env` and save it. Start the API from the same directory.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

In a second terminal, start the frontend.

```powershell
Set-Location 'C:\Users\ankit\Documents\Codex\2026-12-28\new-chat\frontend'
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Open [CosmicLens](http://localhost:3000/) and register. The [API documentation](http://localhost:8000/docs) and [health check](http://localhost:8000/api/health) are available in development. Use `localhost` consistently. Stop servers with Ctrl+C.

## MongoDB Atlas

1. Create an Atlas project and a replica-set deployment supporting transactions.
2. Create a database user with `readWrite` access to the chosen database. Allow your current public IP in Network Access.
3. In Connect → Drivers, copy the connection string and replace its placeholders. Percent-encode special characters in the username and password.
4. Set `MONGODB_URI` and `MONGODB_DATABASE` in `backend/.env`. Restart the API and check that health reports `connected`. A missing URI reports `unconfigured`; a failed connection or index initialization reports `unavailable`.

Keep `.env` private. Rotate credentials previously shared in chat and update the local file. Never put backend secrets in `NEXT_PUBLIC_*` variables.

## Integrations

| Backend variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DATABASE` | Required for accounts and private data. |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_VISION_MODEL` | Optional live text and vision models. Without a key the assistant returns labelled retrieved excerpts and image analysis can measure pixels locally. |
| `CLOUDINARY_URL`, `STORAGE_MODE` | Optional authenticated Cloudinary image storage. `auto` selects Cloudinary when configured, otherwise local storage. |
| `NASA_API_KEY` | Optional NASA APOD key. Without one the API uses `DEMO_KEY`. The NASA image archive is also available. |
| `EMBEDDING_MODEL`, `EMBEDDING_CACHE` | FastEmbed model and local cache. The default model downloads on first use; no embedding API key is needed. |
| `CHUNK_SIZE`, `CHUNK_OVERLAP` | Document chunk sizes in characters. Overlap must be smaller than size. |
| `UPLOAD_PATH` | Local image directory. Research files are stored in its sibling `research` directory. |
| `APP_ENV`, `FRONTEND_ORIGINS`, `SESSION_HOURS` | Cookie security, explicit CORS origins and session lifetime. |

The frontend needs only `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`. Configure optional services in the backend environment. See [Prototype architecture and operations](docs/prototype.md) for details.

## Verification

```powershell
Set-Location 'C:\Users\ankit\Documents\Codex\2026-12-28\new-chat\backend'
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check app tests
Set-Location ..\frontend
npm run typecheck
npm run build
```

Tests use an in-memory MongoDB mock. The separate live smoke check creates a disposable account, exercises configured services and removes its own data. Run it from `backend` only while the local API is running.

```powershell
Set-Location ..\backend
.\.venv\Scripts\python.exe -m scripts.live_smoke
```

## Documentation

- [Navy redesign and functionality upgrade](docs/ui-upgrade.md)
- [Theory Explorer and Space Updates](docs/theory-explorer.md)

- [Prototype architecture, limits and deployment](docs/prototype.md)
- [Identity and API](docs/identity.md)
- [Database schemas](docs/database.md)

Earlier stage documents describe the historical implementation and may differ from the current prototype.
