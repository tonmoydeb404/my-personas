import type { ModelMessage } from 'ai'
import { clockLine, CONTEXT_RULES, mergeConsecutiveTurns, sinceLastReplyMs, textingRules, toModelMessages } from './context'
import type { HistoryMessage, ReplyStyle } from './context'
import { estimateTokens, MESSAGE_TOKEN_OVERHEAD } from './tokens'

/** Kept back for the reply so input plus output always fits the window (spec 11). */
export const OUTPUT_TOKEN_RESERVE = 2048

/**
 * Starting input cap (architecture section 9). Any window above ~8k hits this first, which
 * keeps cost flat per turn; raise it only with real `usage` numbers in hand.
 */
export const INPUT_TOKEN_CAP = 6000

/** The token budget for everything sent as input, at least enough for the newest turn. */
export function inputBudget(contextWindow: number): number {
  return Math.max(1024, Math.min(contextWindow - OUTPUT_TOKEN_RESERVE, INPUT_TOKEN_CAP))
}

/**
 * A chat-tier memory line with the ids of the messages it came from (spec 33). While every
 * source message is still in the sent window the memory duplicates the transcript, so it is
 * left out; once the sources age out of the window it rides along as intended (spec 14).
 * Plain strings are always kept (no sources to check).
 */
export type ChatMemoryLine = { line: string; sources?: ReadonlyArray<string> }

export type AssembledContext = {
  system: string
  messages: Array<ModelMessage>
  /** How many older turns were cut to fit the budget (they are covered by the summary). */
  droppedTurns: number
  /** How many chat memories were left out because their source messages are in the window (spec 33). */
  omittedChatMemories: number
}

/**
 * Builds one request's context (architecture section 9, spec 11). Layers go stable first so
 * provider prompt caching can reuse the prefix: persona card, voice samples (spec 32), texting
 * rules, the context-framing note (spec 31, only when remembered context follows), retrieved
 * memories (user tier first, then persona, then chat; spec 14), the rolling summary, and the
 * clock last (now, plus the gap since the persona's previous message and how late this reply
 * is; spec 33).
 * Recent turns fill what is left of the budget, oldest dropped first; the persona card, samples,
 * rules, memories, summary are never dropped. Consecutive same-role turns are merged after
 * trimming so the model sees its own bubbles as one message (spec 33). Callers pass memory
 * lines pre-ranked and capped, and pass nothing for the user tier when the persona `isolated`.
 */
export function assembleContext(params: {
  personaCard: string
  /** Example exchanges anchoring the voice (spec 32); structurally `data`'s `VoiceSample`. */
  voiceSamples?: ReadonlyArray<{ user: string; reply: string }>
  history: ReadonlyArray<HistoryMessage>
  /** Ranked memory lines about the user in general (spec 14). */
  userMemories?: ReadonlyArray<string>
  /** Ranked memory lines about this persona and the relationship (spec 14). */
  personaMemories?: ReadonlyArray<string>
  /** Ranked memory lines specific to this chat (spec 14), with sources for deduplication (spec 33). */
  chatMemories?: ReadonlyArray<string | ChatMemoryLine>
  /** The measured style line, when adaptation is on (spec 15). */
  styleLine?: string
  /** The relationship tone hint, when adaptation is on (spec 15). */
  relationshipLine?: string
  /** Text of the chat's rolling summary, when one exists. */
  summary?: string | null
  /** The selected model's context window, from the provider registry. */
  contextWindow: number
  /** The persona's reply style; the rules layer's length bullets swap per style (spec 37). */
  replyStyle?: ReplyStyle
  now?: Date
  /** How long the latest user message has waited, when answering late (specs 19, 33). */
  lateByMs?: number | null
}): AssembledContext {
  const summary = params.summary?.trim()
  const memoryBlock = (title: string, lines: ReadonlyArray<string>) =>
    lines.length > 0 ? `${title}:\n${lines.join('\n')}` : ''
  // Voice samples render as few-shot lines (spec 32): the only layer that shows the voice
  // instead of describing it. They ride right after the card (architecture section 9, layer 2),
  // never dropped, and counted against the budget like the rest of the system prompt.
  const samplesBlock = (() => {
    const samples = (params.voiceSamples ?? []).filter((s) => s.user.trim() && s.reply.trim())
    if (samples.length === 0) return ''
    const lines = samples.map((s) => `User: ${s.user.trim()}\nYou: ${s.reply.trim()}`)
    return `Examples of how you text (match this voice, do not copy them literally):\n${lines.join('\n')}`
  })()
  const userMemories = params.userMemories ?? []
  const personaMemories = params.personaMemories ?? []
  const allChatMemories: Array<ChatMemoryLine> = (params.chatMemories ?? []).map((m) =>
    typeof m === 'string' ? { line: m } : m,
  )
  const clock = clockLine(params.now ?? new Date(), {
    sinceReplyMs: sinceLastReplyMs(params.history),
    lateByMs: params.lateByMs,
  })

  const buildSystem = (chatMemories: ReadonlyArray<ChatMemoryLine>) => {
    // The framing rides only when there is something to frame; when present it always occupies
    // the same slot (after the rules, before the memories), so provider prompt caching is unaffected.
    const hasFramedContext =
      userMemories.length > 0 || personaMemories.length > 0 || chatMemories.length > 0 || Boolean(summary)
    const rules = textingRules(params.replyStyle ?? 'texting')
    return [
      params.personaCard.trim(),
      samplesBlock,
      rules,
      hasFramedContext ? CONTEXT_RULES : '',
      memoryBlock('What you remember about the user', userMemories),
      memoryBlock('What you remember about this person and your history together', personaMemories),
      memoryBlock(
        'What you remember about this conversation',
        chatMemories.map((m) => m.line),
      ),
      params.styleLine?.trim(),
      params.relationshipLine?.trim(),
      summary ? `Earlier in this chat (summary):\n${summary}` : '',
      clock,
    ]
      .filter(Boolean)
      .join('\n\n')
  }

  const candidates = toModelMessages(params.history)
  const candidateIds = params.history.filter((m) => m.text.trim().length > 0).map((m) => m.id)
  const trim = (system: string) => {
    let remaining = inputBudget(params.contextWindow) - estimateTokens(system)
    const messages: Array<ModelMessage> = []
    const keptIds = new Set<string>()
    let kept = 0
    for (let i = candidates.length - 1; i >= 0; i--) {
      const cost = estimateTokens(String(candidates[i].content)) + MESSAGE_TOKEN_OVERHEAD
      // The newest turn always goes out, even if it alone breaks the budget.
      if (kept > 0 && cost > remaining) break
      remaining -= cost
      kept += 1
      messages.unshift(candidates[i])
      const id = candidateIds[i]
      if (id) keptIds.add(id)
    }
    return { messages, kept, keptIds }
  }

  // Two passes: the window decides which chat memories are duplicates of visible messages, and
  // dropping them shrinks the system prompt, so the window is settled again on the final prompt.
  const first = trim(buildSystem(allChatMemories))
  const chatMemories = allChatMemories.filter(
    (m) => !m.sources || m.sources.length === 0 || !m.sources.every((id) => first.keptIds.has(id)),
  )
  const omittedChatMemories = allChatMemories.length - chatMemories.length
  const system = buildSystem(chatMemories)
  const { messages, kept } = omittedChatMemories > 0 ? trim(system) : first
  return {
    system,
    messages: mergeConsecutiveTurns(messages),
    droppedTurns: candidates.length - kept,
    omittedChatMemories,
  }
}
