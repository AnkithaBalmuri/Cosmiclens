# Master implementation checklist

This checklist follows the supplied master instruction. Each stage requires tests and a verified completion record before the next stage begins. Feature-specific indexes are introduced with their features.

| Stage | Scope and acceptance | Dependencies | Status |
| --- | --- | --- | --- |
| 1 | Existing Next.js/FastAPI foundation, configuration and health checks | Node.js, Python | Complete |
| 2 | Sessions, registration, login/logout, profiles, preferences, ownership, indexes and health; verify real persistence and transactions | Atlas replica set and database read/write/index permissions | Complete; live Atlas flow verified |
| 3 | Responsive homepage and reusable navigation, cards, search, dialogs, feedback and media controls; verify accessible interactions and real empty states | Stage 2; content from later stages must be shown only when available | Planned |
| 4 | SkyDiary uploads, metadata, gallery, timeline, search, collections, deletion, historical context and clearly labeled image inference | Stage 2, Cloudinary, approved weather source and astronomy calculations | Planned |
| 5 | Image discovery, source-aware descriptions, similarity, uncertainty and saved results; evaluate model and identity claims | Stages 2 and 4, suitable vision model and source catalogues | Planned |
| 6 | Searchable image library, detail views, credits, licenses, favorites and collections | NASA/ESA approved sources, Stage 2 for saves | Planned |
| 7 | Authorized video search, playback, details, playlists and watch history | Embeddable source terms, Stage 2 | Planned |
| 8 | Curated courses, lessons, diagrams, quizzes, assessments and progress | Reviewed scientific sources, Stage 2 | Planned |
| 9 | Theory pages with history, evidence, limitations, consensus and references | Stage 8 content system and review | Planned |
| 10 | Responsive 3D scenes, orbital demonstrations, fallbacks and accuracy labels | Verified scientific data, licensed assets, Three.js | Planned |
| 11 | Mission and cosmic history timelines with sourced milestones | Reviewed mission records and media | Planned |
| 12 | NASA and other live sources, freshness, attribution, caching and quota handling | NASA key and approved feeds | Planned |
| 13 | Calendar, reminders and location-aware night sky estimates | Verified event sources, validated calculations and consent | Planned |
| 14 | Cosmic AI, private document ingestion, retrieval, validated citations and evaluation | Groq key/model, private storage, persistent Chroma and local embeddings | Planned |
| 15 | Scale, gravity, distance and other labeled educational simulators | Stage 10 and verified scientific inputs | Planned |
| 16 | Personalized dashboard, saved resources, privacy, account deletion and export | Earlier user-owned features | Planned |
| 17 | Security, accessibility, end-to-end tests, performance, monitoring, backups and deployment | Hosting accounts, HTTPS domains, Atlas, Cloudinary and persistent vector storage | Planned |

## Cross-stage content management

- [ ] Add authorized editor roles and audit records before exposing administration.
- [ ] Implement draft, review and publish workflows for articles, theories, media and references.
- [ ] Record source, creator, license, attribution and verification dates.
- [ ] Curate reviewed astronomy content incrementally alongside Stages 8 and 9.

## External configuration

| Dependency | Configuration | Status |
| --- | --- | --- |
| MongoDB Atlas | `MONGODB_URI`, `MONGODB_DATABASE` | Configured locally; live authentication and persistence verified. Narrow the current broad role before production. |
| Cloudinary | `CLOUDINARY_URL` | Supplied locally, integration unverified |
| Groq | `GROQ_API_KEY`, `GROQ_MODEL` | Key supplied locally, model selection and integration pending |
| NASA | `NASA_API_KEY` | Supplied locally, integration unverified |
| Hosting and domains | Vercel, Python host, HTTPS and persistent storage | Not configured |

Secrets belong in `backend/.env` locally or a hosting secret manager. Rotate credentials shared in chat before production use. Never commit them.
