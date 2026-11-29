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
