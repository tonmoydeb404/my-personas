import { describe, expect, it } from 'vitest'
import { MAX_CONTEXT_MESSAGES } from '#/lib/chat'
import { planSummary, SUMMARY_TRIGGER } from './summary-plan'

const turns = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `m${from + i}`, text: `message ${from + i}` }))

describe('planSummary', () => {
  it('is null while the unsummarised tail is within the trigger', () => {
    expect(planSummary({ upToMessageId: null, messages: turns(SUMMARY_TRIGGER) })).toBeNull()
    expect(planSummary({ upToMessageId: 'm10', messages: turns(20, 11) })).toBeNull()
  })

  it('summarizes the oldest down to the window size once past the trigger', () => {
    const plan = planSummary({ upToMessageId: null, messages: turns(SUMMARY_TRIGGER + 10) })
    expect(plan).not.toBeNull()
    expect(plan?.chunk).toHaveLength(SUMMARY_TRIGGER + 10 - MAX_CONTEXT_MESSAGES)
    expect(plan?.chunk[0]?.id).toBe('m0')
    expect(plan?.upToMessageId).toBe(`m${SUMMARY_TRIGGER + 9 - MAX_CONTEXT_MESSAGES}`)
  })

  it('only counts messages after the cursor', () => {
    const plan = planSummary({ upToMessageId: 'm40', messages: turns(50, 0) })
    expect(plan).toBeNull() // 9 messages after m40: under the trigger
    const due = planSummary({ upToMessageId: 'm10', messages: turns(70, 0) })
    expect(due?.chunk[0]?.id).toBe('m11')
  })

  it('skips when the cursor is not in the loaded page (never double-summarizes)', () => {
    expect(planSummary({ upToMessageId: 'gone', messages: turns(100) })).toBeNull()
  })

  it('is null for an empty chat', () => {
    expect(planSummary({ upToMessageId: null, messages: [] })).toBeNull()
  })
})
