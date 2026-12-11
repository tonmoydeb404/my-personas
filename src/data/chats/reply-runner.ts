import type { QueryClient } from '@tanstack/react-query'
import type { AppUser } from '#/lib/appwrite'
import {
  assembleContext,
  currentPaceEnv,
  describeChatError,
  paceMs,
  readDelayMs,
  streamBubbles,
  summarizeChat,
  typingDelayMs,
  wait,
} from '#/lib/chat'
import {
  embedderLoaded,
  extractMemories,
  MEMORY_TOP_K,
  renderMemoryLines,
  renderRelationshipLine,
  renderStyleLine,
  retrieveMemories,
} from '#/lib/memory'
import { contextWindowFor, createChatModel, PROVIDERS } from '#/lib/providers'
import { listConnections, resolveChatModel } from '../connections'
import type { Connection } from '../connections'
import {
  applyMemoryOps,
  convergeEmbeddings,
  embedWithPersonaSlot,
  embedderIdFor,
  listMemories,
  listPersonaMemories,
  MEMORY_LOCK_MINUTES,
  planMemoryPass,
  touchMemories,
} from '../memories'
import type { Persona } from '../personas'
import { listPersonas } from '../personas'
import { getProfile } from '../profile'
import { getStyleCardRow } from '../style-cards'
import { getSummary, planSummary, saveSummary } from '../summaries'
import type { Chat } from './chat'
import { chatKeys, messageKeys } from './chat-queries'
import { setChatMemoryFields, listChats } from './chat-repository'
import type { Message } from './message'
import { appendMessage, listMessages } from './message-repository'
import { replyStore } from './reply-state'
import { findSweepCandidates, selectSweepTargets } from './sweep'

/**
 * The reply runner (spec 40). Owns reply generation for every chat at once, outside any
 * component: leaving a chat no longer aborts its reply, a hidden tab stores bubbles without
 * pacing, and a failure stays retryable when the user comes back. One reply per chat at a
 * time; different chats run in parallel.
 *
 * Browser-only by usage — every entry point runs from effects or event handlers, which the
 * server never runs. The vault key and the current user are passed in by the caller (they
 * live in React state), as is the connections list the caller already has.
 */

type ReadApiKey = (connection: Connection) => Promise<string>

export type ReplyParams = {
  user: AppUser
  chat: Chat
  persona: Persona
  connections: ReadonlyArray<Connection>
  readApiKey: ReadApiKey
}

/** One generation per chat: its abort switch and its promise (so a replacement can await the settle). */
type Inflight = { controller: AbortController; done: Promise<void> }

const inflight = new Map<string, Inflight>()

/** Per-chat background-pass bookkeeping, the refs the component used to hold (spec 11, 14). */
type PassState = { running: boolean; failedAtCount: number | null }
const passStates = new Map<string, PassState>()

/**
 * The newest memory cursor we know per chat. The `chat` row a caller holds can be stale after
 * our own pass advanced it; remembering the advance keeps the next pass from re-reading the
 * same window this session.
 */
const memoryCursors = new Map<string, string>()

/** The query client the app shell registers once, so stored bubbles appear without a refetch. */
let cacheClient: QueryClient | null = null

let sweeping = false

const READING = { phase: 'reading' } as const
const TYPING = { phase: 'typing' } as const

/** Registers the cache the runner mirrors stored bubbles into (called by the app shell). */
export function registerReplyCache(client: QueryClient): void {
  cacheClient = client
}

const passStateFor = (chatId: string): PassState => {
  let state = passStates.get(chatId)
  if (!state) {
    state = { running: false, failedAtCount: null }
    passStates.set(chatId, state)
  }
  return state
}

/** Same cache write `useAppendMessage` does, so a mounted thread updates without a refetch. */
function mirrorStoredMessage(message: Message): void {
  if (!cacheClient) return
  cacheClient.setQueryData<Array<Message>>(messageKeys.list(message.chatId), (current) =>
    current && !current.some((m) => m.id === message.id) ? [...current, message] : current,
  )
  void cacheClient.invalidateQueries({ queryKey: chatKeys.all })
}

/** True while a reply is being generated for the chat (used to dedupe the proactivity paths). */
export function isReplyRunning(chatId: string): boolean {
  return inflight.has(chatId)
}

/**
 * Cuts any running reply for the chat short at its current bubble and waits for it to settle
 * (spec 35 double-texting): the caller's next write must land after the persona's last bubble.
 */
export function abortReplyAndWait(chatId: string): Promise<void> {
  const entry = inflight.get(chatId)
  if (!entry) return Promise.resolve()
  entry.controller.abort()
  return entry.done
}

/** Aborts the chat's reply without waiting, and forgets its retry state (chat deleted). */
export function cancelReply(chatId: string): void {
  inflight.get(chatId)?.controller.abort()
  if (!inflight.has(chatId)) replyStore.clear(chatId)
}

/** Aborts every running reply. Called on sign-out: no session, no vault, no replies. */
export function cancelAllReplies(): void {
  for (const entry of inflight.values()) entry.controller.abort()
}

/**
 * Generates the persona's reply to `history` (spec 08 pipeline) and stores it bubble by
 * bubble. Replaces a reply already running for the chat (abort + settle, spec 35). Resolves
 * quietly when the persona has no usable model — callers gate on that before starting.
 */
export function reply(
  params: ReplyParams & { history: ReadonlyArray<Message>; lateByMs?: number },
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  const { chat } = params
  const previous = inflight.get(chat.id)
  if (previous) {
    previous.controller.abort()
    return previous.done.then(() => reply(params))
  }
  const controller = new AbortController()
  const done = runReply(params, controller)
  inflight.set(chat.id, { controller, done })
  return done.finally(() => {
    if (inflight.get(chat.id)?.controller === controller) inflight.delete(chat.id)
  })
}

/** The thread as the context builder wants it (spec 33): ids, timestamps, and reply-to as text. */
function toHistory(thread: ReadonlyArray<Message>) {
  const byId = new Map(thread.map((message) => [message.id, message] as const))
  return thread.map((message) => ({
    id: message.id,
    role: message.role,
    text: message.text,
    createdAt: message.createdAt,
    replyTo: message.replyToId ? (byId.get(message.replyToId)?.text ?? null) : null,
  }))
}

async function runReply(
  params: ReplyParams & { history: ReadonlyArray<Message>; lateByMs?: number },
  controller: AbortController,
): Promise<void> {
  const { user, chat, persona, connections, readApiKey, history, lateByMs } = params
  const resolution = resolveChatModel(persona.chatModel, connections)
  if (resolution.status !== 'ready') return
  const { connection, modelId } = resolution
  // Name the connection the way the user did in Settings, so errors are clear when they have several.
  const providerName = connection.label.trim() || PROVIDERS[connection.provider].name
  replyStore.set(chat.id, READING)
  // Presence beats (spec 35): the request starts now, but the indicator waits a reading beat
  // scaled to the user's message; abort cancels the beat along with everything else.
  const latestUserText = [...history].reverse().find((message) => message.role === 'user')?.text ?? ''
  void wait(paceMs(readDelayMs(latestUserText), currentPaceEnv()), controller.signal)
    .then(() => replyStore.set(chat.id, TYPING))
    .catch(() => {})
  let cutShort = false
  let failed = false
  const appended: Array<Message> = []
  try {
    const apiKey = await readApiKey(connection)
    const model = createChatModel({
      provider: connection.provider,
      baseUrl: connection.baseUrl,
      apiKey,
      modelId,
    })
    // Context is fetched fresh: a background reply has no mounted view to read a cache from.
    const [personaMemories, chatMemories, summaryRow, profile, styleCard] = await Promise.all([
      listPersonaMemories(user.$id, persona.id),
      listMemories('chat', chat.id),
      getSummary(chat.id),
      getProfile(user).catch(() => null),
      getStyleCardRow(user.$id, persona.id),
    ])
    // Memory layers: rank what is stored against what the user just said (spec 14), with the
    // semantic boost when the embedder is already loaded (spec 18) — never blocking a reply
    // on a model download.
    const query = [...history].reverse().find((message) => message.role === 'user')?.text ?? ''
    const now = new Date()
    const embedSlot = { persona, connections, readApiKey }
    let queryEmbedding: Array<number> | null = null
    if (embedderLoaded()) {
      const embedded = await embedWithPersonaSlot([query], embedSlot)
      queryEmbedding = embedded?.vectors[0] ?? null
    } else {
      void embedWithPersonaSlot([query], embedSlot).catch(() => {})
    }
    const embedderId = embedderIdFor(persona)
    const userRanked = persona.isolated
      ? []
      : retrieveMemories(personaMemories.user, query, MEMORY_TOP_K.user, now, queryEmbedding, embedderId)
    const personaRanked = retrieveMemories(personaMemories.persona, query, MEMORY_TOP_K.persona, now, queryEmbedding, embedderId)
    const chatRanked = retrieveMemories(chatMemories, query, MEMORY_TOP_K.chat, now, queryEmbedding, embedderId)
    void touchMemories([...userRanked, ...personaRanked, ...chatRanked]).catch(() => {})
    // Style adaptation (spec 15): the measured line and relationship hint, unless turned off.
    const adaptationOn = !(profile?.adaptationOff ?? []).includes(persona.id)
    const assembled = assembleContext({
      personaCard: persona.systemPrompt,
      voiceSamples: persona.voiceSamples,
      userMemories: renderMemoryLines(userRanked),
      personaMemories: renderMemoryLines(personaRanked),
      // Chat memories carry their sources so the assembler can drop the ones whose messages
      // are still in the window — the main feed of "describe the situation again" (spec 33).
      chatMemories: chatRanked.map((memory) => ({ line: renderMemoryLines([memory])[0], sources: memory.sources })),
      styleLine: adaptationOn && styleCard ? renderStyleLine(styleCard.measured) : undefined,
      relationshipLine: adaptationOn && styleCard ? renderRelationshipLine(styleCard.relationship) : undefined,
      summary: summaryRow?.text,
      history: toHistory(history),
      contextWindow: contextWindowFor(connection.provider, modelId),
      replyStyle: persona.replyStyle,
      lateByMs,
    })
    for await (const bubble of streamBubbles({
      model,
      system: assembled.system,
      messages: assembled.messages,
      signal: controller.signal,
      temperature: persona.temperature ?? undefined,
    })) {
      replyStore.set(chat.id, TYPING)
      // Pacing collapses while the page is hidden (spec 40): nothing is watching, and
      // background tabs clamp timers, so bubbles are stored as they stream.
      await wait(paceMs(typingDelayMs(bubble.text), currentPaceEnv()), controller.signal)
      const stored = await appendMessage({
        userId: user.$id,
        chat,
        role: 'assistant',
        text: bubble.text,
        model: { connectionId: connection.id, modelId },
        usage: bubble.usage,
      })
      appended.push(stored)
      mirrorStoredMessage(stored)
    }
    if (appended.length === 0) {
      failed = true
      replyStore.set(chat.id, {
        phase: 'failed',
        error: { kind: 'unknown', message: `${persona.name} didn’t send anything. Try again.` },
      })
    }
  } catch (error) {
    const described = describeChatError(error, providerName)
    if (described.kind !== 'aborted') {
      failed = true
      // The failure stays in the store until the next reply for this chat, so re-entering
      // the chat still shows the retry notice (spec 40).
      replyStore.set(chat.id, { phase: 'failed', error: described })
    }
  } finally {
    cutShort = controller.signal.aborted
    // Ends a reading beat still pending (a reply that failed or finished fast), so it cannot
    // switch the indicator back on after this cleanup.
    controller.abort()
    if (!failed) replyStore.clear(chat.id)
  }
  // Only when the reply landed and was not cut short (spec 35: the reply that replaced it
  // covers the whole thread): the background passes read the thread as it now stands.
  if (appended.length > 0 && !cutShort) {
    await backgroundPasses({ ...params, messages: [...history, ...appended] }, { summary: true }).catch(() => {})
  }
}

/** Decrypts the background-work key and builds its model, or throws (callers handle it). */
async function buildMemoryModel(
  persona: Persona,
  connections: ReadonlyArray<Connection>,
  readApiKey: ReadApiKey,
): Promise<ReturnType<typeof createChatModel>> {
  const chatResolution = resolveChatModel(persona.chatModel, connections)
  // Background work (summaries, memory extraction) runs on the cheap memory model (spec 14),
  // falling back to the chat model when none is chosen.
  const resolution = persona.memoryModel ? resolveChatModel(persona.memoryModel, connections) : chatResolution
  if (resolution.status !== 'ready') throw new Error('No usable background model.')
  const { connection, modelId } = resolution
  const apiKey = await readApiKey(connection)
  return createChatModel({ provider: connection.provider, baseUrl: connection.baseUrl, apiKey, modelId })
}

/**
 * The summary and memory passes (specs 11, 14). Runs after a landed reply (summary + memory)
 * or as the on-chat-open catch-up for a pass missed when a tab closed (memory only). The
 * pass lock stops two devices running the same pass at once; failures back off for a few
 * messages instead of retrying every turn.
 */
export async function backgroundPasses(
  params: ReplyParams & { messages: ReadonlyArray<Message> },
  options: { summary?: boolean } = {},
): Promise<void> {
  const { user, chat, persona, connections, readApiKey, messages } = params
  if (passStateFor(chat.id).running) return
  if (options.summary !== false) {
    const summary = await getSummary(chat.id).catch(() => null)
    const plan = planSummary({ upToMessageId: summary?.upToMessageId ?? null, messages })
    if (plan) {
      try {
        const model = await buildMemoryModel(persona, connections, readApiKey)
        const text = await summarizeChat({ model, previousSummary: summary?.text, messages: plan.chunk })
        await saveSummary({
          userId: user.$id,
          chatId: chat.id,
          upToMessageId: plan.upToMessageId,
          text,
          previous: summary ?? null,
        })
      } catch {
        // Silent by design (spec 11): the cursor only moves after a successful save.
      }
    }
  }
  const state = passStateFor(chat.id)
  if (state.running) return
  const cursor = memoryCursors.get(chat.id) ?? chat.memoryCursor
  const plan = planMemoryPass({
    cursor,
    messages,
    failedAtCount: state.failedAtCount,
    lockUntil: chat.memoryLockUntil,
  })
  if (!plan) return
  state.running = true
  try {
    await setChatMemoryFields(chat.id, {
      memoryLockUntil: new Date(Date.now() + MEMORY_LOCK_MINUTES * 60_000).toISOString(),
    })
    const known = await listPersonaMemories(user.$id, persona.id)
    const knownAll = [...known.user, ...known.persona]
    const model = await buildMemoryModel(persona, connections, readApiKey)
    const ops = await extractMemories({ model, existing: knownAll, messages: plan.chunk })
    await applyMemoryOps({ userId: user.$id, personaId: persona.id, chatId: chat.id, ops, existing: knownAll })
    await setChatMemoryFields(chat.id, { memoryCursor: plan.upToMessageId, memoryLockUntil: null })
    memoryCursors.set(chat.id, plan.upToMessageId)
    await convergeEmbeddings({ memories: knownAll, persona, connections, readApiKey, cap: 8 }).catch(() => {})
  } catch {
    state.failedAtCount = messages.length
    await setChatMemoryFields(chat.id, { memoryLockUntil: null }).catch(() => {})
  } finally {
    state.running = false
  }
}

/**
 * The catch-up sweep (spec 40): answers every chat whose last stored message is an
 * unanswered user message past the lateness threshold — the persona completes what it owes
 * without the user visiting the chat. One chat at a time; replies notify like any other
 * (spec 41). Best effort: a failure leaves the thread for the next open.
 */
export async function sweepReplies(params: { user: AppUser; readApiKey: ReadApiKey }): Promise<void> {
  if (sweeping || typeof window === 'undefined') return
  sweeping = true
  try {
    const [chats, personas, connections] = await Promise.all([listChats(), listPersonas(), listConnections()])
    const targets = selectSweepTargets(await findSweepCandidates(chats), personas)
    for (const target of targets) {
      // A reply already running for the chat (the user just opened it) wins; never cut it short.
      if (inflight.has(target.chat.id)) continue
      const persona = personas.find((candidate) => candidate.id === target.personaId)
      if (!persona) continue
      try {
        const history = await listMessages(target.chat.id)
        await reply({
          user: params.user,
          chat: target.chat,
          persona,
          connections,
          readApiKey: params.readApiKey,
          history,
          lateByMs: target.lateByMs,
        })
      } catch {
        // Skip this chat and keep sweeping.
      }
    }
  } catch {
    // The next app open tries again.
  } finally {
    sweeping = false
  }
}
