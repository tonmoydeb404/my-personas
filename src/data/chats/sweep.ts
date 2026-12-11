import { listLastUserMessage } from './message-repository'
import type { Chat } from './chat'
import type { Message } from './message'

/**
 * Catch-up sweep selection (spec 40): which chats the persona owes a reply to. Pure logic in
 * `selectSweepTargets`; the I/O of finding each chat's latest user message lives in
 * `findSweepCandidates`, rate-limit paced like the other Appwrite batch loops.
 */

/** Matches `shouldAnswerLate`'s threshold (spec 19): a message sitting for less is not "late". */
export const SWEEP_MIN_AGE_MS = 5 * 60_000

/** Slack when comparing the chat's `lastMessageAt` with the latest user message's timestamp. */
const LAST_MESSAGE_TOLERANCE_MS = 5_000

/** One chat under consideration, with its latest user message (if any). */
export type SweepCandidate = { chat: Chat; lastUserMessage: Message | null }

export type SweepTarget = { chat: Chat; personaId: string; lateByMs: number }

/** The persona fields selection needs (structural, so tests need no full Persona rows). */
type PersonaFields = { id: string; archived: boolean }

/**
 * Picks the chats whose last stored message is an unanswered user message past the lateness
 * threshold. `lastUserMessage` is that message when it is still the chat's very last message —
 * once the persona has answered, the timestamps stop matching and the chat is skipped. Archived
 * personas never answer from the sweep.
 */
export function selectSweepTargets(
  candidates: ReadonlyArray<SweepCandidate>,
  personas: ReadonlyArray<PersonaFields>,
  now: Date = new Date(),
): Array<SweepTarget> {
  const byId = new Map(personas.map((persona) => [persona.id, persona]))
  const targets: Array<SweepTarget> = []
  for (const { chat, lastUserMessage } of candidates) {
    if (!lastUserMessage) continue
    const persona = byId.get(chat.personaId)
    if (!persona || persona.archived) continue
    const answered =
      new Date(chat.lastMessageAt).getTime() - new Date(lastUserMessage.createdAt).getTime() >
      LAST_MESSAGE_TOLERANCE_MS
    if (answered) continue
    const lateByMs = now.getTime() - new Date(lastUserMessage.createdAt).getTime()
    if (lateByMs <= SWEEP_MIN_AGE_MS) continue
    targets.push({ chat, personaId: persona.id, lateByMs })
  }
  return targets
}

const BATCH = 3
const PAUSE_MS = 600

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Builds candidates for the sweep from the chat list: only chats idle past the threshold are
 * queried, one row per chat, in small batches — Appwrite Cloud rate-limits bursty reads
 * (the same pacing as `deleteChatRows`). Runs on app open, so it stays out of the way.
 */
export async function findSweepCandidates(
  chats: ReadonlyArray<Chat>,
  now: Date = new Date(),
): Promise<Array<SweepCandidate>> {
  const idle = chats.filter((chat) => now.getTime() - new Date(chat.lastMessageAt).getTime() > SWEEP_MIN_AGE_MS)
  const candidates: Array<SweepCandidate> = []
  for (let i = 0; i < idle.length; i += BATCH) {
    const page = idle.slice(i, i + BATCH)
    const found = await Promise.all(page.map(async (chat) => ({ chat, lastUserMessage: await listLastUserMessage(chat.id) })))
    candidates.push(...found)
    if (i + BATCH < idle.length) await sleep(PAUSE_MS)
  }
  return candidates
}
