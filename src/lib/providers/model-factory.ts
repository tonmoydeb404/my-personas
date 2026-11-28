import { createGroq } from '@ai-sdk/groq'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type { LanguageModel } from 'ai'
import { PROVIDERS } from './registry'
import type { ProviderId } from './provider'

/**
 * Builds an AI SDK chat model for a saved connection (specs 08, 12). Most providers speak the
 * OpenAI API and share one code path that differs only in base URL and auth header.
 *
 * Groq is the exception: it uses the official `@ai-sdk/groq` package so reasoning models
 * (qwen, gpt-oss) expose their reasoning as separate parts instead of leaking into the text
 * that the bubble protocol would turn into chat bubbles.
 *
 * Azure is called through its OpenAI-compatible `v1` route with the `api-key` header, and the
 * model id is the *deployment name*. This is unverified against a real Azure resource (spec 06).
 */
export function createChatModel(params: {
  provider: ProviderId
  baseUrl: string
  apiKey: string
  modelId: string
}): LanguageModel {
  const { provider, apiKey, modelId } = params
  const base = params.baseUrl.replace(/\/+$/, '')
  const definition = PROVIDERS[provider]

  if (provider === 'groq') return createGroq({ apiKey }).languageModel(modelId)

  const client = createOpenAICompatible({
    name: provider,
    baseURL: provider === 'azure' ? `${base}/openai/v1` : base,
    ...(definition.authHeader === 'api-key'
      ? { headers: { 'api-key': apiKey } }
      : { apiKey, ...(provider === 'openrouter' ? { headers: { 'X-Title': 'Personas' } } : {}) }),
  })
  return client.chatModel(modelId)
}
