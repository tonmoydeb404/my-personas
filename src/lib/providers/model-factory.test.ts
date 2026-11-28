import { describe, expect, it } from 'vitest'
import { createChatModel } from './model-factory'
import { isProviderId, PROVIDERS } from './registry'

describe('createChatModel', () => {
  it('builds a Groq model through the official package (spec 12)', () => {
    const model = createChatModel({
      provider: 'groq',
      baseUrl: PROVIDERS.groq.baseUrl!,
      apiKey: 'k',
      modelId: 'llama-3.3-70b-versatile',
    })
    expect(model).toMatchObject({ provider: 'groq.chat', modelId: 'llama-3.3-70b-versatile' })
  })

  it('still builds OpenAI-compatible models for the other providers', () => {
    const model = createChatModel({
      provider: 'openrouter',
      baseUrl: PROVIDERS.openrouter.baseUrl!,
      apiKey: 'k',
      modelId: 'x/grok',
    })
    expect(model).toMatchObject({ provider: expect.stringContaining('openrouter'), modelId: 'x/grok' })
  })
})

describe('groq in the registry', () => {
  it('is a known provider with a fixed endpoint', () => {
    expect(isProviderId('groq')).toBe(true)
    expect(PROVIDERS.groq).toMatchObject({
      baseUrl: 'https://api.groq.com/openai/v1',
      authHeader: 'authorization',
      canCheckKey: true,
    })
  })
})
