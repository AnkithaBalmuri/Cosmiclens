# Deployment architecture

## Local development

Run Next.js on port 3000 and FastAPI on port 8000. Copy the environment templates into local ignored files. The health check needs no external credentials. See the root README for commands.

## Staging and production

- Deploy the Next.js application to a Node.js hosting service or container. Build with `npm ci` and `npm run build`, then run `npm run start`.
- Deploy FastAPI to a managed container service with an ASGI server. Install the Python package with `pip install .` from `backend`, then run `uvicorn app.main:app --host 0.0.0.0 --port 8000` behind TLS and a reverse proxy.
- Use separate Atlas databases and provider credentials per environment. Configure network allowlists and backups, and test restoration.
- Set `APP_ENV=production`, exact allowed `FRONTEND_ORIGINS` as a JSON array and secrets through the hosting secret manager. Set the frontend public API URL at build time. Use HTTPS and a same-site deployment or same-origin reverse proxy for session cookies.
- Run ingestion workers separately with durable queues and persistent vector storage. Do not rely on an ephemeral container filesystem for Chroma. Evaluate a managed Chroma service or a dedicated persistent deployment before scaling.
- Use liveness for process monitoring and database readiness for traffic routing after configuring Atlas. Monitor latency, errors, provider quotas and job failures without logging private content.

Before public launch, review authentication and authorization, add upload controls, security headers, dependency scanning and operational alerts. Stage 2 provides session cookies, CSRF checks and database-backed authentication rate limits. A local live Atlas authentication check passed. Run automated tests, a staging integration check and security reviews in CI before production.
