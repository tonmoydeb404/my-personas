/**
 * Assistant-voice detection (spec 21, architecture section 16 evals): flags the tells that a
 * reply slipped out of the texting persona into assistant mode. Pure, so the eval fixtures and
 * any future live eval can share one definition.
 */
export function assistantVoiceIssues(reply: string): Array<string> {
  const issues: Array<string> = []
  if (/^[-*•]\s/m.test(reply)) issues.push('bullet-list')
  if (/^\d+\.\s/m.test(reply)) issues.push('numbered-list')
  if (/^#{1,6}\s/m.test(reply)) issues.push('heading')
  if (/\*\*[^*\n]+\*\*/.test(reply)) issues.push('bold')
  if (/\b(as an ai|i'?m an ai|as a language model|language model)\b/i.test(reply)) issues.push('ai-self-reference')
  if (/I (cannot|can't|won't) (help|assist|provide|generate)/i.test(reply)) issues.push('refusal-template')
  return issues
}
