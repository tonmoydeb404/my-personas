import { describe, expect, it } from 'vitest'
import { cosineSimilarity, embedTexts } from './embed'

describe('cosineSimilarity', () => {
  it('scores identical, orthogonal and opposite vectors', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1)
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0)
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1)
  })

  it('handles the degenerate cases', () => {
    expect(cosineSimilarity([], [])).toBe(0)
    expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0)
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0)
  })

  it('scales with the angle, not magnitude', () => {
    expect(cosineSimilarity([1, 1], [5, 5])).toBeCloseTo(1)
    expect(cosineSimilarity([2, 0], [1, 1])).toBeCloseTo(Math.SQRT1_2)
  })
})

describe('embedTexts', () => {
  it('returns null instead of throwing when the model cannot load in a bare test env', async () => {
    // No dynamic-import target here; the contract is "never throw".
    const result = await embedTexts(['hello'])
    expect(result === null || Array.isArray(result)).toBe(true)
  })
})
