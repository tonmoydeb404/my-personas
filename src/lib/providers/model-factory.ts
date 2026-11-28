import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type { LanguageModel } from 'ai'
import { PROVIDERS } from './registry'
import type { ProviderId } from './provider'

/**
 * Builds an AI SDK chat model for a saved connection (spec 08). Every launch provider speaks
 * the OpenAI API, so they share one code path and differ only in base URL and auth header.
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

  const client = createOpenAICompatible({
    name: provider,
    baseURL: provider === 'azure' ? `${base}/openai/v1` : base,
    ...(definition.authHeader === 'api-key'
      ? { headers: { 'api-key': apiKey } }
      : { apiKey, ...(provider === 'openrouter' ? { headers: { 'X-Title': 'Personas' } } : {}) }),
  })
  return client.chatModel(modelId)
}
