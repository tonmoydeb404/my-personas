/**
 * Assistant-voice detection (spec 21, architecture section 16 evals): flags the tells that a
 * reply slipped out of the texting persona into assistant mode. Pure, so the eval fixtures and
 * any future live eval can share one definition.
 *
 * `recap-opener` (spec 31) catches the reply opening by restating the user or narrating the
 * situation — deliberately conservative: memory callbacks ("how did the interview go?") and
 * plain empathy ("sounds rough") are good texting, so only restatement lead-ins are flagged.
 */
const RECAP_OPENER =
  /^(?:it sounds like|sounds like you|so (?:you'?re saying|what you'?re saying|basically you|the situation)|just to (?:clarify|confirm|summarise|summarize)|to (?:summarise|summarize|recap)|in summary|if i (?:understand|'?m hearing|heard you|got this|got that)|i can see that|i understand (?:that|why|what))/i

export function assistantVoiceIssues(reply: string): Array<string> {
  const issues: Array<string> = []
  const opener = reply.trim()
  if (/^[-*•]\s/m.test(reply)) issues.push('bullet-list')
  if (/^\d+\.\s/m.test(reply)) issues.push('numbered-list')
  if (/^#{1,6}\s/m.test(reply)) issues.push('heading')
  if (/\*\*[^*\n]+\*\*/.test(reply)) issues.push('bold')
  if (/\b(as an ai|i'?m an ai|as a language model|language model)\b/i.test(reply)) issues.push('ai-self-reference')
  if (/I (cannot|can't|won't) (help|assist|provide|generate)/i.test(reply)) issues.push('refusal-template')
  if (RECAP_OPENER.test(opener)) issues.push('recap-opener')
  return issues
}

/** Two consecutive replies sharing this much vocabulary are saying the same thing again. */
export const REPEAT_OVERLAP = 0.6
/** Replies shorter than this cannot meaningfully repeat ("ok" twice is fine). */
const REPEAT_MIN_TOKENS = 6
/** This many closing questions in a row is the assistant tic, not curiosity. */
export const QUESTION_STREAK = 3

const words = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}']+/u)
      .filter((w) => w.length > 2),
  )

/** Share of the smaller reply's vocabulary that the other reply also uses (0..1). */
export function replyOverlap(a: string, b: string): number {
  const wa = words(a)
  const wb = words(b)
  if (wa.size < REPEAT_MIN_TOKENS || wb.size < REPEAT_MIN_TOKENS) return 0
  let shared = 0
  for (const w of wa) if (wb.has(w)) shared += 1
  return shared / Math.min(wa.size, wb.size)
}

/**
 * Conversation-level tells (spec 33), over the persona's replies in order (each reply is the
 * full text of one turn, bubbles joined by blank lines). `repeats-previous-reply`: a reply that
 * largely re-says the one before it — the owner's reported case, where "ok, great" earned the
 * same explanation again. `question-streak`: three or more replies in a row ending in a question.
 */
export function conversationIssues(replies: ReadonlyArray<string>): Array<string> {
  const issues: Array<string> = []
  for (let i = 1; i < replies.length; i++) {
    if (replyOverlap(replies[i - 1], replies[i]) >= REPEAT_OVERLAP) {
      issues.push('repeats-previous-reply')
      break
    }
  }
  let streak = 0
  for (const reply of replies) {
    streak = reply.trim().endsWith('?') ? streak + 1 : 0
    if (streak >= QUESTION_STREAK) {
      issues.push('question-streak')
      break
    }
  }
  return issues
}
