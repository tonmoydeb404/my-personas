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
  FieldGroup,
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
  useProfile,
  useRememberModel,
  useVault,
} from '#/data'
import { describeChatError } from '#/lib/chat'
import { DraftParseError, generatePersonaCard } from '#/lib/personas'
import type { PersonaDraft } from '#/lib/personas'
import { createChatModel, PROVIDERS } from '#/lib/providers'
import { ModelPicker } from './model-picker'

/**
 * Cap on the idea box (raised from 2000 on owner request, 2026-11-29): generous enough to
 * paste a full character description or an existing card to revise, while still bounding
 * the request — the draft only needs the idea, not an essay.
 */
const IDEA_LIMIT = 8000

/**
 * The "Draft with AI" card on the new-persona and edit-persona pages (spec 20, revised by
 * spec 25): describe a persona — or a change to the draft already in the fields below — and
 * a model of the user's choice fills the form's name, tagline, persona card and voice
 * samples (spec 32) for review.
 * The current fields always travel along as the existing draft, so short change requests
 * like "make him older" work without retyping the persona. The drafting model is picked
 * here, inside the card, is independent of the persona's own model slots, and the card
 * remembers the last one used (profile settings, spec 25). Nothing saves to Appwrite as a
 * persona — the user reviews and saves as usual.
 *
 * @param hasFields - true when the form fields hold anything the user typed, so applying a
 *   draft asks before overwriting.
 * @param current - the draft the fields currently hold, or `null` when they are empty;
 *   sent to the model so the idea can be a change request.
 */
export function PersonaGenerator(props: {
  hasFields: boolean
  current: PersonaDraft | null
  onDraft: (draft: PersonaDraft) => void
}) {
  const id = useId()
  const { data: connections = [] } = useConnections()
  const { data: profile } = useProfile()
  const rememberModel = useRememberModel()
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

  // Prefill the drafting picker with the last model used in this card (spec 25) once the
  // connections and profile settings are in — but never over a choice the user already made,
  // and only when the remembered connection still exists (a stale id must not pair with a
  // fallback connection).
  useEffect(() => {
    const last = profile?.lastModels.draft
    if (!last || connectionId || modelId) return
    if (!connections.some((c) => c.id === last.connectionId)) return
    setConnectionId(last.connectionId)
    setModelId(last.modelId)
  }, [connections, profile, connectionId, modelId])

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
      samples: value.samples,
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
        current: props.current,
        provider: activeConnection.provider,
        webSearch: webSupported && webSearch,
        signal: controller.signal,
      })
      // The model really ran, so this choice is "last used" even if the user cancels the
      // overwrite confirm below (spec 25).
      rememberModel.mutate({
        section: 'draft',
        model: { connectionId: activeConnection.id, modelId: modelId.trim() },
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
          {props.current
            ? 'Describe a change and the model rewrites the fields below, building on what is there.'
            : 'Describe the persona and a model fills in the fields below for you to review.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor={`${id}-idea`} className="sr-only">
            Describe the persona or the change
          </FieldLabel>
          <Textarea
            id={`${id}-idea`}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            rows={3}
            className="resize-y bg-background leading-relaxed"
            maxLength={IDEA_LIMIT}
            placeholder={
              props.current
                ? 'Make him older and more sarcastic… or name another person to start over.'
                : 'A gruff but caring personal trainer… or the name of a real person, like a celebrity.'
            }
          />
        </Field>

        {connections.length === 0 ? (
          <FieldDescription>
            No provider connections yet — add one under Settings to draft with
            AI.
          </FieldDescription>
        ) : (
          <FieldGroup className="gap-4 @2xl:grid @2xl:grid-cols-2 @2xl:items-start">
            <ModelPicker
              id={`${id}-draft`}
              label="Drafting model"
              connections={connections}
              connectionId={connectionId}
              onConnectionIdChange={setConnectionId}
              modelId={modelId}
              onModelIdChange={setModelId}
              noneLabel="No model"
              noneDescription="Pick a model to draft with."
            />
          </FieldGroup>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Field orientation="horizontal" className="w-auto">
            <Checkbox
              id={`${id}-web`}
              checked={webSearch}
              onCheckedChange={(v) => setWebSearch(v === true)}
              disabled={!webSupported}
            />
            <FieldLabel
              htmlFor={`${id}-web`}
              className="w-max flex-none! whitespace-nowrap"
            >
              Search the web
            </FieldLabel>
            <FieldDescription className="basis-full">
              {webSupported
                ? `Current facts through ${provider.name} — good for real people.`
                : activeConnection
                  ? `Not available on ${provider?.name ?? 'this provider'}; the model’s own knowledge is used.`
                  : 'Depends on the provider you connect.'}
            </FieldDescription>
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            {applied ? (
              <FieldDescription>
                Draft applied — tweak it below.
              </FieldDescription>
            ) : (
              blockedHint && <FieldDescription>{blockedHint}</FieldDescription>
            )}
            <Button
              type="button"
              disabled={!canDraft}
              onClick={() => void handleDraft()}
            >
              {drafting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              {drafting ? 'Drafting…' : 'Draft persona'}
            </Button>
          </div>
        </div>
        <FieldError>{error}</FieldError>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apply the new draft?</AlertDialogTitle>
              <AlertDialogDescription>
                It replaces the name, tagline, persona card and voice samples
                below.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep current</AlertDialogCancel>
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
