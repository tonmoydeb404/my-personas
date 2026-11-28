import { describe, expect, it } from 'vitest'
import { contextWindowFor, DEFAULT_CONTEXT_WINDOW } from './context-windows'

describe('contextWindowFor', () => {
  it('matches a provider-specific entry first', () => {
    expect(contextWindowFor('groq', 'llama-3.1-8b-instant')).toBe(131_072)
    expect(contextWindowFor('xai', 'grok-4')).toBe(256_000)
  })

  it('falls back to a bare model id, then to the conservative default', () => {
    expect(contextWindowFor('openai-compatible', 'llama-3.1-8b-instant')).toBe(131_072)
    expect(contextWindowFor('openrouter', 'totally-unknown-model')).toBe(DEFAULT_CONTEXT_WINDOW)
  })
})
