# Stage progress

## Foundation — complete

The Next.js and FastAPI applications, configuration templates, health checks, architecture, database, ingestion, RAG and deployment plans are in place. See `roadmap.md` for the current tree.

## Identity and persistence — implemented and verified

- Registration, login, logout, cookie sessions, CSRF protection, profiles and preferences are implemented.
- Backend tests and the frontend production build passed.
- A live Atlas check verified registration, duplicate rejection, login, incorrect-password rejection, session persistence, logout and profile updates. The disposable test account was removed afterward.
- The connected Atlas user currently has broad `atlasAdmin` access. Replace it with a dedicated `readWrite` user restricted to the application database and rotate credentials previously shared in chat.

## Later features — awaiting approval

The homepage design, SkyDiary, explorer, media libraries, academy, theories, 3D scenes, live data, calendar, research and AI remain planned. See `master-roadmap.md` for dependencies and acceptance criteria. No production deployment has been verified.
