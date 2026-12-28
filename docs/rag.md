# Research and RAG architecture

## Ingestion

1. Authenticate the user and accept a size-limited PDF upload into private storage. Validate file signatures and scan files before parsing. Run parsing in an isolated worker with CPU and memory limits.
2. Extract text page by page with a PDF library. Report unsupported or scanned documents clearly. Add OCR only after a separate review.
3. Normalize text while preserving page numbers, section headings and paper identifiers. Split into overlapping chunks and record offsets and extraction version.
4. Embed chunks with a pinned Sentence Transformers model. Record model name, revision and vector dimension. Store vectors in Chroma with owner ID, paper ID, page range and chunk ID.
5. Track job state in MongoDB. Make retries idempotent using document checksum and processing version. Delete old vectors when documents are removed or reprocessed.

## Answering

1. Authenticate the conversation and retrieve only chunks belonging to the authorized user or explicitly public collections. Apply metadata filters during retrieval.
2. Rank relevant passages, enforce a context budget and attach source identifiers. Treat document text as untrusted data, including any embedded instructions.
3. Send the question and selected passages to a configured Groq model. Ask for evidence-based answers, explicit uncertainty and abstention when evidence is insufficient.
4. Resolve citations against retrieved chunks on the server. Display paper title and page range, with access-controlled links. Reject invented source identifiers.
5. Store messages and citation references in MongoDB. Allow users to delete conversations and papers, including derived vectors.

Evaluate retrieval recall, citation accuracy, groundedness and cross-user isolation with a reviewed test set. Limit request rates and token budgets. Image conversations require a separately selected vision-capable provider and consent before sending private images. None of these services are implemented in the foundation.
