import { PencilIcon, XIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, PersonaAvatar, Separator } from '#/components'
import { useEditPersona } from '#/features/personas'
import { RememberPanel } from '#/features/memory'
import { renderRelationshipLine, renderStyleLine } from '#/lib/memory'
import { estimateCost, formatCost, PROVIDERS } from '#/lib/providers'
import type { CostEstimate } from '#/lib/providers'
import { useChatSummary, useProfile, useSetAdaptationOff, useStyleCard } from '#/data'
import type { Chat, ChatModelResolution, Message, Persona } from '#/data'

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const numberFormat = new Intl.NumberFormat()

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="m-0 text-[15px] break-words">{children}</dd>
    </div>
  )
}

/** Sums the token usage the provider reported on assistant replies (spec 11); `null` when none was recorded. */
function totalUsage(messages: ReadonlyArray<Message>) {
  let input = 0
  let output = 0
  let seen = false
  for (const m of messages) {
    if (!m.usage) continue
    seen = true
    input += m.usage.inputTokens ?? 0
    output += m.usage.outputTokens ?? 0
  }
  return seen ? { input, output } : null
}

/**
 * Sums the estimated cost of every priced reply in the chat (spec 19); `null` when no reply
 * carried both a known price and full usage. Unpriced models simply don't add to the total.
 */
function totalCost(messages: ReadonlyArray<Message>): CostEstimate | null {
  let total = 0
  let known = false
  for (const m of messages) {
    const estimate = estimateCost(m.usage, m.model?.modelId ?? '')
    if (!estimate) continue
    known = true
    total += estimate.total
  }
  return known ? { input: 0, output: 0, total, known: true } : null
}

/** Strips the prompt-only meta sentences from the style line for display (spec 15). */
const displayStyle = (line: string) =>
  line.replace('Style notes: ', '').replace(' Mirror this naturally — do not mention it.', '')

/**
 * The session details side panel (spec 13): who the chat is with, which model answers, and how big
 * the conversation is. Inline beside the thread on desktop; covers the screen on phones.
 */
export function SessionDetails({
  persona,
  chat,
  messages,
  resolution,
  onClose,
}: {
  persona: Persona
  chat: Chat
  messages: ReadonlyArray<Message>
  resolution: ChatModelResolution
  onClose: () => void
}) {
  const editPersona = useEditPersona()
  const { data: summary } = useChatSummary(chat.id)
  const { data: profile } = useProfile()
  const setAdaptationOff = useSetAdaptationOff()
  const { data: styleCard } = useStyleCard(persona.id)
  const adaptationOff = (profile?.adaptationOff ?? []).includes(persona.id)
  const usage = totalUsage(messages)
  const chatCost = totalCost(messages)
  const first = messages.at(0)

  return (
    <aside
      aria-label="Session details"
      className="fixed inset-0 z-40 flex min-h-0 flex-col bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:static md:p-0 md:z-auto md:w-[340px] md:shrink-0 md:border-l lg:w-[380px]"
    >
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b pr-3 pl-5">
        <h2 className="m-0 text-lg font-medium tracking-[-0.008em]">Session details</h2>
        <Button variant="ghost" size="icon" className="ml-auto" aria-label="Close details" onClick={onClose}>
          <XIcon />
        </Button>
      </header>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <PersonaAvatar name={persona.name} seed={persona.id} avatarId={persona.avatarId} size={84} />
          <h3 className="m-0 text-xl font-medium">{persona.name}</h3>
          {persona.tagline && <p className="m-0 text-[15px] text-muted-foreground">{persona.tagline}</p>}
          <Button variant="outline" size="sm" className="mt-2" onClick={editPersona}>
            <PencilIcon data-icon="inline-start" /> Edit persona
          </Button>
        </div>

        <Separator className="my-5" />

        <dl className="m-0 divide-y divide-border">
          <Row label="Chat">{chat.title}</Row>
          <Row label="Model">
            {resolution.status === 'ready' ? (
              <>
                {resolution.modelId}
                <span className="block text-[13px] text-muted-foreground">
                  {resolution.connection.label.trim() || PROVIDERS[resolution.connection.provider].name}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Not set up yet</span>
            )}
          </Row>
          <Row label="Messages">{numberFormat.format(messages.length)}</Row>
          {first && <Row label="Started">{dateFormat.format(new Date(first.createdAt))}</Row>}
          <Row label="Last activity">{dateFormat.format(new Date(chat.lastMessageAt))}</Row>
          <Row label="Tokens used">
            {usage ? (
              <>
                {numberFormat.format(usage.input + usage.output)}
                <span className="block text-[13px] text-muted-foreground">
                  {numberFormat.format(usage.input)} in · {numberFormat.format(usage.output)} out
                  {chatCost ? ` · ${formatCost(chatCost)} this chat` : ''}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Not recorded</span>
            )}
          </Row>
          <Row label="Memory">
            {summary ? (
              <>
                Earlier messages are summarised
                <span className="mt-1 line-clamp-4 block text-[13px] text-muted-foreground">{summary.text}</span>
              </>
            ) : (
              <span className="text-muted-foreground">The whole chat is sent as is</span>
            )}
          </Row>
          <Row label="Adapts to you">
            {adaptationOff ? (
              <>Off for this persona</>
            ) : styleCard && styleCard.measured.sample > 0 ? (
              <>
                {displayStyle(renderStyleLine(styleCard.measured))}
                <span className="mt-1 block text-[13px] text-muted-foreground">
                  {renderRelationshipLine(styleCard.relationship)}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Not enough messages yet</span>
            )}
            <span className="mt-1 block">
              <Button
                variant="ghost"
                size="sm"
                disabled={setAdaptationOff.isPending}
                onClick={() => void setAdaptationOff.mutateAsync({ personaId: persona.id, off: !adaptationOff }).catch(() => {})}
              >
                {adaptationOff ? 'Turn on' : 'Turn off'}
              </Button>
            </span>
          </Row>
        </dl>

        <Separator className="my-5" />

        <section aria-label="What I remember">
          <h3 className="m-0 mb-3 text-[15px] font-medium">What I remember</h3>
          <RememberPanel persona={persona} chat={chat} />
        </section>
      </div>
    </aside>
  )
}
