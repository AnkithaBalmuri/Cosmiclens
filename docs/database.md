# Database design

MongoDB Atlas is the system of record. The API owns the pooled client and creates indexes on startup or on the next successful connection. All timestamps are UTC. Private queries use the authenticated user ID. Registration and profile updates use MongoDB transactions.

## Implemented collections

| Collection | Fields | Indexes |
| --- | --- | --- |
| users | `_id`, normalized `email`, `password_hash`, `created_at`, `updated_at` | Unique email |
| user_profiles | `_id`, `user_id`, `display_name`, nullable `bio`, timestamps | Unique user_id |
| user_preferences | `_id`, `user_id`, `theme`, `distance_unit`, timestamps | Unique user_id |
| sessions | `_id` containing a token digest, `user_id`, `created_at`, `expires_at` | user_id, TTL on expires_at |
| auth_limits | `_id` containing scope, window and identifier digest, `count`, `expires_at` | TTL on expires_at |

The user ID is an ObjectId. API responses serialize it as a string. Password hashes and session token digests are never returned. Sessions are rejected after expiry even before MongoDB's asynchronous TTL cleanup runs. The rate limiter uses atomic shared counters.

## Planned collections

These schemas and indexes are proposals. No routes or collections for these features are created in Stage 2.

| Collection | Proposed fields | Proposed indexes |
| --- | --- | --- |
| sky_memories | `_id`, `owner_id`, title, observed_at, notes, media_ids, location_precision, timestamps | owner_id + observed_at descending |
| space_discoveries | `_id`, source_id, title, description, source_url, discovered_at, fetched_at, timestamps | Unique source_id, discovered_at descending |
| saved_items | `_id`, `owner_id`, item_type, item_id, timestamps | Unique owner_id + item_type + item_id, owner_id + created_at descending |
| ai_conversations | `_id`, `owner_id`, title, timestamps | owner_id + updated_at descending |
| ai_messages | `_id`, `owner_id`, conversation_id, role, text, citations, timestamps | owner_id + conversation_id + created_at |
| learning_progress | `_id`, `owner_id`, lesson_id, state, timestamps | Unique owner_id + lesson_id |
| research_documents | `_id`, `owner_id`, title, file_ref, checksum, processing_status, embedding_version, timestamps | Unique owner_id + checksum, owner_id + created_at descending |
| content_items | `_id`, slug, type, title, body, category, author, source_url, references, license, attribution, verification date, publication status, timestamps | Unique slug, status + category |
| media_assets | `_id`, owner_id or public scope, provider_id, source_url, creator, license, attribution, rights_status, checksum, timestamps | Provider ID, owner_id + created_at |
| astronomical_events | `_id`, source_id, title, start_at, time_precision, location_scope, source_url, fetched_at, timestamps | Unique source_id, start_at |

Future routes must validate field lengths and enums, enforce ownership in every query and validate referenced records. For growing lists, use bounded page sizes and cursor pagination with a stable timestamp and ID tie-breaker. Create indexes through reviewed migrations before enabling each feature.

Other planned collections include objects, articles, missions, events, papers and ingestion_jobs. Store provenance with scientific records and keep private file storage references access-controlled. Delete derived vectors and files when their source records are deleted. Back up and test restoration of persistent data.
