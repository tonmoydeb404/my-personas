import { embedMany } from 'ai'
import type { RefObject } from 'react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  CheckCheckIcon,
  CheckIcon,
  ChevronLeftIcon,
  CopyIcon,
  CornerUpLeftIcon,
  EllipsisVerticalIcon,
  InfoIcon,
  MicIcon,
  PaperclipIcon,
  SendHorizontalIcon,
  SmileIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import {
  Alert,
  AlertDescription,
  Bubble,
  BubbleContent,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
  Marker,
  MarkerContent,
  Message,
  MessageContent,
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  PersonaAvatar,
  Skeleton,
  useMessageScroller,
} from '#/components'
import {
  MEMORY_LOCK_MINUTES,
  applyMemoryOps,
  listPersonaMemories,
  planMemoryPass,
  planSummary,
  resolveChatModel,
  saveMemoryEmbedding,
  setChatMemoryFields,
  touchMemories,
  useApiKeyReader,
  useAppendMessage,
  useChatMemories,
  useChatSummary,
  useConnections,
  useCurrentUser,
  useMessages,
  usePersonaMemories,
  useProfile,
  useRefreshStyleCard,
  useSaveSummary,
  useStyleCard,
  useVault,
} from '#/data'
import type { Chat, ChatModelResolution, Memory, Message as ChatMessage, Persona } from '#/data'
import { formatDayLabel, formatMessageTime } from '#/lib'
import { assembleContext, describeChatError, readDelayMs, streamBubbles, summarizeChat, typingDelayMs } from '#/lib/chat'
import type { ChatError } from '#/lib/chat'
import {
  embedderLoaded,
  embedTexts,
  extractMemories,
  LOCAL_EMBEDDING_MODEL_ID,
  pickStaleForEmbedding,
  renderMemoryLines,
  renderRelationshipLine,
  renderStyleLine,
  retrieveMemories,
  MEMORY_TOP_K,
} from '#/lib/memory'
import { contextWindowFor, createChatModel, createEmbeddingModel, estimateCost, formatCost, PROVIDERS, shouldAnswerLate } from '#/lib/providers'
import { ChatMenu } from './chat-menu'
import { ReplyNotice } from './reply-notice'
import { SessionDetails } from './session-details'
import { SetupNotice } from './setup-notice'

/** A reply gesture activates past this horizontal drag (px); below it the bubble springs back. */
const SWIPE_REPLY_PX = 64

/** Waits `ms`, but rejects with an AbortError as soon as `signal` aborts (for example on leaving the chat). */
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })

/**
 * Pacing delays (reading beat, typing delay) collapse to zero under reduced motion
 * (architecture section 10, spec 35): bubbles then appear as soon as they stream.
 */
const pacingDelay = (ms: number) =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms

/**
 * Hands the scroller primitive's controls up to Conversation, which renders the provider itself
 * and therefore cannot call the hook directly (spec 30). Renders nothing.
 */
function ScrollerControls({
  controlsRef,
}: {
  controlsRef: RefObject<ReturnType<typeof useMessageScroller> | null>
}) {
  const scroller = useMessageScroller()
  useEffect(() => {
    controlsRef.current = scroller
  }, [controlsRef, scroller])
  return null
}

const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString()

/**
 * One chat: header, message thread and composer. Messages come from Appwrite and update live.
 *
 * Sending (spec 08): the user's message is stored first, then the reply is streamed from the
 * persona's model, split into bubbles, and each bubble is shown after a typing delay and stored.
 * Context is assembled within the model's budget with the rolling summary (spec 11), usage is
 * recorded on the last bubble, and a background pass folds old messages into the summary.
 * The thread is the shadcn chat primitives (spec 10).
 */
export function Conversation({ persona, chat }: { persona: Persona; chat: Chat }) {
  const user = useCurrentUser()
  const { data: messages = [], isPending, isError } = useMessages(chat.id)
  const { data: summaryRow } = useChatSummary(chat.id)
  const { data: personaMemoriesData } = usePersonaMemories(persona.id)
  const { data: chatMemoriesData } = useChatMemories(chat.id)
  const { data: profile } = useProfile()
  const { data: styleCard } = useStyleCard(persona.id)
  const refreshStyleCard = useRefreshStyleCard(persona.id)
  const { data: connections = [], isPending: connectionsPending } = useConnections()
  const vault = useVault()
  const readApiKey = useApiKeyReader()
  const append = useAppendMessage(chat)
  const saveSummary = useSaveSummary(chat.id)
  const resolution = resolveChatModel(persona.chatModel, connections)
  // Background work (summaries, memory extraction) runs on the cheap memory model (spec 14),
  // falling back to the chat model when none is chosen.
  const memoryResolution: ChatModelResolution = persona.memoryModel
    ? resolveChatModel(persona.memoryModel, connections)
    : resolution
  // Typing indicator ownership (spec 35): the sequence number of the reply that turned it on,
  // so an aborted reply's cleanup cannot hide the indicator of the reply that replaced it.
  const [typingSeq, setTypingSeq] = useState<number | null>(null)
  const typing = typingSeq !== null
  const replySeqRef = useRef(0)
  const inflightRef = useRef<Promise<void> | null>(null)
  const [draft, setDraft] = useState('')
  const [sendFailed, setSendFailed] = useState(false)
  const [replyError, setReplyError] = useState<ChatError | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const memoryRunningRef = useRef(false)
  const memoryFailedAtRef = useRef<number | null>(null)
  const catchUpRanRef = useRef(false)
  // Reply-to (spec 19): set from a bubble's menu or swipe, shown above the composer, cleared on send.
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  // Scroller controls (spec 30): lets send() re-pin the thread to the bottom (see ScrollerControls).
  const scrollerRef = useRef<ReturnType<typeof useMessageScroller> | null>(null)
  const [drag, setDrag] = useState<{ id: string; offset: number } | null>(null)
  const dragStartRef = useRef<{ id: string; x: number; y: number; active: boolean } | null>(null)
  // Tapping a quoted message scrolls to the original and flashes it (spec 19).
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const highlightTimerRef = useRef<number | null>(null)

  const jumpToQuoted = (id: string | null | undefined) => {
    if (!id) return
    const el = document.querySelector(`[data-message-id="${id}"]`)
    if (!el) return // the quoted message aged out of the loaded page
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightId(id)
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = window.setTimeout(() => setHighlightId(null), 1600)
  }

  // Leaving the chat cancels any reply still being generated.
  useEffect(() => () => abortRef.current?.abort(), [])

  const canReply = resolution.status === 'ready' && vault.status === 'unlocked'

  /** Decrypts the background-work key and builds its model, or throws (callers handle it). */
  const buildMemoryModel = async () => {
    if (memoryResolution.status !== 'ready') throw new Error('No usable background model.')
    const { connection, modelId } = memoryResolution
    const apiKey = await readApiKey(connection)
    return createChatModel({
      provider: connection.provider,
      baseUrl: connection.baseUrl,
      apiKey,
      modelId,
    })
  }

  /**
   * Embeds texts with the persona's embedding slot (spec 18): a provider model through the
   * connection, or the in-browser embedder by default. `null` means "not available this time".
   */
  const embedFor = async (
    texts: ReadonlyArray<string>,
  ): Promise<{ vectors: Array<Array<number>>; id: string } | null> => {
    if (texts.length === 0) return null
    if (persona.embeddingModel) {
      const embedResolution = resolveChatModel(persona.embeddingModel, connections)
      if (embedResolution.status !== 'ready') return null
      try {
        const apiKey = await readApiKey(embedResolution.connection)
        const model = createEmbeddingModel({
          provider: embedResolution.connection.provider,
          baseUrl: embedResolution.connection.baseUrl,
          apiKey,
          modelId: embedResolution.modelId,
        })
        const { embeddings } = await embedMany({ model, values: [...texts] })
        return { vectors: embeddings, id: `conn:${embedResolution.connection.id}:${embedResolution.modelId}` }
      } catch {
        return null
      }
    }
    const vectors = await embedTexts(texts)
    return vectors ? { vectors, id: LOCAL_EMBEDDING_MODEL_ID } : null
  }

  /** The active embedder's id — vectors from a different maker are ignored by scoring (spec 18). */
  const embedderId = persona.embeddingModel
    ? `conn:${persona.embeddingModel.connectionId}:${persona.embeddingModel.modelId}`
    : LOCAL_EMBEDDING_MODEL_ID

  /**
   * Converges embeddings lazily (spec 18): embeds up to `cap` memories that lack a current
   * vector and stores them. A model switch just retargets this loop; mismatches are ignored
   * by scoring until redone.
   */
  const convergeEmbeddings = async (memories: ReadonlyArray<Memory>, cap: number) => {
    const stale = pickStaleForEmbedding(memories, embedderId, cap)
    if (stale.length === 0) return
    const result = await embedFor(stale.map((m) => m.text))
    if (!result || result.vectors.length !== stale.length) return
    await Promise.all(stale.map((m, i) => saveMemoryEmbedding(m.id, result.vectors[i], result.id)))
  }

  /**
   * Folds the oldest messages into the rolling summary (spec 11), on the cheap model (spec 14).
   * Best-effort: a failure is silent here and the next pass after the trigger retries, since
   * the cursor never advanced.
   */
  const runSummaryPass = async (allMessages: Array<ChatMessage>) => {
    if (memoryResolution.status !== 'ready') return
    const plan = planSummary({
      upToMessageId: summaryRow?.upToMessageId ?? null,
      messages: allMessages,
    })
    if (!plan) return
    try {
      const model = await buildMemoryModel()
      const text = await summarizeChat({
        model,
        previousSummary: summaryRow?.text,
        messages: plan.chunk,
      })
      await saveSummary.mutateAsync({
        upToMessageId: plan.upToMessageId,
        text,
        previous: summaryRow ?? null,
      })
    } catch {
      // Silent by design (spec 11): the cursor only moves after a successful save.
    }
  }

  /**
   * The memory pass (spec 14): extracts facts from messages since the cursor and applies the
   * ops. Locks the chat row so a second device skips the same work; on failure it backs off
   * for a few messages instead of retrying every turn (spec 11's live finding).
   */
  const runMemoryPass = async (allMessages: Array<ChatMessage>) => {
    if (memoryRunningRef.current || memoryResolution.status !== 'ready') return
    const plan = planMemoryPass({
      cursor: chat.memoryCursor,
      messages: allMessages,
      failedAtCount: memoryFailedAtRef.current,
      lockUntil: chat.memoryLockUntil,
    })
    if (!plan) return
    memoryRunningRef.current = true
    try {
      await setChatMemoryFields(chat.id, {
        memoryLockUntil: new Date(Date.now() + MEMORY_LOCK_MINUTES * 60_000).toISOString(),
      })
      const known = await listPersonaMemories(user.$id, persona.id)
      const knownAll = [...known.user, ...known.persona]
      const model = await buildMemoryModel()
      const ops = await extractMemories({ model, existing: knownAll, messages: plan.chunk })
      await applyMemoryOps({ userId: user.$id, personaId: persona.id, chatId: chat.id, ops, existing: knownAll })
      await setChatMemoryFields(chat.id, { memoryCursor: plan.upToMessageId, memoryLockUntil: null })
      await convergeEmbeddings(knownAll, 8).catch(() => {})
    } catch {
      memoryFailedAtRef.current = allMessages.length
      await setChatMemoryFields(chat.id, { memoryLockUntil: null }).catch(() => {})
    } finally {
      memoryRunningRef.current = false
    }
  }

  // Catch-up on open: a pass may have been missed when a tab closed (architecture section 11).
  useEffect(() => {
    if (catchUpRanRef.current || isPending || messages.length === 0) return
    catchUpRanRef.current = true
    void runMemoryPass(messages).catch(() => {})
  }, [isPending, messages])

  // Lazy proactivity (spec 19): when the last message is an unanswered user message from a while
  // ago, the persona completes its reply — the tab-closed-mid-conversation gap, nothing invented.
  const proactiveRanRef = useRef(false)
  useEffect(() => {
    if (proactiveRanRef.current || isPending || messages.length === 0 || !canReply) return
    const last = messages.at(-1)
    if (!shouldAnswerLate(last)) return
    proactiveRanRef.current = true
    // The persona is told how late it is (spec 33), so it can say "just saw this" the way a person would.
    const lateByMs = last ? Date.now() - new Date(last.createdAt).getTime() : 0
    void generateReply(messages, { lateByMs }).catch(() => {})
  }, [isPending, messages, canReply])

  // Embedding convergence on open (spec 18): a few stale memories per visit, then it rests.
  const embedConvergedRef = useRef(false)
  useEffect(() => {
    if (embedConvergedRef.current || !personaMemoriesData) return
    embedConvergedRef.current = true
    const known = [...personaMemoriesData.user, ...personaMemoriesData.persona]
    void convergeEmbeddings(known, 6).catch(() => {})
  }, [personaMemoriesData])

  // Re-measure the style card once per chat open (spec 15); it shifts slowly by design.
  const styleRefreshedRef = useRef(false)
  useEffect(() => {
    if (styleRefreshedRef.current) return
    styleRefreshedRef.current = true
    void refreshStyleCard.mutateAsync().catch(() => {})
  }, [refreshStyleCard])

  /**
   * The thread as the context builder wants it (spec 33): ids let it skip chat memories that
   * duplicate visible messages, timestamps feed the gap line, and a reply-to quote travels as
   * text so the model answers the message the user actually pointed at (spec 19 stored it,
   * but never sent it).
   */
  const toHistory = (thread: Array<ChatMessage>) => {
    const byId = new Map(thread.map((m) => [m.id, m]))
    return thread.map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      createdAt: m.createdAt,
      replyTo: m.replyToId ? (byId.get(m.replyToId)?.text ?? null) : null,
    }))
  }

  /**
   * Asks the persona's model to answer `history` and shows the reply bubble by bubble.
   * `lateByMs` is set on the proactivity path (spec 19) so the clock layer can say how late.
   */
  const runReply = async (history: Array<ChatMessage>, options: { lateByMs?: number } = {}) => {
    if (resolution.status !== 'ready') return
    const { connection, modelId } = resolution
    // Name the connection the way the user did in Settings, so errors are clear when they have several.
    const providerName = connection.label.trim() || PROVIDERS[connection.provider].name
    const controller = new AbortController()
    abortRef.current = controller
    setReplyError(null)
    // Presence beats (spec 35): the request starts now, but the indicator waits a reading beat
    // scaled to the user's message; abort cancels the beat along with everything else.
    const seq = ++replySeqRef.current
    const latestUserText = [...history].reverse().find((m) => m.role === 'user')?.text ?? ''
    void wait(pacingDelay(readDelayMs(latestUserText)), controller.signal)
      .then(() => setTypingSeq(seq))
      .catch(() => {})
    let cutShort = false
    const appended: Array<ChatMessage> = []
    try {
      const apiKey = await readApiKey(connection)
      const model = createChatModel({
        provider: connection.provider,
        baseUrl: connection.baseUrl,
        apiKey,
        modelId,
      })
      // Memory layers: rank what is stored against what the user just said (spec 14), with the
      // semantic boost when the embedder is already loaded (spec 18) — never blocking a reply
      // on a model download; the open-open convergence warms it instead.
      const query = [...history].reverse().find((m) => m.role === 'user')?.text ?? ''
      const now = new Date()
      const memories = personaMemoriesData ?? { user: [], persona: [] }
      let queryEmbedding: Array<number> | null = null
      if (embedderLoaded()) {
        const embedded = await embedFor([query])
        queryEmbedding = embedded?.vectors[0] ?? null
      } else {
        void embedFor([query]).catch(() => {})
      }
      const userRanked = persona.isolated ? [] : retrieveMemories(memories.user, query, MEMORY_TOP_K.user, now, queryEmbedding, embedderId)
      const personaRanked = retrieveMemories(memories.persona, query, MEMORY_TOP_K.persona, now, queryEmbedding, embedderId)
      const chatRanked = retrieveMemories(chatMemoriesData ?? [], query, MEMORY_TOP_K.chat, now, queryEmbedding, embedderId)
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
        chatMemories: chatRanked.map((m) => ({ line: renderMemoryLines([m])[0], sources: m.sources })),
        styleLine: adaptationOn && styleCard ? renderStyleLine(styleCard.measured) : undefined,
        relationshipLine: adaptationOn && styleCard ? renderRelationshipLine(styleCard.relationship) : undefined,
        summary: summaryRow?.text,
        history: toHistory(history),
        contextWindow: contextWindowFor(connection.provider, modelId),
        lateByMs: options.lateByMs,
      })
      for await (const bubble of streamBubbles({
        model,
        system: assembled.system,
        messages: assembled.messages,
        signal: controller.signal,
        temperature: persona.temperature ?? undefined,
      })) {
        // A bubble is always preceded by the indicator, even when it beat the reading delay.
        setTypingSeq(seq)
        await wait(pacingDelay(typingDelayMs(bubble.text)), controller.signal)
        const stored = await append.mutateAsync({
          role: 'assistant',
          text: bubble.text,
          model: { connectionId: connection.id, modelId },
          usage: bubble.usage,
        })
        appended.push(stored)
      }
      if (appended.length === 0)
        setReplyError({
          kind: 'unknown',
          message: `${providerName} sent an empty reply.`,
        })
    } catch (error) {
      const described = describeChatError(error, providerName)
      if (described.kind !== 'aborted') setReplyError(described)
    } finally {
      cutShort = controller.signal.aborted
      // Ends a reading beat still pending (a reply that failed or finished fast), so it cannot
      // switch the indicator back on after this cleanup.
      controller.abort()
      if (abortRef.current === controller) abortRef.current = null
      setTypingSeq((current) => (current === seq ? null : current))
    }
    // Only when the reply landed and was not cut short (spec 35: the reply that replaced it
    // covers the whole thread): the background passes read the thread as it now stands.
    if (appended.length > 0 && !cutShort) {
      const thread = [...history, ...appended]
      await runSummaryPass(thread).catch(() => {})
      await runMemoryPass(thread).catch(() => {})
    }
  }

  /** Runs a reply and remembers its promise, so `send` can wait for an aborted one to settle (spec 35). */
  const generateReply = (history: Array<ChatMessage>, options: { lateByMs?: number } = {}) => {
    const run = runReply(history, options)
    inflightRef.current = run
    return run
  }

  const send = async () => {
    const text = draft.trim()
    if (!text || append.isPending || !canReply) return
    setDraft('')
    setSendFailed(false)
    const quoted = replyTo?.id
    setReplyTo(null)
    // Double-texting (spec 35): a message sent mid-reply cuts that reply short at its current
    // bubble; the new reply then answers the whole thread, bubbles already shown included.
    abortRef.current?.abort()
    await inflightRef.current
    let userMessage: ChatMessage
    try {
      userMessage = await append.mutateAsync({ role: 'user', text, replyToId: quoted })
    } catch {
      setDraft(text)
      if (quoted) setReplyTo(messages.find((m) => m.id === quoted) ?? null)
      setSendFailed(true)
      return
    }
    // WhatsApp behavior (spec 30): sending always re-pins the view to the bottom, even if the
    // user had scrolled up to read; scrollToEnd re-enters follow mode so the streamed reply
    // bubbles that follow stay pinned too.
    scrollerRef.current?.scrollToEnd()
    await generateReply([...messages, userMessage])
  }

  // Read ticks (spec 35): a user message is read once the persona answered after it, or is
  // reading/typing right now; until then it shows as delivered.
  let lastAssistantIndex = -1
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant') {
      lastAssistantIndex = i
      break
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <header className="flex h-[67px] shrink-0 items-center gap-3 border-b bg-background pr-3 pl-2 md:pr-5 md:pl-5">
          <Button asChild variant="ghost" size="icon" className="md:hidden">
            <Link to="/app/$personaId" params={{ personaId: persona.id }} aria-label="Back to chats">
              <ChevronLeftIcon />
            </Link>
          </Button>
          <PersonaAvatar name={persona.name} seed={persona.id} avatarId={persona.avatarId} size={41} />
          <div className="min-w-0">
            <div className="truncate text-lg font-medium tracking-[-0.008em]">{persona.name}</div>
            <div className="truncate text-[13px] text-muted-foreground">
              {typing ? <span className="text-brand">typing…</span> : chat.title}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Session details"
              aria-pressed={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
              className={cn(detailsOpen && 'bg-accent')}
            >
              <InfoIcon />
            </Button>
            <ChatMenu chat={chat} persona={persona} onShowDetails={() => setDetailsOpen(true)} />
          </div>
        </header>

        <div className="wallpaper min-h-0 flex-1">
          <MessageScrollerProvider autoScroll defaultScrollPosition="end">
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent className="justify-end gap-1 px-3 pt-6 pb-4 md:px-14">
                  <MessageScrollerItem>
                    <Marker className="justify-center">
                      <MarkerContent className="max-w-[505px] rounded-md bg-background px-5 py-3 text-center text-[15px] leading-[1.55] shadow-soft">
                        Replies are generated by {persona.name}, an AI persona running on your own API key. Some may be
                        inaccurate or unhelpful.
                      </MarkerContent>
                    </Marker>
                  </MessageScrollerItem>

                  {isPending && (
                    <MessageScrollerItem>
                      <div className="flex flex-col gap-2 pt-3" aria-label="Loading messages">
                        <Skeleton className="h-10 w-2/5 self-end rounded-xl" />
                        <Skeleton className="h-10 w-1/2 rounded-xl" />
                      </div>
                    </MessageScrollerItem>
                  )}
                  {isError && (
                    <MessageScrollerItem>
                      <Alert variant="destructive" className="mx-auto mt-3 max-w-[505px]">
                        <AlertDescription>Couldn’t load messages. Refresh to try again.</AlertDescription>
                      </Alert>
                    </MessageScrollerItem>
                  )}

                  {messages.map((msg, i) => {
                    const prev: ChatMessage | undefined = i > 0 ? messages[i - 1] : undefined
                    const newDay = !prev || !sameDay(prev.createdAt, msg.createdAt)
                    const startsRun = !prev || newDay || prev.role !== msg.role
                    const endsRun = i === messages.length - 1 || messages[i + 1].role !== msg.role
                    const out = msg.role === 'user'
                    const slash = out ? /^(\/\w+)(\s.*)?$/s.exec(msg.text) : null
                    const quoted = msg.replyToId ? messages.find((m) => m.id === msg.replyToId) : undefined
                    const costModel = msg.model?.modelId ?? (resolution.status === 'ready' ? resolution.modelId : '')
                    const cost =
                      endsRun && msg.role === 'assistant' ? estimateCost(msg.usage, costModel) : null
                    const dragging = drag?.id === msg.id
                    const dragOffset = dragging ? drag.offset : 0
                    return (
                      <Fragment key={msg.id}>
                        {newDay && (
                          <MessageScrollerItem className="mt-3">
                            <Marker className="justify-center">
                              <MarkerContent className="rounded-full bg-background px-3.5 py-1 shadow-soft">
                                {formatDayLabel(msg.createdAt)}
                              </MarkerContent>
                            </Marker>
                          </MessageScrollerItem>
                        )}
                        <MessageScrollerItem
                          messageId={msg.id}
                          // No scrollAnchor (spec 30): anchors switch the scroller into
                          // "anchored reading" mode, which pins the newest anchor near the top
                          // of the viewport instead of following to the end like WhatsApp.
                          data-message-id={msg.id}
                          className={cn(
                            'rounded-lg transition-colors duration-700',
                            startsRun && 'mt-2',
                            highlightId === msg.id && 'bg-brand/10 ring-1 ring-brand/40',
                          )}
                        >
                          <Message align={out ? 'end' : 'start'}>
                            <MessageContent>
                              <div
                                className={cn('group/msg relative flex w-full', out ? 'justify-end' : 'justify-start')}
                                style={dragging ? { transform: `translateX(${dragOffset}px)`, transition: 'none' } : undefined}
                                onPointerDown={(e) => {
                                  // Swipe-to-reply is a touch gesture on your own bubbles only (spec 19).
                                  if (!out || e.pointerType !== 'touch') return
                                  dragStartRef.current = { id: msg.id, x: e.clientX, y: e.clientY, active: true }
                                }}
                                onPointerMove={(e) => {
                                  const start = dragStartRef.current
                                  if (!start || start.id !== msg.id || !start.active) return
                                  if (Math.abs(e.clientY - start.y) > 24) {
                                    // Vertical intent: leave the gesture to the scroller.
                                    dragStartRef.current = null
                                    setDrag(null)
                                    return
                                  }
                                  const offset = Math.max(-96, Math.min(0, e.clientX - start.x))
                                  setDrag({ id: msg.id, offset })
                                }}
                                onPointerUp={(e) => {
                                  const start = dragStartRef.current
                                  dragStartRef.current = null
                                  setDrag(null)
                                  if (!start || start.id !== msg.id) return
                                  if (e.clientX - start.x <= -SWIPE_REPLY_PX) setReplyTo(msg)
                                }}
                                onPointerCancel={() => {
                                  dragStartRef.current = null
                                  setDrag(null)
                                }}
                              >
                                {dragging && dragOffset < -12 && (
                                  <CornerUpLeftIcon
                                    className="absolute top-1/2 left-1 -translate-y-1/2 text-brand"
                                    style={{ opacity: Math.min(1, -dragOffset / SWIPE_REPLY_PX) }}
                                    aria-hidden="true"
                                  />
                                )}
                                <Bubble
                                  variant={out ? 'tinted' : 'outline'}
                                  align={out ? 'end' : 'start'}
                                  className="max-w-[85%] md:max-w-[62%]"
                                >
                                  {quoted && (
                                    <button
                                      type="button"
                                      onClick={() => jumpToQuoted(msg.replyToId)}
                                      title="Jump to the quoted message"
                                      className={cn(
                                        'mb-1 block w-full cursor-pointer rounded-md px-2 py-1 text-start transition-colors',
                                        out ? 'bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20' : 'bg-muted hover:bg-accent',
                                      )}
                                    >
                                      <div className="text-[12px] font-medium leading-tight text-brand-ink">
                                        {quoted.role === 'user' ? 'You' : persona.name}
                                      </div>
                                      <div className="line-clamp-1 text-[13px] leading-snug text-muted-foreground">
                                        {quoted.text}
                                      </div>
                                    </button>
                                  )}                                  <BubbleContent
                                    className={cn(
                                      'text-base shadow-soft',
                                      startsRun && (out ? 'rounded-tr-sm' : 'rounded-tl-sm'),
                                    )}
                                  >
                                    <span className="break-words whitespace-pre-wrap">
                                      {slash ? (
                                        <>
                                          <span className="font-medium text-brand-ink">{slash[1]}</span>
                                          {slash[2]}
                                        </>
                                      ) : (
                                        msg.text
                                      )}
                                    </span>
                                    <span className="ml-2 inline-flex items-center gap-1 align-[-2px] text-xs whitespace-nowrap text-muted-foreground">
                                      {formatMessageTime(msg.createdAt)}
                                      {out &&
                                        (i < lastAssistantIndex || typing ? (
                                          <CheckCheckIcon className="size-4 text-read" aria-hidden="true" />
                                        ) : (
                                          <CheckIcon className="size-4" aria-hidden="true" />
                                        ))}
                                    </span>
                                    {cost && (
                                      <span className="mt-1 block text-[11px] whitespace-nowrap text-muted-foreground">
                                        {cost.known
                                          ? `${msg.usage?.inputTokens} in · ${msg.usage?.outputTokens} out · ${formatCost(cost)}`
                                          : `${msg.usage?.inputTokens} in · ${msg.usage?.outputTokens} out`}
                                      </span>
                                    )}
                                  </BubbleContent>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Message actions: ${msg.text.slice(0, 30)}`}
                                        className={cn(
                                          'absolute top-1/2 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover/msg:opacity-100',
                                          // Parked in the empty gutter beside the bubble, never over the text.
                                          out ? '-left-9' : '-right-9',
                                        )}
                                      >
                                        <EllipsisVerticalIcon />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align={out ? 'end' : 'start'}>
                                      <DropdownMenuItem onSelect={() => setReplyTo(msg)}>
                                        <CornerUpLeftIcon data-icon="inline-start" /> Reply
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onSelect={() => void navigator.clipboard.writeText(msg.text).catch(() => {})}
                                      >
                                        <CopyIcon data-icon="inline-start" /> Copy
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </Bubble>
                              </div>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      </Fragment>
                    )
                  })}

                  {typing && (
                    <MessageScrollerItem className="mt-2">
                      <Message align="start">
                        <MessageContent>
                          <Bubble variant="outline" align="start">
                            <BubbleContent className="rounded-tl-sm text-base shadow-soft">
                              <span className="shimmer" role="status">
                                typing…
                              </span>
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  )}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
              <ScrollerControls controlsRef={scrollerRef} />
            </MessageScroller>
          </MessageScrollerProvider>
        </div>

        <div className="wallpaper shrink-0 px-4 pt-2 pb-3">
          {!connectionsPending && resolution.status !== 'ready' && (
            <SetupNotice resolution={resolution} personaName={persona.name} />
          )}
          {resolution.status === 'ready' && vault.status !== 'unlocked' && (
            <p role="status" className="mt-0 mb-2 text-center text-[13.5px] text-muted-foreground">
              Unlock your key vault to chat.
            </p>
          )}
          {replyError && <ReplyNotice error={replyError} onRetry={() => void generateReply(messages)} />}
          {sendFailed && (
            <Alert variant="destructive" className="mx-auto mb-2 max-w-[640px]">
              <AlertDescription>Couldn’t send that. Your message is back in the box. Try again.</AlertDescription>
            </Alert>
          )}
          {replyTo && (
            <div className="mx-auto mb-1 flex max-w-[640px] items-center gap-2 rounded-lg bg-background px-3 py-1.5 text-[13px] shadow-soft">
              <CornerUpLeftIcon className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{replyTo.text}</span>
              <Button variant="ghost" size="icon-sm" aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
                <XIcon />
              </Button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void send()
            }}
          >
            <InputGroup className="h-auto min-h-[54px] rounded-[27px] bg-background shadow-soft">
              {/* Emoji and attach do nothing yet, so phones (where width is scarce) do not show them. */}
              <InputGroupAddon className="self-end py-0 pb-[11px] pointer-coarse:pb-[7px] max-sm:hidden">
                <InputGroupButton variant="ghost" size="icon-sm" aria-label="Emoji" className="rounded-full">
                  <SmileIcon />
                </InputGroupButton>
                <InputGroupButton variant="ghost" size="icon-sm" aria-label="Attach" className="rounded-full">
                  <PaperclipIcon />
                </InputGroupButton>
              </InputGroupAddon>
              <InputGroupTextarea
                name="message"
                rows={1}
                autoComplete="off"
                autoCapitalize="sentences"
                aria-label="Message"
                value={draft}
                disabled={!canReply}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  // A hardware keyboard sends on Enter (Shift+Enter adds a line). On a touch screen Enter is
                  // a newline and the send button sends, as in other chat apps (spec 16).
                  if (e.key !== 'Enter' || e.shiftKey) return
                  if (window.matchMedia('(pointer: coarse)').matches) return
                  e.preventDefault()
                  // IME-safe (modern-web-guidance `ime-safe-enter-submit`): the Enter that confirms a composition
                  // must not send. Safari reports it after `isComposing` has reset, but with keyCode 229.
                  if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
                  void send()
                }}
                placeholder={canReply || connectionsPending ? 'Write a message…' : 'Set up a model to start chatting…'}
                className="max-h-36 min-h-0 px-4 py-[15px] text-[17px] leading-6 max-sm:pl-5"
              />
              <InputGroupAddon align="inline-end" className="self-end py-0 pb-[11px] pointer-coarse:pb-[7px]">
                {draft.trim() ? (
                  <InputGroupButton type="submit" variant="default" size="icon-sm" aria-label="Send" className="rounded-full">
                    <SendHorizontalIcon />
                  </InputGroupButton>
                ) : (
                  <InputGroupButton variant="ghost" size="icon-sm" aria-label="Voice message" className="rounded-full">
                    <MicIcon />
                  </InputGroupButton>
                )}
              </InputGroupAddon>
          </InputGroup>
          </form>
        </div>
      </section>
      {detailsOpen && (
        <SessionDetails
          persona={persona}
          chat={chat}
          messages={messages}
          resolution={resolution}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </div>
  )
}
