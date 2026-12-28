# API integrations

All external calls originate on the backend. Use explicit timeouts, bounded retries for safe requests, caching where permitted and sanitized error responses. Record source identifiers and fetch times. Handle quotas and outages gracefully.

| Provider | Planned use | Configuration and constraints |
| --- | --- | --- |
| NASA | APOD, planetary and mission information where supported | `NASA_API_KEY`; verify endpoint terms, rate limits and per-item credits |
| NASA Images | Search public image and video records | Preserve original record URL, credit and rights metadata; review third-party material |
| ESA | Curated mission and media records | Select a documented feed or approved source per collection; verify reuse terms individually |
| Cloudinary | Authorized user media storage and delivery | `CLOUDINARY_URL` server-side; issue signed uploads only after authorization and validation |
| MongoDB Atlas | Persistent application records | `MONGODB_URI`, `MONGODB_DATABASE`; TLS, restricted network access and least-privilege user |
| Groq | Grounded answer generation | `GROQ_API_KEY`, `GROQ_MODEL`; select a supported model and check its data handling terms |
| Chroma | Derived vector search | `CHROMA_PATH` for local development; isolate production storage and enforce owner filters |

Future routes should validate pagination, identifiers and search length. Never accept arbitrary upstream URLs without SSRF protections. Do not expose provider keys in browser code. The API connects to MongoDB at startup when configured, reuses the client and retries initialization on subsequent requests after failure.

## Reference documentation

- [NASA API catalog](https://api.nasa.gov/)
- [NASA image and video library API](https://images.nasa.gov/docs/images.nasa.gov_api_docs.pdf)
- [ESA multimedia](https://www.esa.int/ESA_Multimedia)
- [Cloudinary upload documentation](https://cloudinary.com/documentation/upload_images)
- [MongoDB PyMongo documentation](https://www.mongodb.com/docs/languages/python/pymongo-driver/current/)
- [Groq API reference](https://console.groq.com/docs/api-reference)
- [Chroma documentation](https://docs.trychroma.com/)
