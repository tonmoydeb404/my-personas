import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearChatDraft, readChatDraft, writeChatDraft } from './drafts'

/** Node has no real `localStorage`, so the module's `globalThis` access is stubbed (spec 33). */
const makeStorage = () => {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    map,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('chat drafts (localStorage)', () => {
  it('round-trips a draft per chat, keyed separately', () => {
    const store = makeStorage()
    vi.stubGlobal('localStorage', store)

    expect(readChatDraft('chat-a')).toBeNull()
    writeChatDraft('chat-a', 'half a thought')
    writeChatDraft('chat-b', 'another draft')
    expect(readChatDraft('chat-a')).toBe('half a thought')
    expect(readChatDraft('chat-b')).toBe('another draft')
    expect(readChatDraft('chat-c')).toBeNull()
  })

  it('clearing removes only that chat’s key', () => {
    const store = makeStorage()
    vi.stubGlobal('localStorage', store)

    writeChatDraft('chat-a', 'keep me')
    writeChatDraft('chat-b', 'drop me')
    clearChatDraft('chat-b')
    expect(readChatDraft('chat-b')).toBeNull()
    expect(readChatDraft('chat-a')).toBe('keep me')

    clearChatDraft('chat-a')
    expect(store.map.size).toBe(0)
  })

  it('degrades to no draft when storage is missing or throwing', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(readChatDraft('x')).toBeNull()
    expect(() => writeChatDraft('x', 'y')).not.toThrow()

    const throwing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    vi.stubGlobal('localStorage', throwing)
    expect(readChatDraft('x')).toBeNull()
    expect(() => writeChatDraft('x', 'y')).not.toThrow()
    expect(() => clearChatDraft('x')).not.toThrow()
  })
})
