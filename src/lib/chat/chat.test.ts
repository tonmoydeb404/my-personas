import { APICallError } from 'ai'
import { describe, expect, it } from 'vitest'
import { createBubbleSplitter } from './bubbles'
import { describeChatError } from './errors'
import { readDelayMs, typingDelayMs } from './typing-delay'

describe('createBubbleSplitter', () => {
  it('only completes a bubble once the blank line after it has arrived', () => {
    const splitter = createBubbleSplitter()
    expect(splitter.push('Hey there')).toEqual([])
    expect(splitter.push('\n')).toEqual([])
    expect(splitter.push('\nHow are')).toEqual(['Hey there'])
    expect(splitter.push(' you?')).toEqual([])
    expect(splitter.flush()).toEqual(['How are you?'])
  })

  it('splits several bubbles in one chunk and handles blank lines with spaces and CRLF', () => {
    const splitter = createBubbleSplitter()
    expect(splitter.push('one\r\n\r\ntwo\n  \nthree\n\nfour')).toEqual(['one', 'two', 'three'])
    expect(splitter.flush()).toEqual(['four'])
  })

  it('keeps single newlines inside a bubble', () => {
    const splitter = createBubbleSplitter()
    splitter.push('line one\nline two\n\nnext')
    expect(splitter.flush()).toEqual(['next'])
    const again = createBubbleSplitter()
    expect(again.push('line one\nline two\n\n')).toEqual(['line one\nline two'])
  })

  it('never yields empty bubbles and flush with nothing left returns nothing', () => {
    const splitter = createBubbleSplitter()
    expect(splitter.push('\n\n\n\n')).toEqual([])
    expect(splitter.flush()).toEqual([])
  })

  it('handles a reply split into single characters', () => {
    const splitter = createBubbleSplitter()
    const out: Array<string> = []
    for (const char of 'a\n\nbb\n\nccc') out.push(...splitter.push(char))
    out.push(...splitter.flush())
    expect(out).toEqual(['a', 'bb', 'ccc'])
  })
})

describe('typingDelayMs', () => {
  it('grows with length and stays within limits', () => {
    expect(typingDelayMs('')).toBe(600)
    expect(typingDelayMs('hi')).toBeGreaterThan(typingDelayMs(''))
    expect(typingDelayMs('x'.repeat(10_000))).toBe(3500)
  })
})

describe('readDelayMs', () => {
  it('reads longer messages longer, within limits (spec 35)', () => {
    expect(readDelayMs('')).toBe(500)
    expect(readDelayMs('ok')).toBe(524)
    expect(readDelayMs('x'.repeat(1000))).toBe(2500)
    expect(readDelayMs('a short line')).toBeLessThan(typingDelayMs('x'.repeat(200)))
  })
})

describe('describeChatError', () => {
  const apiError = (statusCode: number) =>
    new APICallError({ message: 'x', url: 'https://x', requestBodyValues: {}, statusCode })

  it('maps HTTP statuses to actionable kinds', () => {
    expect(describeChatError(apiError(401), 'OpenRouter').kind).toBe('invalid-key')
    expect(describeChatError(apiError(403), 'OpenRouter').kind).toBe('invalid-key')
    expect(describeChatError(apiError(404), 'OpenRouter').kind).toBe('model-not-found')
    expect(describeChatError(apiError(429), 'OpenRouter').kind).toBe('rate-limit')
    expect(describeChatError(apiError(503), 'OpenRouter').kind).toBe('unknown')
  })

  it('treats a failed fetch as unreachable and an abort as aborted', () => {
    expect(describeChatError(new TypeError('Failed to fetch'), 'xAI').kind).toBe('unreachable')
    expect(describeChatError(new DOMException('x', 'AbortError'), 'xAI').kind).toBe('aborted')
  })

  it('names the provider in the message', () => {
    expect(describeChatError(apiError(401), 'xAI (Grok)').message).toContain('xAI (Grok)')
  })
})
