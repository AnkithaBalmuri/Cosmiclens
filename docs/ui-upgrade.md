# CosmicLens navy redesign

## Running locally

Use the existing project at `C:\Users\ankit\Documents\Codex\2026-12-28\new-chat`.
The separate `Documents\CosmicLens` directory named in the request was absent.

```powershell
Set-Location 'C:\Users\ankit\Documents\Codex\2026-12-28\new-chat\backend'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

In another PowerShell window:

```powershell
Set-Location 'C:\Users\ankit\Documents\Codex\2026-12-28\new-chat\frontend'
npm run dev
```

Open http://localhost:3000 . API documentation is at http://localhost:8000/docs in development.

## Configuration

Keep `MONGODB_URI` and `MONGODB_DATABASE` in the backend environment.
The existing `GROQ_API_KEY`, `GROQ_MODEL` and `GROQ_VISION_MODEL` configure live AI.
Without Groq the assistant can return retrieved excerpts, and vision requires a configured model.
`NASA_API_KEY` is optional for APOD. Public scholarly feeds need no key.
`CLOUDINARY_URL` and `STORAGE_MODE` select image storage.
`UPLOAD_PATH`, `EMBEDDING_MODEL` and `EMBEDDING_CACHE` retain their existing meanings.
Set `FRONTEND_ORIGINS` to the frontend origin and `NEXT_PUBLIC_API_BASE_URL` to the API base URL.
No new secret is required for this upgrade.

## Features and data

The landing scene uses lightweight CSS and SVG with reduced-motion support.
The workspace uses navy panels, blue controls and cyan accents. Explicit light-theme preferences remain available.
Explore uses a curated 12-object atlas with NASA image lookup and internal detail pages.
Upload separates independent sky memories from AI analysis. EXIF information can prefill the journal form.
Journal entries support editing, bookmarks, image access, coordinate selection and grid or timeline views.
The knowledge library contains 15 internal guides and the theory catalog contains 27 entries.
Paper search uses Crossref, OpenAlex and arXiv. Metadata and abstract sections are shown when supplied.
The existing assistant, retrieval and conversation history remain in use.
Space updates retain source dates, links and retrieval timestamps.

MongoDB keeps journal entries and analyses in the existing `discoveries` collection.
New collections include `library_state` for user bookmarks and reading progress, `public_papers`
for retrieved metadata, and public snapshots in `knowledge_articles`, `scientific_theories`,
`celestial_objects` and `space_update_archive`. Existing accounts and records are preserved.
Catalog snapshots are upserted on startup; the bundled editorial catalog remains the source for guide pages.

## API additions

- `GET /api/objects` and `GET /api/objects/{slug}`
- `GET /api/guides` and `GET /api/guides/{slug}`
- `POST /api/discoveries/metadata`, `GET /api/discoveries/{id}/original`
- `POST /api/memories`, `PATCH /api/memories/{id}`
- `GET /api/library/state`, `PATCH /api/library/state`
- `GET /api/papers`, `GET /api/papers/{id}`
- `GET /api/space-updates/articles/{id}`

## Verification and limits

Final checks passed with 26 backend tests, Ruff, TypeScript and the Next.js production build.
The live smoke check passed registration, memory creation and editing, original image retrieval,
vision analysis, assistant response, logout, login and journal persistence.
The running API reported Atlas connected. A Black Holes search returned 65 records with
Crossref, OpenAlex and arXiv responding. The live update feed returned 68 records with all
five configured sources responding. Counts vary over time.

The backend test suite uses a MongoDB mock. The separate live smoke check in
`work/upgrade_smoke.py` used a disposable account against the local API and removed its own records.
Live checks included Atlas health, memory creation and editing, original image retrieval,
vision analysis, assistant replies, login persistence, NASA imagery, scholarly search and public feeds.
The desktop landing page was visually inspected. Full mobile browser coverage remains outstanding.

Object search covers the curated atlas. NASA ADS is not integrated.
Paper sections are extracted only from explicitly labelled abstract text and may be unavailable.
Live providers can be slow or unavailable. The map picker uses a simplified local world outline.
The scene uses shaded SVG and CSS illustrations. It has no real-time 3D renderer.

## Changed files

Backend

- `app/api/explorer.py`, `app/api/library.py`, `app/api/theories.py`
- `app/core/database.py`, `app/main.py`
- `app/schemas/explorer.py`, `app/schemas/identity.py`
- `app/services/celestial.py`, `app/services/guides.py`, `app/services/media.py`
- `app/services/papers.py`, `app/services/public_archive.py`
- `app/services/theory_catalog.py`, `app/services/workspace.py`
- `tests/test_identity.py`, `tests/test_theories.py`, `tests/test_upgrade.py`

Frontend

- `src/app/globals.css`, `src/app/page.tsx`
- `src/app/dashboard/discoveries/[id]/page.tsx`
- `src/app/dashboard/explore/[slug]/page.tsx`, `src/app/dashboard/knowledge/[slug]/page.tsx`
- `src/app/dashboard/research/[id]/page.tsx`, `src/app/dashboard/updates/[id]/page.tsx`
- `src/components/CelestialScene.tsx`, `src/components/LocationPicker.tsx`
- `src/components/workspace/DashboardContent.tsx`, `ExploreViews.tsx`, `ResearchViews.tsx`
- `src/components/workspace/DiscoveryDetail.tsx`, `Shared.tsx`, `SpaceUpdates.tsx`
- `src/components/workspace/LibraryViews.tsx`, `JournalViews.tsx`
- `src/lib/library.ts`, `src/lib/workspace.ts`

Documentation and smoke check

- `README.md`, `docs/ui-upgrade.md`, `work/upgrade_smoke.py`
