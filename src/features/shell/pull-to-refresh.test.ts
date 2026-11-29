import { describe, expect, it } from 'vitest'
import { PULL_MAX, PULL_THRESHOLD, pullDistance, scrollChainAtTop } from './pull-to-refresh'
import type { ScrollBox } from './pull-to-refresh'

function box(partial: Partial<ScrollBox> = {}): ScrollBox {
  return {
    scrollTop: 0,
    scrollHeight: 200,
    clientHeight: 100,
    overflowY: 'auto',
    parent: null,
    ...partial,
  }
}

describe('pullDistance', () => {
  it('is 0 for no or upward travel', () => {
    expect(pullDistance(0)).toBe(0)
    expect(pullDistance(-40)).toBe(0)
  })

  it('follows the finger 1:1 up to the threshold', () => {
    expect(pullDistance(1)).toBe(1)
    expect(pullDistance(PULL_THRESHOLD)).toBe(PULL_THRESHOLD)
  })

  it('resists past the threshold and never exceeds the cap', () => {
    expect(pullDistance(PULL_THRESHOLD + 10)).toBeGreaterThan(PULL_THRESHOLD)
    expect(pullDistance(PULL_THRESHOLD + 10)).toBeLessThan(PULL_THRESHOLD + 10)
    expect(pullDistance(10_000)).toBe(PULL_MAX)
  })
})

describe('scrollChainAtTop', () => {
  it('is true when there is nothing to check', () => {
    expect(scrollChainAtTop(null)).toBe(true)
  })

  it('allows a pull when a scrollable list sits at the top', () => {
    const page = box({ parent: box() })
    expect(scrollChainAtTop(page)).toBe(true)
  })

  it('refuses when the list under the finger is scrolled', () => {
    const list = box({ scrollTop: 30 })
    const page = box({ parent: list })
    expect(scrollChainAtTop(page)).toBe(false)
  })

  it('refuses when an ancestor is scrolled, even if the deepest box is at the top', () => {
    const scrolled = box({ scrollTop: 30 })
    const list = box({ parent: scrolled })
    expect(scrollChainAtTop(list)).toBe(false)
  })

  it('skips elements the user cannot scroll by touch', () => {
    const pinned = box({ scrollTop: 30, overflowY: 'hidden' })
    expect(scrollChainAtTop(pinned)).toBe(true)
  })

  it('skips boxes whose content does not overflow', () => {
    const short = box({ scrollTop: 30, scrollHeight: 100 })
    expect(scrollChainAtTop(short)).toBe(true)
  })
})
