/**
 * In-browser embeddings (spec 18): a lazily loaded transformers.js extractor, cosine similarity,
 * and nothing else. The library is huge and is therefore imported dynamically — it must never
 * enter the main bundle. Any failure yields `null` and retrieval falls back to keyword scoring.
 */
import type { FeatureExtractionPipeline } from '@huggingface/transformers'

/** Names the maker of a vector. Vectors from different ids are never compared (section 7). */
export const LOCAL_EMBEDDING_MODEL_ID = 'local:Xenova/all-MiniLM-L6-v2'

const LOCAL_MODEL = 'Xenova/all-MiniLM-L6-v2'

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null

/** True when the in-browser model has already been loaded (retrieval can use it without waiting). */
export function embedderLoaded(): boolean {
  return extractorPromise !== null
}

/** The feature-extraction pipeline, loaded once and retried after a failure on the next call. */
function getEmbedder(): Promise<FeatureExtractionPipeline> | null {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import('@huggingface/transformers')
      return pipeline('feature-extraction', LOCAL_MODEL, { dtype: 'q8' })
    })()
    extractorPromise.catch(() => {
      extractorPromise = null
    })
  }
  return extractorPromise
}

/** Embeds texts with the in-browser model, or returns `null` when the model can't load or run. */
export async function embedTexts(texts: ReadonlyArray<string>): Promise<Array<Array<number>> | null> {
  if (texts.length === 0) return []
  try {
    const extractor = await getEmbedder()
    if (!extractor) return null
    const output = await extractor(texts as unknown as string[], { pooling: 'mean', normalize: true })
    return output.tolist() as Array<Array<number>>
  } catch {
    return null
  }
}

/** Cosine similarity of two equal-length vectors. Normalized inputs map it to [-1, 1]. */
export function cosineSimilarity(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
  if (a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB)
  return denominator === 0 ? 0 : dot / denominator
}
