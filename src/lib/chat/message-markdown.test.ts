import { describe, expect, it } from 'vitest'
import { flattenChatMarkdown } from './message-markdown'

describe('flattenChatMarkdown', () => {
  it('drops blank lines so a bubble parses as one flow', () => {
    expect(flattenChatMarkdown('para one\n\npara two')).toBe('para one\npara two')
    expect(flattenChatMarkdown('\n\nlead\n\n\nmiddle\n\ntrail\n\n')).toBe('lead\nmiddle\ntrail')
  })

  it('keeps single newlines as-is (remark-breaks turns them into breaks)', () => {
    expect(flattenChatMarkdown('line one\nline two')).toBe('line one\nline two')
  })

  it('keeps blank lines inside fenced code verbatim', () => {
    expect(flattenChatMarkdown('```js\na\n\n\nb\n```')).toBe('```js\na\n\n\nb\n```')
    expect(flattenChatMarkdown('~~~\nx\n\ny\n~~~\n\nafter')).toBe('~~~\nx\n\ny\n~~~\nafter')
  })

  it('handles fences indented by up to three spaces', () => {
    expect(flattenChatMarkdown('text\n\n   ```\n   a\n\n   b\n   ```')).toBe('text\n   ```\n   a\n\n   b\n   ```')
  })

  it('recovers when a fence is never closed (the rest is code content)', () => {
    expect(flattenChatMarkdown('```js\na\n\nplain\n\nmore')).toBe('```js\na\n\nplain\n\nmore')
  })

  it('returns empty text unchanged', () => {
    expect(flattenChatMarkdown('')).toBe('')
    expect(flattenChatMarkdown('\n\n')).toBe('')
  })
})
