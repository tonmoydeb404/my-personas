import { describe, expect, it } from 'vitest'
import { parseProfileSettings, parseVaultRecord } from './profile'

describe('parseProfileSettings', () => {
  it('reads a JSON object and keeps unknown keys', () => {
    expect(parseProfileSettings('{"onboardedAt":"2026-01-01T00:00:00.000Z","theme":"dark"}')).toEqual({
      onboardedAt: '2026-01-01T00:00:00.000Z',
      theme: 'dark',
    })
  })

  it('treats empty, null, invalid and non-object values as empty settings', () => {
    for (const raw of [undefined, null, '', 'not json', '[1,2]', '"text"', '42']) {
      expect(parseProfileSettings(raw)).toEqual({})
    }
  })
})

describe('parseVaultRecord', () => {
  it('accepts a v1 record and rejects anything else', () => {
    const good = { v: 1, id: 'abc', methods: [] }
    expect(parseVaultRecord(JSON.stringify(good))).toEqual(good)
    expect(parseVaultRecord(JSON.stringify({ v: 2, id: 'abc', methods: [] }))).toBeNull()
    expect(parseVaultRecord(JSON.stringify({ v: 1, methods: [] }))).toBeNull()
    expect(parseVaultRecord('garbage')).toBeNull()
    expect(parseVaultRecord(null)).toBeNull()
  })
})
