/**
 * Known context windows, in tokens (spec 11). Keyed `provider:modelId`; a bare `modelId`
 * entry matches every provider. Unknown models get the conservative default below. Today the
 * 6000-token input cap dominates every window above ~8k, so this map only protects small or
 * local models — extend it (or fetch from the provider) when the cap grows.
 */
export const DEFAULT_CONTEXT_WINDOW = 8192

const KNOWN: Record<string, number | undefined> = {
  'xai:grok-4': 256_000,
  'groq:llama-3.3-70b-versatile': 131_072,
  'groq:llama-3.1-8b-instant': 131_072,
  'groq:openai/gpt-oss-120b': 131_072,
  'llama-3.1-8b-instant': 131_072,
}

/** The context window to budget against for a model on a connection (spec 11). */
export function contextWindowFor(provider: string, modelId: string): number {
  return KNOWN[`${provider}:${modelId}`] ?? KNOWN[modelId] ?? DEFAULT_CONTEXT_WINDOW
}
