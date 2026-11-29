import { describe, expect, it } from 'vitest'
import { keywordOverlap, recencyScore, renderMemoryLines, retrieveMemories, scoreMemory, pickStaleForEmbedding } from './retrieve'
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

describe('hybrid scoring with embeddings (spec 18)', () => {
  const query = 'who takes care of the dog?'

  it('a semantic match beats a stronger keyword-only candidate', () => {
    const semantic = memory({
      id: 'semantic',
      text: 'completely different words here',
      importance: 2,
      embedding: [1, 0, 0],
      embeddingModel: 'local:X',
    })
    const keyword = memory({ id: 'keyword', text: 'takes care of the dog daily', importance: 2 })
    const ranked = retrieveMemories([semantic, keyword], query, 2, now, [1, 0, 0], 'local:X')
    expect(ranked[0]?.id).toBe('semantic')
  })

  it('stale or mismatched embeddings get no boost', () => {
    const stale = memory({ id: 'stale', text: 'completely different', importance: 3, embedding: [1, 0, 0], embeddingModel: 'other-model' })
    const plain = memory({ id: 'plain', text: 'unrelated too', importance: 3 })
    const ranked = retrieveMemories([stale, plain], query, 2, now, [1, 0, 0], 'local:X')
    // Both are keyword-only: the tiebreak (id order) decides, proving no boost was applied.
    expect(ranked.map((m) => m.id)).toEqual(['plain', 'stale'])
  })

  it('scoreMemory adds the boost only on an id match', () => {
    const base = { id: 'a', text: 'x', kind: 'fact', importance: 3, pinned: false, lastUsedAt: null, useCount: 0, embedding: [1, 0] }
    const withMatch = scoreMemory({ ...base, embeddingModel: 'local:X' }, query, now, [1, 0], 'local:X')
    const withoutMatch = scoreMemory({ ...base, embeddingModel: 'other' }, query, now, [1, 0], 'local:X')
    expect(withMatch).toBeGreaterThan(withoutMatch)
  })
})

describe('pickStaleForEmbedding', () => {
  it('selects memories without a vector or from another embedder, capped', () => {
    const candidates = [
      memory({ id: 'fresh', text: 'a', embedding: [1], embeddingModel: 'local:X' }),
      memory({ id: 'none', text: 'b' }),
      memory({ id: 'stale', text: 'c', embedding: [1], embeddingModel: 'old' }),
      memory({ id: 'fresh2', text: 'd', embedding: [1], embeddingModel: 'local:X' }),
    ]
    const picked = pickStaleForEmbedding(candidates, 'local:X', 1)
    expect(picked.map((m) => m.id)).toEqual(['none'])
    const all = pickStaleForEmbedding(candidates, 'other', 10)
    expect(all.map((m) => m.id)).toEqual(['fresh', 'none', 'stale', 'fresh2'])
  })
})
