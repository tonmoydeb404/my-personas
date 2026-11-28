/**
 * Splits a streamed reply into chat bubbles (spec 08, architecture section 10).
 * The model separates messages with a blank line; text arrives in arbitrary chunks, so a
 * bubble is only complete once the blank line after it has arrived (or the stream ends).
 */
export type BubbleSplitter = {
  /** Feed the next chunk of streamed text. Returns any bubbles that are now complete. */
  push: (chunk: string) => Array<string>
  /** Call when the stream ends. Returns the final bubble, if any text is left. */
  flush: () => Array<string>
}

const BLANK_LINE = /\n[ \t]*\n\s*/

export function createBubbleSplitter(): BubbleSplitter {
  let buffer = ''

  const clean = (parts: Array<string>) => parts.map((p) => p.trim()).filter((p) => p.length > 0)

  return {
    push(chunk) {
      buffer += chunk.replace(/\r\n/g, '\n')
      const parts = buffer.split(BLANK_LINE)
      // The last part may still be growing, so it stays in the buffer.
      buffer = parts.pop() ?? ''
      return clean(parts)
    },
    flush() {
      const rest = clean([buffer])
      buffer = ''
      return rest
    },
  }
}
