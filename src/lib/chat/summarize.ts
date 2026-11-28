import { generateText } from 'ai'
import type { LanguageModel } from 'ai'

/** How the summary request is framed. Terse by design: the summary rides in every system prompt (spec 11). */
const SUMMARY_SYSTEM = [
  'You maintain a rolling summary of a chat between a person and their AI persona.',
  'Merge the previous summary (if any) with the older messages below into one short summary.',
  '- Third person, terse notes: facts, preferences, names, dates, goals, ongoing topics.',
  '- Later messages win: correct anything an older message contradicts.',
  '- Drop small talk, greetings and anything with no lasting value.',
  '- At most 120 words. Output only the summary, with no preamble and no markdown.',
].join('\n')

/** The user prompt that merges a previous summary with the chunk being archived. */
export function mergeSummaryPrompt(
  previousSummary: string | null | undefined,
  messages: ReadonlyArray<{ role: 'user' | 'assistant'; text: string }>,
): string {
  const transcript = messages.map((m) => `${m.role === 'user' ? 'User' : 'Persona'}: ${m.text}`).join('\n')
  return [
    previousSummary?.trim() ? `Previous summary:\n${previousSummary.trim()}` : 'Previous summary: (none yet)',
    `Older messages:\n${transcript}`,
    'Output the merged summary only.',
  ].join('\n\n')
}

/**
 * Produces the chat's next rolling summary from the oldest unsummarised messages (spec 11).
 * Runs on the persona's model until the cheaper memory-model slot exists (spec 12+).
 */
export async function summarizeChat(params: {
  model: LanguageModel
  previousSummary?: string | null
  messages: ReadonlyArray<{ role: 'user' | 'assistant'; text: string }>
  signal?: AbortSignal
}): Promise<string> {
  const { text } = await generateText({
    model: params.model,
    system: SUMMARY_SYSTEM,
    prompt: mergeSummaryPrompt(params.previousSummary, params.messages),
    abortSignal: params.signal,
    maxRetries: 0,
  })
  return text.trim()
}
