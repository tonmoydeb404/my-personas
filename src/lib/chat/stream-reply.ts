import { streamText } from 'ai'
import type { LanguageModel, ModelMessage } from 'ai'
import { createBubbleSplitter } from './bubbles'

/** Token usage as the provider reported it, or `null` when it reports none. */
export type ReplyUsage = { inputTokens: number | null; outputTokens: number | null }

/** One finished bubble. `usage` rides only on the final bubble (it is known when the stream ends). */
export type ReplyBubble = { text: string; usage: ReplyUsage | null }

const toUsage = (usage: { inputTokens?: number | undefined; outputTokens?: number | undefined }): ReplyUsage => ({
  inputTokens: usage.inputTokens ?? null,
  outputTokens: usage.outputTokens ?? null,
})

/**
 * Streams a reply from the model and yields it one finished bubble at a time.
 * Text is never yielded half-written, so every bubble can be stored as a final message.
 * Throws the underlying error (see `describeChatError`) if the request fails.
 *
 * The last bubble carries the response's token `usage` (spec 11). Edge case: when every
 * bubble already completed mid-stream, there is no bubble left to carry it, so usage is
 * unreported for that reply — acceptable for budget tuning.
 */
export async function* streamBubbles(params: {
  model: LanguageModel
  system: string
  messages: Array<ModelMessage>
  signal?: AbortSignal
  /** The persona's sampling temperature (spec 34); omitted = provider default. */
  temperature?: number
}): AsyncGenerator<ReplyBubble> {
  let failure: unknown
  const result = streamText({
    model: params.model,
    system: params.system,
    messages: params.messages,
    temperature: params.temperature,
    abortSignal: params.signal,
    maxRetries: 0,
    // Without this the SDK logs and swallows stream errors; we rethrow them below.
    onError: ({ error }) => {
      failure = error
    },
  })

  const splitter = createBubbleSplitter()
  for await (const chunk of result.textStream) {
    for (const bubble of splitter.push(chunk)) yield { text: bubble, usage: null }
  }
  if (failure) throw failure
  const usage = toUsage(await result.usage)
  const tail = splitter.flush()
  for (let i = 0; i < tail.length; i++) {
    yield { text: tail[i], usage: i === tail.length - 1 ? usage : null }
  }
}
