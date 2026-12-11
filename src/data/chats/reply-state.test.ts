import { describe, expect, it } from 'vitest'
import { createReplyStore } from './reply-state'

describe('reply store', () => {
  it('starts empty and returns undefined per chat', () => {
    const store = createReplyStore()
    expect(store.getSnapshot()).toEqual({})
  })

  it('sets and clears per chat without touching others', () => {
    const store = createReplyStore()
    const reading = { phase: 'reading' } as const
    store.set('a', reading)
    store.set('b', { phase: 'typing' })
    expect(store.getSnapshot()['a']).toBe(reading)
    store.clear('a')
    expect('a' in store.getSnapshot()).toBe(false)
    expect(store.getSnapshot()['b']).toEqual({ phase: 'typing' })
  })

  it('notifies listeners only when a chat changes', () => {
    const store = createReplyStore()
    let changes = 0
    store.subscribe(() => {
      changes += 1
    })
    const typing = { phase: 'typing' } as const
    store.set('a', typing)
    store.set('a', typing) // same reference: no change
    store.clear('a')
    store.clear('a') // already absent: no change
    expect(changes).toBe(2)
  })

  it('keeps the snapshot reference stable between changes', () => {
    const store = createReplyStore()
    const before = store.getSnapshot()
    store.set('a', { phase: 'reading' })
    const after = store.getSnapshot()
    expect(after).not.toBe(before)
    store.set('b', { phase: 'typing' })
    expect(store.getSnapshot()).not.toBe(after)
  })
})
