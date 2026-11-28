import { streamText } from 'ai'
import type { LanguageModel, ModelMessage } from 'ai'
import { createBubbleSplitter } from './bubbles'

/**
 * Streams a reply from the model and yields it one finished bubble at a time.
 * Text is never yielded half-written, so every bubble can be stored as a final message.
 * Throws the underlying error (see `describeChatError`) if the request fails.
 */
export async function* streamBubbles(params: {
  model: LanguageModel
  system: string
  messages: Array<ModelMessage>
  signal?: AbortSignal
}): AsyncGenerator<string> {
  let failure: unknown
  const result = streamText({
    model: params.model,
    system: params.system,
    messages: params.messages,
    abortSignal: params.signal,
    maxRetries: 0,
    // Without this the SDK logs and swallows stream errors; we rethrow them below.
    onError: ({ error }) => {
      failure = error
    },
  })

  const splitter = createBubbleSplitter()
  for await (const chunk of result.textStream) {
    for (const bubble of splitter.push(chunk)) yield bubble
  }
  if (failure) throw failure
  for (const bubble of splitter.flush()) yield bubble
}
