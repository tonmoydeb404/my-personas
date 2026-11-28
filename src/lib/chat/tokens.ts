/** Extra tokens a message costs beyond its text (role framing in the provider payload). */
export const MESSAGE_TOKEN_OVERHEAD = 4

/**
 * Rough token estimate for budgeting (spec 11): about four characters per token, at least one.
 * It only decides what to trim; the provider's real `usage`, stored on assistant messages since
 * this spec, is the ground truth for tuning.
 */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}
