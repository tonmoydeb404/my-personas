const BASE_MS = 600
const PER_CHAR_MS = 18
const MAX_MS = 3500

/**
 * How long to show the typing indicator before a bubble appears, so replies feel
 * like someone typing: longer messages take longer, within sensible limits.
 */
export function typingDelayMs(text: string): number {
  return Math.min(MAX_MS, BASE_MS + text.length * PER_CHAR_MS)
}
