import { useEffect, useId, useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Checkbox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Spinner,
  Textarea,
} from '#/components'
import { PERSONA_LIMITS, useApiKeyReader, useVault } from '#/data'
import type { Connection } from '#/data'
import { describeChatError } from '#/lib/chat'
import { DraftParseError, generatePersonaCard } from '#/lib/personas'
import type { PersonaDraft } from '#/lib/personas'
import { createChatModel, PROVIDERS } from '#/lib/providers'

/** The idea box never needs more than this; the draft only needs a sentence or two. */
const IDEA_LIMIT = 2000

/**
 * The "Draft with AI" section of the new-persona page (spec 20): describe a persona in a
 * sentence and the model fills the form's name, tagline and persona card for review. Runs on
 * the form's chosen connection and model, which are passed in; nothing saves to Appwrite here.
 *
 * Rendered only for creation — the edit modal reuses `PersonaFields` without it.
 *
 * @param hasFields - true when the form fields hold anything the user typed, so applying a
 *   draft asks before overwriting.
 */
export function PersonaGenerator(props: {
  connection: Connection | undefined
  modelId: string
  hasFields: boolean
  onDraft: (draft: PersonaDraft) => void
}) {
  const id = useId()
  const [idea, setIdea] = useState('')
  const [webSearch, setWebSearch] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(false)
  const [draft, setDraft] = useState<PersonaDraft | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { status } = useVault()
  const readApiKey = useApiKeyReader()
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const connection = props.connection
  const provider = connection ? PROVIDERS[connection.provider] : null
  const webSupported = provider?.webSearch === true
  const modelChosen = props.modelId.trim() !== ''
  const canDraft = Boolean(
    connection &&
    modelChosen &&
    idea.trim() &&
    status === 'unlocked' &&
    !drafting,
  )
  const blockedHint = !connection
    ? 'Needs a provider connection — add one in Settings.'
    : !modelChosen
      ? 'Choose a model below, then draft.'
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
    if (!connection) return
    const controller = new AbortController()
    abortRef.current = controller
    setDrafting(true)
    setError(null)
    setApplied(false)
    try {
      const apiKey = await readApiKey(connection)
      const model = createChatModel({
        provider: connection.provider,
        baseUrl: connection.baseUrl,
        apiKey,
        modelId: props.modelId.trim(),
      })
      const next = await generatePersonaCard({
        model,
        idea: idea.trim(),
        provider: connection.provider,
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
    <FieldSet>
      <FieldLegend variant="label">Draft with AI</FieldLegend>
      <Field>
        <FieldLabel htmlFor={`${id}-idea`}>Describe the persona</FieldLabel>
        <Textarea
          id={`${id}-idea`}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          rows={3}
          className="resize-y leading-relaxed"
          maxLength={IDEA_LIMIT}
          placeholder={
            'A gruff but caring personal trainer… or the name of a real person, like a celebrity.'
          }
        />
        <FieldDescription>
          One line is enough. The draft fills the fields below for you to
          review.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-web`} className="flex items-center gap-3">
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
            : connection
              ? `${provider?.name ?? 'This provider'} doesn’t support web search. The draft uses what the model already knows, which suits famous people best.`
              : 'Web search depends on the provider you connect below.'}
        </FieldDescription>
      </Field>
      <Button
        type="button"
        variant="outline"
        disabled={!canDraft}
        onClick={() => void handleDraft()}
        className="self-start"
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
    </FieldSet>
  )
}
