import { describe, expect, it } from 'vitest'
import { MEMORY_BACKOFF, MEMORY_TRIGGER, planMemoryPass } from './memory-plan'

const turns = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `m${from + i}`, role: i % 2 === 0 ? ('user' as const) : ('assistant' as const), text: `t${from + i}` }))

const NOW = new Date('2026-11-29T12:00:00Z')

describe('planMemoryPass', () => {
  it('is null under the trigger and fires past it', () => {
    expect(planMemoryPass({ cursor: null, messages: turns(MEMORY_TRIGGER - 1), now: NOW })).toBeNull()
    const plan = planMemoryPass({ cursor: null, messages: turns(MEMORY_TRIGGER + 5), now: NOW })
    expect(plan?.upToMessageId).toBe(`m${MEMORY_TRIGGER + 4}`)
    expect(plan?.chunk).toHaveLength(MEMORY_TRIGGER + 5)
  })

  it('only counts messages after the cursor', () => {
    const plan = planMemoryPass({ cursor: 'm10', messages: turns(25, 0), now: NOW })
    expect(plan).not.toBeNull()
    expect(plan?.chunk[0]?.id).toBe('m11')
  })

  it('caps the chunk at the newest 40 messages', () => {
    const plan = planMemoryPass({ cursor: null, messages: turns(100), now: NOW })
    expect(plan?.chunk).toHaveLength(40)
    expect(plan?.chunk[0]?.id).toBe('m60')
  })

  it('backs off after a failure until enough new messages arrive', () => {
    const params = { cursor: null, messages: turns(50), failedAtCount: 50, now: NOW }
    expect(planMemoryPass(params)).toBeNull()
    expect(planMemoryPass({ ...params, messages: turns(50 + MEMORY_BACKOFF - 1) })).toBeNull()
    const recovered = planMemoryPass({ ...params, messages: turns(50 + MEMORY_BACKOFF) })
    expect(recovered).not.toBeNull()
  })

  it('skips while another device holds the lock', () => {
    const future = new Date(NOW.getTime() + 60_000).toISOString()
    expect(planMemoryPass({ cursor: null, messages: turns(50), lockUntil: future, now: NOW })).toBeNull()
    const expired = new Date(NOW.getTime() - 60_000).toISOString()
    expect(planMemoryPass({ cursor: null, messages: turns(50), lockUntil: expired, now: NOW })).not.toBeNull()
  })

  it('skips when the cursor aged out of the loaded page', () => {
    expect(planMemoryPass({ cursor: 'gone', messages: turns(100), now: NOW })).toBeNull()
  })
})
