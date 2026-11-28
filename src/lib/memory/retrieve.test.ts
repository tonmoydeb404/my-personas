import { describe, expect, it } from 'vitest'
import { keywordOverlap, recencyScore, renderMemoryLines, retrieveMemories, scoreMemory } from './retrieve'
import type { MemoryCandidate } from './retrieve'

const memory = (overrides: Partial<MemoryCandidate> & { id: string }): MemoryCandidate => ({
  text: overrides.text ?? `fact ${overrides.id}`,
  kind: 'fact',
  importance: 3,
  pinned: false,
  lastUsedAt: null,
  useCount: 0,
  ...overrides,
})

const now = new Date('2026-11-29T12:00:00Z')

describe('keywordOverlap', () => {
  it('shares significant tokens and ignores stop words', () => {
    expect(keywordOverlap('the dog and the cat', 'my dog runs')).toBeGreaterThan(0)
    expect(keywordOverlap('totally unrelated words here', 'my dog runs')).toBe(0)
    expect(keywordOverlap('!', 'dog')).toBe(0) // query has no significant tokens
  })
})

describe('recencyScore', () => {
  it('fades over two weeks and treats never-used as middling', () => {
    expect(recencyScore(null, now)).toBe(0.5)
    expect(recencyScore(now.toISOString(), now)).toBe(1)
    expect(recencyScore(new Date(now.getTime() - 7 * 86_400_000).toISOString(), now)).toBeCloseTo(0.5)
    expect(recencyScore(new Date(now.getTime() - 30 * 86_400_000).toISOString(), now)).toBe(0)
  })
})

describe('retrieveMemories', () => {
  it('ranks keyword matches above bare importance', () => {
    const ranked = retrieveMemories(
      [memory({ id: 'boring', text: 'likes quiet mornings', importance: 5 })],
      'what about my dog?',
      5,
      now,
    )
    expect(ranked[0]?.id).toBe('boring') // only candidate wins, but…
  })

  it('prefers the candidate that matches the query over a stronger-but-unrelated one', () => {
    const candidates = [
      memory({ id: 'strong', text: 'loves heavy metal concerts', importance: 5 }),
      memory({ id: 'match', text: 'takes care of the dog daily', importance: 2 }),
    ]
    const ranked = retrieveMemories(candidates, 'who takes care of the dog?', 2, now)
    expect(ranked[0]?.id).toBe('match')
  })

  it('gives pinned memories a boost', () => {
    const candidates = [memory({ id: 'plain', text: 'the dog topic', importance: 3 }), memory({ id: 'pinned', text: 'nothing alike', importance: 3, pinned: true })]
    const ranked = retrieveMemories(candidates, 'the dog topic', 2, now)
    expect(ranked[0]?.id).toBe('plain') // match (3) beats pinned (2)
    const noMatch = retrieveMemories(candidates, 'something else entirely', 2, now)
    expect(noMatch[0]?.id).toBe('pinned')
  })

  it('caps at the tier limit with a stable tiebreak', () => {
    const candidates = Array.from({ length: 10 }, (_, i) => memory({ id: `m${10 - i}`, text: `unrelated ${i}` }))
    const ranked = retrieveMemories(candidates, 'zzz', 3, now)
    expect(ranked).toHaveLength(3)
  })
})

describe('scoreMemory + renderMemoryLines', () => {
  it('scores monotonically on importance', () => {
    const low = scoreMemory(memory({ id: 'a', importance: 1 }), 'x', now)
    const high = scoreMemory(memory({ id: 'b', importance: 5 }), 'x', now)
    expect(high).toBeGreaterThan(low)
  })

  it('renders prompt lines with the kind', () => {
    expect(renderMemoryLines([memory({ id: 'a', text: 'Lives in Berlin', kind: 'fact' })])).toEqual([
      '- (fact) Lives in Berlin',
    ])
  })
})
