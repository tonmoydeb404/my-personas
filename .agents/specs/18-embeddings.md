# 18 · Embeddings

> Status: done · Depends on: 00 (section 7 embeddings, 11), 14 · Last updated: 2026-11-29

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
- **`src/lib/memory/embed.ts`**: `LOCAL_EMBEDDING_MODEL_ID`, a retryable singleton around a dynamic `import('@huggingface/transformers')` (`pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' })`, mean pooling, normalized), `embedTexts` (never throws — `null` on any failure), `cosineSimilarity`, and `embedderLoaded()` so retrieval never waits on a download.
- **`retrieve.ts`**: candidates carry `embedding`/`embeddingModel`; `scoreMemory` adds `((cosine + 1) / 2) × 4` only when both sides exist and the maker ids match; `pickStaleForEmbedding` selects the convergence batch.
- **Data**: `Memory.embedding`/`embeddingModel` parsed from the existing columns; `saveMemoryEmbedding` writes them. `@huggingface/transformers` 4.3.2 added (its onnxruntime-node/protobufjs build scripts disabled in `pnpm-workspace.yaml` — browser-only usage); Vite splits the library into a lazy 543 kB chunk outside the main bundle.
- **Conversation**: `embedFor` resolves the persona slot — provider (`embedMany` over an OpenAI-compatible connection, id `conn:{connectionId}:{modelId}`) or in-browser; `convergeEmbeddings` embeds up to 8 stale memories per memory pass and 6 per chat open (fire-and-forget); retrieval embeds the query only when the local model is already loaded, otherwise warms it for the next turn.
- **Persona form**: third `ModelPicker` ("Memory search"), none-label "In-browser (default)".
- Tests: 11 new (cosine identities, hybrid ranking with boost/mismatch/no-embedding cases, stale selection); 89 total.

## Acceptance
Verified 2026-11-29 (live, owner's Chrome):
- **Unit tests (89 total, 11 new)**; `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass; the transformers chunk stays out of the main bundle.
- **Model download**: first chat open fetched `Xenova/all-MiniLM-L6-v2` (config, tokenizer, quantized ONNX) from the HF CDN; later loads came from cache (no repeat downloads).
- **Vectors stored**: both live memories carry 384-dim vectors with `embeddingModel = local:Xenova/all-MiniLM-L6-v2`, read straight from Appwrite.
- **Retrieval**: asked "any tips for keeping a pet happy in my new city?" — no keyword overlap with either memory — and both were retrieved; Kaisen answered "Familiar scents. Bring a blanket or toy that smells like home." with the style layer still active.
- **Not verified:** provider embedding models (OpenRouter/xAI/Groq have no embedding endpoints; needs an Azure or OpenAI-compatible connection — Azure is unverified since spec 06), WebGPU vs WASM timing, and phone performance.

## Open questions / follow-ups
- Measure a multilingual embedder (download size, phone speed) — section 17's open question — and make the local model id a settings choice.
- Move inference to a Web Worker; persist Query caches to IndexedDB so search works fully offline.
- Provider-embedding live check once an Azure or OpenAI-compatible connection exists (Azure unverified since spec 06).
