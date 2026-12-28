# Identity and API

## Session flow

Registration creates a user, profile and preferences in a MongoDB transaction, then issues an opaque random session token. Login verifies an Argon2id password hash and issues a fresh session. Only a SHA-256 digest of the session token is stored. The browser receives the token in an HttpOnly, SameSite=Lax cookie. With `APP_ENV=production`, the cookie also has Secure and the `__Host-` prefix. Sessions expire after `SESSION_HOURS` hours and logout revokes the server-side record.

The registration, login, and current-session responses contain a session-bound CSRF token. Send it as `X-CSRF-Token` on logout and profile updates. Every mutation also requires an `Origin` matching an entry in `FRONTEND_ORIGINS`. Browser requests use credentials mode `include`. The frontend holds the CSRF token in memory and obtains it again through `/api/auth/me` after refresh.

Passwords must contain 12–128 characters at registration. Login returns the same error for an unknown email and an incorrect password. Shared MongoDB counters limit registration to 10 attempts per IP per 15-minute window, login to 20 per IP and 5 per email per window. A successful login clears the email counter. Rate limits depend on the client IP seen by the API. Configure trusted proxy headers carefully in production and add edge-level abuse controls.

## Endpoints

| Method and path | Request | Response |
| --- | --- | --- |
| `POST /api/auth/register` | `email`, `password`, `display_name` | 201 with user, CSRF token and session cookie |
| `POST /api/auth/login` | `email`, `password` | 200 with user, CSRF token and session cookie |
| `POST /api/auth/logout` | Session cookie and CSRF header | 204, session revoked and cookie cleared |
| `GET /api/auth/me` | Session cookie | 200 with user and CSRF token |
| `GET /api/users/me` | Session cookie | 200 with user profile and preferences |
| `PATCH /api/users/me` | Session cookie, CSRF header, partial `display_name`, `bio`, `preferences` | 200 with updated user |
| `GET /api/health` | None | 200 with process status and database `connected`, `unconfigured`, or `unavailable` |
| `GET /api/v1/ready` | None | 200 when database is ready, otherwise 503 |
| `GET /api/v1/health` | None | Stage 1 process liveness endpoint |

Preferences accept `theme` of `system`, `light`, or `dark` and `distance_unit` of `km` or `mi`. Theme preference is stored for future application-wide theming. Bio may be null. User identity is derived from the session and cannot be supplied in the patch body.

Typical errors include 401 for a missing or invalid session, 403 for invalid origin or CSRF, 409 for duplicate email, 422 for invalid fields, 429 for rate limiting, and 503 for unavailable persistence. Validation responses omit submitted values. The interactive OpenAPI page is available at `/docs` in development. Browser calls from Swagger's origin require that origin to be explicitly allowed in development, or use the frontend for the session flow.

The account form displays field-specific validation messages. Registration requires a valid email, a nonblank display name and a password of 12–128 characters. If Atlas responds to ping but the account service returns 503, verify that the database user has `readWrite` on `MONGODB_DATABASE`, including permission to create indexes. A read-only role cannot register users or create sessions. Restart the API after changing its environment configuration.

## Deployment notes

Use HTTPS and `APP_ENV=production` in production. The cookie uses SameSite=Lax, so serve the frontend and API on the same site. A same-origin reverse proxy is recommended. Set `FRONTEND_ORIGINS` to exact frontend origins as a JSON array. If proxying `/api`, set `NEXT_PUBLIC_API_BASE_URL` to an empty value at frontend build time and forward those paths to FastAPI. Never put secrets in `NEXT_PUBLIC_` variables.

Atlas transactions require a replica set or sharded deployment. The API initializes indexes with the database user's permissions. Back up the database and monitor connection failures. Email verification, password reset, MFA, session management across devices and account deletion remain future work.

## References

- [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP CSRF prevention guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MongoDB connection pooling](https://www.mongodb.com/docs/languages/python/pymongo-driver/current/connect/mongoclient/)
