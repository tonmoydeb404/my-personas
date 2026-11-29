# 18 · Embeddings

> Status: in-progress · Depends on: 00 (section 7 embeddings, 11), 14 · Last updated: 2026-11-29

## Goal
Keyword search finds memories that share words; embeddings find memories that share *meaning* ("who takes care of the dog?" should surface "has a beagle named Rex" without the word "care"). This adds semantic retrieval with an in-browser default embedder, an optional provider model per persona, and embeddings that converge lazily instead of via a big migration.

## Scope
**In:**
- `@huggingface/transformers` (v4) with `Xenova/all-MiniLM-L6-v2` (384 dims, q8) as the in-browser default, dynamically imported so it never enters the main bundle; WASM/WebGPU via the library defaults.
- Cosine similarity and **hybrid retrieval scoring**: keyword + importance + recency + pinned (spec 14) plus a similarity boost when the memory's embedding exists *and* was made by the active embedder.
- Storing `memories.embedding` / `memories.embeddingModel` (columns exist); embeddings created lazily — a few stale memories per pass and per chat open until converged.
- The `personas.embeddingModel` slot (column exists): "In-browser (default)" or any connection's embedding model via the OpenAI-compatible path (`embedMany`); **re-embed on change** = the lazy loop simply targets the new embedder id, and mismatches are ignored by scoring until re-embedded.
- Persona form: third picker ("Memory search") defaulting to in-browser.
- Recall fallback unchanged: without an embedder (loading, failed, or no match) scoring is keyword-only.

**Out (deliberately):** IndexedDB vector store (retrieval already runs over the Query-cached memories; a few hundred brute-force cosines is sub-millisecond), multilingual embedder choice (architecture's open question — measure before switching), provider-embeddings live check (OpenRouter/xAI/Groq have no embedding endpoints; needs an Azure or OpenAI-compatible connection), a Web Worker for inference, re-embed progress UI.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| `Xenova/all-MiniLM-L6-v2`, q8, mean pooling, normalized output | The standard transformers.js embedder: ~23 MB download, fast on WASM, 384 dims. English-centric — acceptable until the multilingual option is measured (section 17 open question) | multilingual-e5-small (4–5× the download); bge (similar, less proven in transformers.js) |
| Lazy dynamic `import()` inside a retryable singleton | The library is huge; it must not enter the main bundle, and a failed load must be retryable on the next open | Static import; prefetching the model on app start (23 MB for every user, embeddings or not) |
| Similarity boost `((cosine + 1) / 2) × 4` added on top of the spec 14 score | Embeddings dominate weak keyword matches but importance (3) + pinned (2) + recency (2) can still win — a hybrid, not a takeover | Pure cosine ranking (loses importance/pin intent); replacing the keyword term |
| Stale = no embedding or `embeddingModel !== activeEmbedderId`; converge lazily: ≤ 8 per memory pass, ≤ 6 per chat open | No migration job, no worker queue; a handful of ~50 ms inferences per open amortizes over a few visits. Provider embeddings are capped the same way to bound cost | A one-shot re-embed of every memory on model change (a burst of model calls/writes); re-embedding on every reply |
| Vectors from a different embedder id are **ignored by scoring, not deleted** | Switching models must never lose data; re-convergence replaces them in place | Deleting mismatched embeddings |
| Provider embedding model = the persona slot's `{connectionId, modelId}` through `embedMany` | Azure/OpenAI-compatible endpoints are the only places with embedding APIs among our providers; OpenRouter/xAI/Groq have none | A separate embedding connection concept (spec 07 already made connections multi-use) |
| Embeddings stored as JSON in the existing `memories.embedding` longtext; `embeddingModel` names the maker | Architecture section 5 exactly; no schema change | A vector column type (Appwrite has none); IndexedDB-only vectors (rows must sync) |

## Design
- **`lib/memory/embed.ts`**: `LOCAL_EMBEDDING_MODEL_ID = 'local:Xenova/all-MiniLM-L6-v2'`; `getEmbedder()` (retryable singleton), `embedTexts(texts)` → vectors or `null` on any failure; `cosineSimilarity(a, b)`.
- **Retrieval**: `MemoryCandidate` gains `embedding?` / `embeddingModel?`; `retrieveMemories(..., queryEmbedding?, embedderId?)` adds the similarity boost only when both sides exist and the ids match. `pickStaleForEmbedding(memories, embedderId, cap)` (pure) selects the convergence batch.
- **Conversation**: an `embedFor(texts)` helper resolves the persona slot — provider (`embedMany` via the connection, id `conn:{connectionId}:{modelId}`) or local — and returns vectors or `null`; after each memory pass and once per chat open it embeds the stale batch (fire-and-forget) and writes `embedding`/`embeddingModel` per row.
- **Persona form**: third `ModelPicker` instance, none-label "In-browser (default)".

## How it was built
To be filled when done.

## Acceptance
- Unit tests: cosine (identical/orthogonal/opposite), hybrid ranking (semantic match beats a keyword-only candidate; stale embeddings get no boost; cap works), `pickStaleForEmbedding` selection.
- Live check: opening a chat downloads the model once (HF CDN request visible), memories gain embeddings, and retrieval keeps working while it loads (keyword fallback).
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.

## Open questions / follow-ups
- Measure a multilingual embedder (download size, phone speed) — section 17's open question — and make the local model id a settings choice.
- Move inference to a Web Worker; persist Query caches to IndexedDB so search works fully offline.
- Provider-embedding live check once an Azure or OpenAI-compatible connection exists (Azure unverified since spec 06).
