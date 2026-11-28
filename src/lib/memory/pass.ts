import { generateText } from 'ai'
import type { LanguageModel } from 'ai'
import { buildExtractionMessages, parseMemoryOps } from './extract'
import type { MemoryOp } from './extract'

/**
 * One extraction request (spec 14): asks the memory model for ops and parses them defensively.
 * Runs with no retries — the pass retries itself on the next trigger, with back-off.
 */
export async function extractMemories(params: {
  model: LanguageModel
  existing: ReadonlyArray<{ id: string; text: string; kind: string; scope: string }>
  messages: ReadonlyArray<{ id: string; role: 'user' | 'assistant'; text: string }>
  signal?: AbortSignal
}): Promise<Array<MemoryOp>> {
  const { system, prompt } = buildExtractionMessages({ existing: params.existing, messages: params.messages })
  const { text } = await generateText({
    model: params.model,
    system,
    prompt,
    abortSignal: params.signal,
    maxRetries: 0,
  })
  return parseMemoryOps(text, params.messages.map((m) => m.id))
}
