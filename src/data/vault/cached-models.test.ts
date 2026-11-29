import { describe, expect, it } from 'vitest'
import {
  connectionModelsStorageKey,
  MODELS_CACHE_TTL_MS,
  readCachedModels,
  writeCachedModels,
} from './cached-models'

/** Minimal in-memory Storage stub, since the tests run in a node environment. */
function fakeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    raw: map,
  }
}

const connection = { provider: 'openai', baseUrl: 'https://api.openai.com/v1' }

describe('connectionModelsStorageKey', () => {
  it('namespaces by connection id', () => {
    expect(connectionModelsStorageKey('conn_1')).toBe(
      'connection-models:conn_1',
    )
  })
})

describe('readCachedModels / writeCachedModels', () => {
  it('round-trips a fetched list', () => {
    const storage = fakeStorage()
    writeCachedModels(storage, 'conn_1', connection, ['gpt-4o', 'gpt-4o-mini'])
    expect(readCachedModels(storage, 'conn_1', connection)).toEqual([
      'gpt-4o',
      'gpt-4o-mini',
    ])
  })

  it('returns null without storage', () => {
    expect(readCachedModels(null, 'conn_1', connection)).toBeNull()
    expect(readCachedModels(undefined, 'conn_1', connection)).toBeNull()
    expect(() =>
      writeCachedModels(null, 'conn_1', connection, ['gpt-4o']),
    ).not.toThrow()
  })

  it('ignores entries past the TTL', () => {
    const storage = fakeStorage()
    writeCachedModels(storage, 'conn_1', connection, ['gpt-4o'])
    const raw = JSON.parse(storage.raw.get('connection-models:conn_1')!)
    storage.raw.set(
      'connection-models:conn_1',
      JSON.stringify({ ...raw, savedAt: Date.now() - MODELS_CACHE_TTL_MS - 1 }),
    )
    expect(readCachedModels(storage, 'conn_1', connection)).toBeNull()
  })

  it('rejects entries fetched for another provider or base URL', () => {
    const storage = fakeStorage()
    writeCachedModels(storage, 'conn_1', connection, ['gpt-4o'])
    expect(
      readCachedModels(storage, 'conn_1', { ...connection, provider: 'groq' }),
    ).toBeNull()
    expect(
      readCachedModels(storage, 'conn_1', {
        ...connection,
        baseUrl: 'https://proxy/v1',
      }),
    ).toBeNull()
  })

  it('rejects corrupt or malformed entries', () => {
    const storage = fakeStorage()
    storage.raw.set('connection-models:conn_1', '{not json')
    expect(readCachedModels(storage, 'conn_1', connection)).toBeNull()
    storage.raw.set(
      'connection-models:conn_1',
      JSON.stringify({ provider: 'openai' }),
    )
    expect(readCachedModels(storage, 'conn_1', connection)).toBeNull()
    storage.raw.set(
      'connection-models:conn_1',
      JSON.stringify({
        provider: 'openai',
        baseUrl: connection.baseUrl,
        ids: [42],
        savedAt: Date.now(),
      }),
    )
    expect(readCachedModels(storage, 'conn_1', connection)).toBeNull()
  })

  it('never caches an empty list (it means the fetch failed)', () => {
    const storage = fakeStorage()
    writeCachedModels(storage, 'conn_1', connection, [])
    expect(storage.raw.get('connection-models:conn_1')).toBeUndefined()
    expect(readCachedModels(storage, 'conn_1', connection)).toBeNull()
  })
})
