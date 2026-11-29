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

const READ_BASE_MS = 500
const READ_PER_CHAR_MS = 12
const READ_MAX_MS = 2500

/**
 * How long the persona "reads" before the typing indicator appears (spec 35): a beat that grows
 * with the user's message, capped so a wall of text never feels stuck. Presentation only — the
 * model request starts immediately.
 */
export function readDelayMs(text: string): number {
  return Math.min(READ_MAX_MS, READ_BASE_MS + text.length * READ_PER_CHAR_MS)
}
