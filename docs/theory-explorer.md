# Cosmic Theory Explorer and Space Updates

## Using the feature

Sign in and open **Theory Explorer** or **Space Updates** in the workspace sidebar. The theory catalog contains 20 editorial learning pages spanning the requested categories. Each page includes beginner and advanced explanations, history, principles, predictions, evidence, limitations, alternatives, acceptance, equations where applicable, original references and an interactive connection graph.

Use **Compare theories** to select two to four topics. The comparison includes evidence, predictions, history and acceptance, with specific explanations for common pairs. Save theories, record reading progress, mark completion and write private notes on a detail page. The catalog can filter saved, completed and recently viewed topics. The overview shows a daily featured theory, recent discoveries and papers, continued learning, related topics and saved updates.

Space Updates retrieves public records from NASA Science RSS, ESA Space Science RSS, arXiv, Crossref and OpenAlex. It displays the source publication date separately from the retrieval date. Some sources provide only a month or year, which is preserved. Search and category filters operate on the fetched feed snapshot. Bookmarks retain a source record even when it leaves the live feed. Source excerpts and abstracts are labelled as excerpts. Preprints are marked as such.

The assistant retrieves indexed catalog content and the current user's bookmarked updates alongside the existing knowledge library and document chunks. Opening the assistant from a theory supplies that theory as context, which carries into follow-ups. Questions explicitly requesting recent research also search the current public feed snapshot. A lack of relevant recent results is reported as unavailable.

## API

Public read endpoints

- `GET /api/theories` with optional `q` and `category`
- `GET /api/theories/featured`
- `GET /api/theories/compare?slugs=big-bang,steady-state`
- `GET /api/theories/{slug}`
- `GET /api/theories/{slug}/research` for publication metadata from Crossref, with OpenAlex fallback
- `GET /api/space-updates` with optional `q`, `category`, `source` and `sort` (`newest` or `oldest`)

Authenticated endpoints

- `GET /api/learning/progress`
- `PATCH /api/learning/progress/{slug}` with optional `viewed`, `saved`, `completed`, `progress` and `notes`
- `GET /api/space-updates/bookmarks`
- `POST /api/space-updates/bookmarks` with the source and record ID
- `DELETE /api/space-updates/bookmarks/{id}`
- `POST /api/assistant/ask` accepts an optional `theory_slug`

Mutating requests require the existing session cookie, allowed Origin and `X-CSRF-Token`. Private records are scoped to the authenticated owner.

## Database and operations

MongoDB adds `theory_progress` with a unique owner/slug index and `saved_space_updates` with a unique owner/record-ID index. Bookmarks include the source snapshot and a local embedding for retrieval. Catalog embeddings are added to `knowledge_vectors` on demand. No extra API keys are required for the public feeds. The existing embedding model and Groq configuration still apply.

Feed results are cached per process for 15 minutes. Provider failures are reported individually and available feeds remain usable. The feed is a bounded snapshot, not an exhaustive literature search. Crossref and OpenAlex metadata may be incomplete or revised; consult the original publication. Theory explanations are editorial summaries and speculative proposals are labelled. References are linked to original DOI, arXiv or NASA pages. Check provider terms and rate limits before deploying at scale.

Theory publication searches are cached for one hour. They use title matching to reduce unrelated results and may return no matches.

## Files changed

- `backend/app/api/theories.py`
- `backend/app/api/explorer.py`
- `backend/app/core/database.py`
- `backend/app/main.py`
- `backend/app/schemas/explorer.py`
- `backend/app/services/theory_catalog.py`
- `backend/app/services/space_updates.py`
- `backend/app/services/retrieval.py`
- `backend/app/services/workspace.py`
- `backend/app/theory_references.json`
- `backend/pyproject.toml`
- `backend/tests/test_theories.py`
- `frontend/package.json` and `frontend/package-lock.json`
- `frontend/src/app/globals.css`
- `frontend/src/app/dashboard/[section]/page.tsx`
- `frontend/src/app/dashboard/theories/[slug]/page.tsx`
- `frontend/src/components/SpaceIcon.tsx`
- `frontend/src/components/DashboardShell.tsx`
- `frontend/src/components/workspace/DashboardContent.tsx`
- `frontend/src/components/workspace/ExploreViews.tsx`
- `frontend/src/components/workspace/ResearchViews.tsx`
- `frontend/src/components/workspace/TheoryExplorer.tsx`
- `frontend/src/components/workspace/SpaceUpdates.tsx`
- `frontend/src/lib/theories.ts`
- `README.md` and `docs/theory-explorer.md`

## Verification

Run the existing backend pytest and Ruff checks plus frontend typecheck and build. Tests cover catalog integrity, comparison, source parsing, private progress and bookmarks, and theory-context follow-ups. Live checks used Atlas, Groq, NASA, ESA, arXiv, Crossref and OpenAlex. The browser was checked for catalog, detail graph and update navigation.
