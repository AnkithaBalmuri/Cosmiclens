# Architecture

## System boundaries

The browser renders a Next.js App Router application using React, TypeScript and Tailwind CSS. It calls the FastAPI HTTP API. FastAPI validates requests and owns authorization, provider credentials and access to persistent data. MongoDB Atlas stores application records. Future services will use Cloudinary for approved media assets, Groq for generation, Sentence Transformers and ChromaDB for research retrieval, and NASA and approved ESA sources for external content.

```text
Browser → Next.js UI → FastAPI /api
                           ├─ MongoDB Atlas (implemented)
                           ├─ Cloudinary (planned)
                           ├─ NASA / approved ESA sources (planned)
                           └─ Research worker → ChromaDB / embeddings / Groq (planned)
```

The browser calls the API directly for health and identity. Stage 2 implements cookie sessions, CSRF checks and ownership-scoped profile updates. For production, prefer a same-origin reverse proxy. Separate long-running ingestion from request handling using a durable job queue when uploads are implemented.

## Module responsibilities

| Module | Planned responsibility |
| --- | --- |
| Home Dashboard | Personalized overview of saved content and upcoming events |
| SkyDiary | Private observations, notes and photo records |
| Space Explorer | Browse verified objects and missions |
| Cosmic Academy | Structured lessons and learning progress |
| Cosmic AI | Grounded conversations with citations and history |
| Media Library | Search licensed images and videos with attribution |
| Interactive 3D Universe | React Three Fiber scenes with scale and realism labels |
| Scientific Theories | Historical context, evidence, limitations and acceptance |
| Live Space Hub | Timestamped external updates and discoveries |
| Astronomy Calendar | Events with source, time zone and date precision |
| Space Missions | Mission profiles and milestones |
| Cosmic Timeline | Chronological, sourced historical events |
| Accounts | Identity, preferences and ownership enforcement |
| Research Library | Private paper records and processing status |
| Simulators | Educational tools with explicit assumptions and units |

Each future backend module should separate HTTP routes, request and response schemas, services, repositories and provider adapters as complexity warrants. Keep provider interfaces replaceable and test against fixtures. Introduce 3D dependencies with the first scene to avoid shipping unused code.

## Quality and security

Use UTC timestamps, explicit units and provenance on scientific values. Distinguish observational data from artistic scenes and simplified simulations. Enforce ownership in repository queries, validate input sizes and types, apply rate limits, protect uploads and redact secrets from logs. Use accessible controls, keyboard navigation, reduced-motion support and responsive layouts. Add tests for authorization, source attribution, failure states and provider contracts as features arrive.

The foundation and Stage 2 implement health and readiness endpoints, restricted CORS, environment-based settings, user storage and session authentication. See `identity.md` for the session flow and limitations.
