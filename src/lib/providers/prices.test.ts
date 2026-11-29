import { describe, expect, it } from 'vitest'
import { estimateCost, formatCost, priceFor, shouldAnswerLate } from './prices'

const NOW = new Date('2026-11-29T12:00:00Z')

describe('priceFor', () => {
  it('matches known models case-insensitively by substring', () => {
    expect(priceFor('qwen/qwen3.8-27b')).toEqual({ input: 0.29, output: 0.59 })
    expect(priceFor('GROK-4-fast')).toEqual({ input: 3, output: 15 })
    expect(priceFor('openai/gpt-oss-120b')).toEqual({ input: 0.15, output: 0.75 })
  })

  it('returns null for unknown models instead of guessing', () => {
    expect(priceFor('mystery-model-9000')).toBeNull()
  })
})

describe('estimateCost', () => {
  it('computes dollars from token counts', () => {
    const cost = estimateCost({ inputTokens: 1_000_000, outputTokens: 1_000_000 }, 'qwen/qwen3.8-27b')
    expect(cost?.input).toBeCloseTo(0.29)
    expect(cost?.output).toBeCloseTo(0.59)
    expect(cost?.total).toBeCloseTo(0.88)
    expect(cost?.known).toBe(true)
  })

  it('is null when usage is missing, partial, or the model is unpriced', () => {
    expect(estimateCost(null, 'qwen/qwen3.8-27b')).toBeNull()
    expect(estimateCost({ inputTokens: 10, outputTokens: null }, 'qwen/qwen3.8-27b')).toBeNull()
    expect(estimateCost({ inputTokens: 10, outputTokens: 10 }, 'mystery-model')).toBeNull()
  })
})

describe('formatCost', () => {
  it('never rounds small replies to zero', () => {
    expect(formatCost({ input: 0.00002, output: 0.00003, total: 0.00005, known: true })).toContain('µ$')
    expect(formatCost({ input: 0.001, output: 0.001, total: 0.002, known: true })).toBe('≈$0.0020')
    expect(formatCost({ input: 1, output: 2, total: 3, known: true })).toBe('≈$3.00')
  })
})

describe('shouldAnswerLate', () => {
  it('fires only for an unanswered user message older than five minutes', () => {
    const old = new Date(NOW.getTime() - 10 * 60_000).toISOString()
    const fresh = new Date(NOW.getTime() - 1 * 60_000).toISOString()
    expect(shouldAnswerLate({ role: 'user', createdAt: old }, NOW)).toBe(true)
    expect(shouldAnswerLate({ role: 'user', createdAt: fresh }, NOW)).toBe(false)
    expect(shouldAnswerLate({ role: 'assistant', createdAt: old }, NOW)).toBe(false)
    expect(shouldAnswerLate(undefined, NOW)).toBe(false)
  })
})
