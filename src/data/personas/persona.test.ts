import { describe, expect, it } from 'vitest'
import { parseReplyStyle, parseTemperature, parseVoiceSamples, VOICE_SAMPLE_CHARS, VOICE_SAMPLE_LIMIT } from './persona'

/**
 * The stored `personas.voiceSamples` column is hand-edited JSON or model output (spec 32),
 * so parsing is defensive in the style of `parseModelRef`.
 */
describe('parseVoiceSamples', () => {
  it('reads a valid sample list, trimming each side', () => {
    const raw = JSON.stringify([{ user: ' hey there ', reply: ' yo ' }])
    expect(parseVoiceSamples(raw)).toEqual([{ user: 'hey there', reply: 'yo' }])
  })

  it('returns an empty list for null, empty or non-array JSON', () => {
    expect(parseVoiceSamples(null)).toEqual([])
    expect(parseVoiceSamples('')).toEqual([])
    expect(parseVoiceSamples('not json')).toEqual([])
    expect(parseVoiceSamples('{"user":"x"}')).toEqual([])
    expect(parseVoiceSamples('"a string"')).toEqual([])
  })

  it('drops rows with a missing or empty side and non-object entries', () => {
    const raw = JSON.stringify([
      { user: '', reply: 'orphan' },
      { user: 'x' },
      null,
      'text',
      { user: 'fine', reply: 'row' },
    ])
    expect(parseVoiceSamples(raw)).toEqual([{ user: 'fine', reply: 'row' }])
  })

  it('clamps to the limit and the per-side character cap', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      user: `u${i}`,
      reply: 'x'.repeat(VOICE_SAMPLE_CHARS + 50),
    }))
    const parsed = parseVoiceSamples(JSON.stringify(many))
    expect(parsed).toHaveLength(VOICE_SAMPLE_LIMIT)
    expect(parsed[0].reply).toHaveLength(VOICE_SAMPLE_CHARS)
  })
})

describe('parseTemperature (spec 34)', () => {
  it('passes finite numbers through and clamps to the column range', () => {
    expect(parseTemperature(0.7)).toBe(0.7)
    expect(parseTemperature(0)).toBe(0)
    expect(parseTemperature(5)).toBe(2)
    expect(parseTemperature(-1)).toBe(0)
  })

  it('treats anything that is not a finite number as the provider default', () => {
    expect(parseTemperature(null)).toBeNull()
    expect(parseTemperature(undefined)).toBeNull()
    expect(parseTemperature('0.7')).toBeNull()
    expect(parseTemperature(Number.NaN)).toBeNull()
  })
})

describe('parseReplyStyle (specs 37, 38)', () => {
  it('passes known styles through', () => {
    expect(parseReplyStyle('texting')).toBe('texting')
    expect(parseReplyStyle('descriptive')).toBe('descriptive')
    expect(parseReplyStyle('roleplay')).toBe('roleplay')
  })

  it('falls back to the texting default for null, unknown or malformed values', () => {
    expect(parseReplyStyle(null)).toBe('texting')
    expect(parseReplyStyle(undefined)).toBe('texting')
    expect(parseReplyStyle('')).toBe('texting')
    expect(parseReplyStyle('auto')).toBe('texting')
    expect(parseReplyStyle('DESCRIPTIVE')).toBe('texting')
  })
})
