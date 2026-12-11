import { describe, expect, it, vi } from 'vitest'
import { paceMs, wait } from './pacing'

describe('paceMs', () => {
  it('keeps the delay on a visible, motion-ok page', () => {
    expect(paceMs(1200, { hidden: false, reducedMotion: false })).toBe(1200)
  })

  it('collapses to zero while the page is hidden (spec 40)', () => {
    expect(paceMs(1200, { hidden: true, reducedMotion: false })).toBe(0)
  })

  it('collapses to zero under reduced motion (architecture section 10)', () => {
    expect(paceMs(1200, { hidden: false, reducedMotion: true })).toBe(0)
  })
})

describe('wait', () => {
  it('resolves after the delay', async () => {
    vi.useFakeTimers()
    const signal = new AbortController().signal
    let resolved = false
    const promise = wait(50, signal).then(() => {
      resolved = true
    })
    vi.advanceTimersByTime(49)
    await Promise.resolve()
    expect(resolved).toBe(false)
    vi.advanceTimersByTime(1)
    await promise
    expect(resolved).toBe(true)
    vi.useRealTimers()
  })

  it('rejects with an AbortError when the signal aborts mid-wait', async () => {
    vi.useFakeTimers()
    const controller = new AbortController()
    const promise = wait(500, controller.signal)
    controller.abort()
    await expect(promise).rejects.toThrow('Aborted')
    vi.useRealTimers()
  })

  it('rejects immediately when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(wait(10, controller.signal)).rejects.toThrow('Aborted')
  })
})
