# Assistant, maps and image storage

## Deployment

The repository defines a Next.js frontend and FastAPI backend as Vercel Services in
`vercel.json`. The existing rewrite routes `/api/*` to FastAPI. Deploy from the
repository root. For that arrangement leave the frontend's
`NEXT_PUBLIC_API_BASE_URL` empty so browser requests use the same origin. For
separate hosting, set it to the public backend base URL and rebuild the frontend.

The public production health endpoint timed out during the local check. No
production deployment or live Groq, Cloudinary or Atlas transaction was verified.

## Backend environment

Set these in the backend service's deployment environment.

| Variable | Purpose |
| --- | --- |
| `APP_ENV` | Set to `production` for the production service. |
| `MONGODB_URI`, `MONGODB_DATABASE` | Existing database connection and database name. |
| `GROQ_API_KEY` | Groq account key, obtained from GroqCloud. Optional for text answers. |
| `GROQ_MODEL` | Text model ID, for example `openai/gpt-oss-20b`. |
| `GROQ_VISION_MODEL` | Vision-capable model ID available to your Groq account. |
| `CLOUDINARY_URL` | Cloudinary product environment URL, obtained from Cloudinary. Backend only. |
| `STORAGE_MODE` | Set `cloudinary` for production image storage. `auto` also selects Cloudinary in production. |
| `UPLOAD_PATH` | Local development image directory when using local storage. |
| `EMBEDDING_MODEL` | FastEmbed model ID, default `BAAI/bge-small-en-v1.5`. |
| `EMBEDDING_CACHE` | Directory containing the model files. |
| `EMBEDDING_LOCAL_ONLY` | Defaults to true. Missing files trigger lexical retrieval. |
| `CHUNK_SIZE`, `CHUNK_OVERLAP` | Document chunk sizes in characters. Overlap must be smaller than size. |
| `NASA_API_KEY` | Optional NASA data integration key. |

Use the existing application environment settings for the remaining services.
Never put backend credentials in `NEXT_PUBLIC_*` variables or commit local
`.env` files. The frontend may set `NEXT_PUBLIC_PHOTON_URL` to a Photon
instance. This URL is public.

## Model and storage limits

FastEmbed is initialized lazily and reused within an instance. With local-only
loading, provision the model cache ahead of time or use lexical retrieval.
Serverless instances can be replaced at any time. A temporary cache such as
`/tmp/fastembed` is not persistent. Enabling downloads requires network access
and may increase cold-start latency. The lexical index remains available when
model initialization fails.

Cloudinary stores authenticated image assets. The database retains the asset
reference and the application serves the image through its existing route.
Research document bytes and text chunks are stored in MongoDB. Existing local
research files remain supported for deletion.

Vercel documents a default 4.5 MB function request-body limit and a larger
20 MiB option in public beta on eligible Fluid compute deployments. An 8 MB
image can exceed the default before reaching FastAPI. Confirm your deployment's
available limit or host the backend on a service that accepts the required
payload size. Python function bundle limits also apply.

## Maps

Leaflet displays OpenStreetMap tiles with attribution. Place search and reverse
lookup use Photon. Search is debounced, cancellable and cached in the browser.
The public Photon instance is intended for occasional use. For production
traffic, provision an appropriately hosted instance and set
`NEXT_PUBLIC_PHOTON_URL` to its base URL. Browser location is requested only
when the user presses the location button. Search terms and selected
coordinates are sent to the configured geocoder.

References
- https://vercel.com/docs/services
- https://vercel.com/docs/functions/limitations
- https://github.com/qdrant/fastembed
- https://github.com/komoot/photon
- https://cloudinary.com/documentation/upload_images
- https://console.groq.com/docs/vision

## Local checks

From the repository root in PowerShell:

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest tests/test_assistant_location_media.py -q
Set-Location ..\frontend
node --experimental-strip-types --test tests/geocoding.test.mjs
npm run typecheck
npm run build
```

After configuring the services, test an astronomy question with and without
Groq, search and select a public landmark, try the location button with
permission granted and denied, and save a small image in each upload mode.
Refresh the detail page to check the stored location and image. Verify the
production health endpoint and the function logs after deployment.

## Publish

Review the changes and commit only the intended files. From the repository root:

```powershell
git status --short
git add backend/.env.example backend/app/api/explorer.py backend/app/core/config.py backend/app/knowledge.json backend/app/schemas/explorer.py backend/app/services/intelligence.py backend/app/services/media.py backend/app/services/retrieval.py backend/app/services/workspace.py backend/tests/test_assistant_location_media.py frontend/.env.example frontend/package.json frontend/package-lock.json frontend/src/app/layout.tsx frontend/src/app/pastel.css frontend/src/components/LocationPicker.tsx frontend/src/components/LocationMap.tsx frontend/src/components/workspace/DiscoveryDetail.tsx frontend/src/components/workspace/ExploreViews.tsx frontend/src/components/workspace/JournalViews.tsx frontend/src/components/workspace/ResearchViews.tsx frontend/src/lib/workspace.ts frontend/src/lib/geocoding.ts frontend/tests/geocoding.test.mjs docs/assistant-location-deployment.md
git commit -m "Improve assistant fallback, location maps and image persistence"
git push
```

In Vercel, open the existing project, confirm the environment values for the
target environment, then redeploy the relevant commit. Check the deployment
and function logs and perform the manual checks above. Do not treat a successful
build as proof of a live provider integration.
