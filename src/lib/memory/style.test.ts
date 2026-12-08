import { describe, expect, it } from 'vitest'
import { measureStyle, relationshipState, renderRelationshipLine, renderStyleLine } from './style'

const message = (text: string, hour = 20) => {
  const d = new Date('2026-11-29T00:00:00Z')
  d.setHours(hour)
  return { text, createdAt: d.toISOString() }
}

describe('measureStyle', () => {
  it('returns an empty sample for no messages', () => {
    const s = measureStyle([])
    expect(s.sample).toBe(0)
    expect(renderStyleLine(s)).toBe('')
  })

  it('measures length, emoji, casing, punctuation and top hour', () => {
    const s = measureStyle([
      message('ok', 22),
      message('haha nice 😄', 23),
      message('sounds good!!', 22),
      message('what time?', 21),
    ])
    expect(s.sample).toBe(4)
    expect(s.avgChars).toBeLessThan(15)
    expect(s.emojiRate).toBeCloseTo(0.25)
    expect(s.lowercaseRatio).toBe(1)
    expect(s.exclaimRate).toBe(0.25)
    expect(s.questionRate).toBe(0.25)
    expect(s.topHour).toBe(22)
  })

  it('does not count mixed-case messages as lowercase', () => {
    const s = measureStyle([message('Sounds Great'), message('ok')])
    expect(s.lowercaseRatio).toBe(0.5)
  })
})

describe('renderStyleLine', () => {
  it('composes the line from buckets', () => {
    const s = measureStyle([message('ok', 23), message('haha 😄 nice', 23), message('yeah!!', 23), message('what?', 23), message('same', 22)])
    const line = renderStyleLine(s)
    expect(line).toContain('writes very short messages')
    expect(line).toContain('usually lowercase')
    expect(line).toContain('usually texts late nights')
  })

  it('mentions frequent emoji and questions when they stand out', () => {
    const s = measureStyle([message('nice 😄😄', 12), message('really? 😎', 12), message('again?', 12), message('why?'), message('huh?')])
    const line = renderStyleLine(s)
    expect(line).toContain('often emoji')
    expect(line).toContain('asks a lot of questions')
  })

  it('defers to explicit requests instead of mirroring shortness into them (spec 37)', () => {
    const s = measureStyle([message('ok'), message('yeah')])
    expect(renderStyleLine(s)).toContain('unless they ask for something different this time')
  })
})

describe('relationshipState', () => {
  it('is "just met" below volume or span', () => {
    expect(relationshipState(3, 30)).toBe('just met')
    expect(relationshipState(50, 1)).toBe('just met')
  })

  it('is "close" only with both volume and span', () => {
    expect(relationshipState(100, 30)).toBe('close')
    expect(relationshipState(200, 25)).toBe('close')
    expect(relationshipState(120, 10)).toBe('comfortable')
  })

  it('is "comfortable" in between', () => {
    expect(relationshipState(20, 7)).toBe('comfortable')
    expect(relationshipState(60, 14)).toBe('comfortable')
  })
})

describe('renderRelationshipLine', () => {
  it('phrases all three states', () => {
    expect(renderRelationshipLine('just met')).toContain('barely know')
    expect(renderRelationshipLine('comfortable')).toContain('fairly well')
    expect(renderRelationshipLine('close')).toContain('old friend')
  })
})
