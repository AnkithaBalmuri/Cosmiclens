# CosmicLens prototype

## Architecture

The Next.js application uses the FastAPI API through a credentialed browser connection. Registration and login issue an opaque HttpOnly session cookie. The server stores a digest of the token, hashes passwords with Argon2id and requires an allowed Origin and CSRF token for authenticated writes. MongoDB stores accounts, profiles, preferences, sessions, discoveries, research metadata, vector chunks and conversation history. Queries for private resources include the authenticated owner ID.

Image uploads are decoded, size checked, resized and re-encoded to JPEG before storage. Cloudinary uploads use authenticated delivery and the API proxies authorized reads. Local storage is available when Cloudinary is unconfigured or explicitly disabled. Local pixel analysis measures colour, brightness and edges. With Groq enabled, users can choose vision analysis and receive a tentative category, description and uncertainty. A small NASA-linked catalog bounds possible identification suggestions. These remain unverified visual hypotheses. The model does not verify named objects, distances or sizes. Related NASA imagery and reference summaries provide scientific context.

NASA APOD is requested from the NASA API. If it is unavailable, a clearly labelled NASA image archive feature is selected for the day. NASA search results and library illustrations include source links and available credits. The curated summaries are CosmicLens editorial content linked to NASA references.

## Research and retrieval

Authenticated users can upload UTF-8 text or text-based, unencrypted PDFs up to 5 MB and 60 pages. The API extracts text, normalizes whitespace, splits it into overlapping chunks and records page, title, topic and chunk ID. FastEmbed generates embeddings locally. MongoDB stores vectors alongside the chunks. Retrieval performs cosine similarity over the curated library and the current user's chunks. Retrieved excerpts and recent conversation context are sent to Groq when configured. Responses must contain valid source IDs. Without Groq, the assistant displays labelled retrieved excerpts. An insufficient-evidence response is returned when retrieval finds no matches.

The first embedding request downloads the configured model to `EMBEDDING_CACHE`. Provide network access during initialization or pre-populate that cache. Changing the model requires re-indexing existing documents. The prototype scans vectors in application memory and limits private candidates to 10,000 chunks. A larger deployment needs a dedicated indexed vector search service. Scanned PDFs require OCR before upload.

## Operations

Atlas must support transactions and the database user must be able to create indexes. Rate limits use shared MongoDB counters. Session cookies are Secure in production and SameSite=Lax. Deploy the frontend and API on the same site over HTTPS, preferably behind a common reverse proxy, and set the exact frontend origins. Set `APP_ENV=production` and configure `NEXT_PUBLIC_API_BASE_URL` at frontend build time. Cross-site cookie deployment requires a deliberate cookie and CSRF design change.

Vercel can host the Next.js frontend. Run FastAPI separately on a Python service with outbound access to Atlas and configured providers. Supply a persistent private volume for research files, local images and model cache, or replace local storage before using ephemeral instances. Back up MongoDB and the private files together. Cloudinary covers images only. Configure request-size limits at the reverse proxy as well as in the application. Disable public API documentation in production as configured by `APP_ENV`.

## API

Development OpenAPI is available at `/docs` and `/openapi.json`. The identity endpoints are under `/api/auth` and `/api/users`. Exploration endpoints include `/api/space/library`, `/api/space/highlight`, `/api/space/search`, `/api/discoveries`, `/api/research/documents` and `/api/assistant`. Obtain the CSRF token from login, registration or `/api/auth/me` and send it as `X-CSRF-Token` on authenticated writes.

## Limits

Vision results are visual hypotheses and can be inaccurate. There is no astronomical plate solving or verified object identification. Reference information is curated and limited to the included topics and uploaded documents. NASA and Groq availability and quotas depend on their services. Research uploads are private to the account, and retrieved excerpts are sent to Groq when the live assistant is used. The local vector scan is intended for a small prototype. Production operation also requires monitoring, backups, credential rotation and a security review.
