/**
 * Static per-model pricing (spec 19, architecture section 15). No provider exposes a uniform
 * pricing API, so this map is honest, hand-kept and expected to drift — models without an
 * entry show tokens only, never a made-up cost. Rates are USD per 1M tokens (in/out).
 * Prices checked 2026-11-29; tune freely.
 */
export type ModelPrice = { input: number; output: number }

const PER_1M: Array<{ match: string; price: ModelPrice }> = [
  // Groq (console.groq.com/docs/models)
  { match: 'qwen/qwen3', price: { input: 0.29, output: 0.59 } },
  { match: 'openai/gpt-oss-20b', price: { input: 0.1, output: 0.5 } },
  { match: 'openai/gpt-oss-120b', price: { input: 0.15, output: 0.75 } },
  { match: 'llama-3.1-8b', price: { input: 0.05, output: 0.08 } },
  { match: 'llama-3.3-70b', price: { input: 0.59, output: 0.79 } },
  // xAI (docs.x.ai)
  { match: 'grok-4', price: { input: 3, output: 15 } },
  { match: 'grok-3', price: { input: 3, output: 15 } },
  // OpenAI (openai.com/api/pricing)
  { match: 'gpt-4o-mini', price: { input: 0.15, output: 0.6 } },
  { match: 'gpt-4o', price: { input: 2.5, output: 10 } },
  // Anthropic (anthropic.com/pricing)
  { match: 'claude-haiku', price: { input: 0.8, output: 4 } },
  { match: 'claude-sonnet', price: { input: 3, output: 15 } },
]

/** The price for a model id, or `null` when we don't know it (never guess). */
export function priceFor(modelId: string): ModelPrice | null {
  const id = modelId.toLowerCase()
  const entry = PER_1M.find((e) => id.includes(e.match))
  return entry ? entry.price : null
}

export type UsageLike = { inputTokens: number | null; outputTokens: number | null }

export type CostEstimate = { input: number; output: number; total: number; known: boolean }

/**
 * Estimates the dollar cost of one response (spec 19). `known` is false when the model has no
 * price entry or usage is missing on either side — callers then show tokens only.
 */
export function estimateCost(usage: UsageLike | null | undefined, modelId: string): CostEstimate | null {
  if (!usage || usage.inputTokens == null || usage.outputTokens == null) return null
  const price = priceFor(modelId)
  if (!price) return null
  const input = (usage.inputTokens / 1_000_000) * price.input
  const output = (usage.outputTokens / 1_000_000) * price.output
  return { input, output, total: input + output, known: true }
}

/** Formats a cost for display: sub-cent costs show micro-dollars so they never round to $0.00. */
export function formatCost(cost: CostEstimate): string {
  if (cost.total >= 0.01) return `≈$${cost.total.toFixed(2)}`
  if (cost.total >= 0.0001) return `≈$${cost.total.toFixed(4)}`
  return `≈$${(cost.total * 1_000_000).toFixed(0)}µ$`
}

/**
 * Whether the persona should answer late (spec 19, lazy proactivity): the last stored message
 * is the user's — they asked something and the reply never landed — and it has been sitting
 * for a while. Nothing is invented; this only completes an interrupted answer.
 */
export function shouldAnswerLate(
  lastMessage: { role: 'user' | 'assistant'; createdAt: string } | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastMessage || lastMessage.role !== 'user') return false
  return now.getTime() - new Date(lastMessage.createdAt).getTime() > 5 * 60_000
}
