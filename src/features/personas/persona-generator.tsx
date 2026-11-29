import { useEffect, useId, useRef, useState } from 'react'
import { SparklesIcon } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSet,
  FieldLegend,
  Spinner,
  Textarea,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components'
import {
  PERSONA_LIMITS,
  useApiKeyReader,
  useConnections,
  useVault,
} from '#/data'
import { describeChatError } from '#/lib/chat'
import { DraftParseError, generatePersonaCard } from '#/lib/personas'
import type { PersonaDraft } from '#/lib/personas'
import { createChatModel, PROVIDERS } from '#/lib/providers'
import { ModelPicker } from './model-picker'

/** The idea box never needs more than this; the draft only needs a sentence or two. */
const IDEA_LIMIT = 2000

/**
 * The "Draft with AI" card on the new-persona page (spec 20): describe a persona in a sentence
 * and a model of the user's choice fills the form's name, tagline and persona card for review.
 * The drafting model is picked here, inside the card, and is independent of the persona's own
 * model slots below. Nothing saves to Appwrite — the user reviews and saves as usual.
 *
 * Rendered only for creation — the edit modal reuses `PersonaFields` without it.
 *
 * @param hasFields - true when the form fields hold anything the user typed, so applying a
 *   draft asks before overwriting.
 */
export function PersonaGenerator(props: {
  hasFields: boolean
  onDraft: (draft: PersonaDraft) => void
}) {
  const id = useId()
  const { data: connections = [] } = useConnections()
  const [idea, setIdea] = useState('')
  const [webSearch, setWebSearch] = useState(false)
  const [connectionId, setConnectionId] = useState('')
  const [modelId, setModelId] = useState('')
  const [drafting, setDrafting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(false)
  const [draft, setDraft] = useState<PersonaDraft | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { status } = useVault()
  const readApiKey = useApiKeyReader()
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  // Falls back to the first connection when none is chosen (or the chosen one was deleted).
  const activeConnection =
    connections.find((c) => c.id === connectionId) ?? connections.at(0)
  const provider = activeConnection
    ? PROVIDERS[activeConnection.provider]
    : null
  const webSupported = provider?.webSearch === true
  const modelChosen = modelId.trim() !== ''
  const canDraft = Boolean(
    activeConnection &&
    modelChosen &&
    idea.trim() &&
    status === 'unlocked' &&
    !drafting,
  )
  const blockedHint = !activeConnection
    ? 'Needs a provider connection — add one in Settings.'
    : !modelChosen
      ? 'Choose a drafting model to start.'
      : status !== 'unlocked'
        ? 'Unlock your key vault first.'
        : null

  const applyDraft = (value: PersonaDraft) => {
    props.onDraft({
      name: value.name.slice(0, PERSONA_LIMITS.name),
      tagline: value.tagline.slice(0, PERSONA_LIMITS.tagline),
      systemPrompt: value.systemPrompt,
    })
    setApplied(true)
    setDraft(null)
  }

  const handleDraft = async () => {
    if (!activeConnection) return
    const controller = new AbortController()
    abortRef.current = controller
    setDrafting(true)
    setError(null)
    setApplied(false)
    try {
      const apiKey = await readApiKey(activeConnection)
      const model = createChatModel({
        provider: activeConnection.provider,
        baseUrl: activeConnection.baseUrl,
        apiKey,
        modelId: modelId.trim(),
      })
      const next = await generatePersonaCard({
        model,
        idea: idea.trim(),
        provider: activeConnection.provider,
        webSearch: webSupported && webSearch,
        signal: controller.signal,
      })
      if (props.hasFields) {
        setDraft(next)
        setConfirmOpen(true)
      } else {
        applyDraft(next)
      }
    } catch (cause) {
      if (cause instanceof DraftParseError) {
        setError(
          'The model didn’t return a usable draft. Try again, or write the card yourself.',
        )
      } else {
        setError(
          describeChatError(cause, provider?.name ?? 'your provider').message,
        )
      }
    } finally {
      setDrafting(false)
    }
  }

  return (
    <Card className="@container border-brand/30 bg-brand-soft/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SparklesIcon className="size-5 text-brand" aria-hidden />
          Draft with AI
        </CardTitle>
        <CardDescription className="text-pretty">
          Describe the persona and a model fills the fields below for you to
          review.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor={`${id}-idea`}>Describe the persona</FieldLabel>
          <Textarea
            id={`${id}-idea`}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            rows={2}
            className="resize-y leading-relaxed"
            maxLength={IDEA_LIMIT}
            placeholder={
              'A gruff but caring personal trainer… or the name of a real person, like a celebrity.'
            }
          />
          <FieldDescription>
            One line is enough — a real person or a known character works too.
          </FieldDescription>
        </Field>

        <div className="grid min-w-0 gap-4 @2xl:grid-cols-2 @2xl:items-start">
          <FieldSet>
            <FieldLegend variant="label">Web lookup</FieldLegend>
            <Field>
              <FieldLabel
                htmlFor={`${id}-web`}
                className="flex items-center gap-3"
              >
                <Checkbox
                  id={`${id}-web`}
                  checked={webSearch}
                  onCheckedChange={(v) => setWebSearch(v === true)}
                  disabled={!webSupported}
                />
                Search the web
              </FieldLabel>
              <FieldDescription>
                {webSupported
                  ? `Pulls current facts through ${provider.name} — worth it for real people or characters.`
                  : activeConnection
                    ? `${provider?.name ?? 'This provider'} doesn’t support web search. The draft uses what the model already knows, which suits famous people best.`
                    : 'Web search depends on the provider you connect below.'}
              </FieldDescription>
            </Field>
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">Drafting model</FieldLegend>
            {connections.length === 0 ? (
              <FieldDescription>
                No provider connections yet — add one under Settings to draft
                with AI.
              </FieldDescription>
            ) : (
              <ModelPicker
                id={`${id}-draft`}
                label="Model name"
                connections={connections}
                connectionId={connectionId}
                onConnectionIdChange={setConnectionId}
                modelId={modelId}
                onModelIdChange={setModelId}
                noneLabel="No model"
                noneDescription="Pick a model to draft with."
              />
            )}
          </FieldSet>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            type="button"
            disabled={!canDraft}
            onClick={() => void handleDraft()}
          >
            {drafting && <Spinner data-icon="inline-start" />}
            {drafting ? 'Drafting…' : 'Draft persona'}
          </Button>
          {blockedHint && <FieldDescription>{blockedHint}</FieldDescription>}
          {applied && (
            <FieldDescription>
              Draft applied below — tweak it before saving.
            </FieldDescription>
          )}
        </div>
        <FieldError>{error}</FieldError>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Replace what you typed?</AlertDialogTitle>
              <AlertDialogDescription>
                The draft overwrites the name, tagline and persona card below.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep mine</AlertDialogCancel>
              <AlertDialogAction onClick={() => draft && applyDraft(draft)}>
                Use draft
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  )
}
