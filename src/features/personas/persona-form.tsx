import { useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from '#/components'
import {
  DEFAULT_PERSONA_PROMPT,
  PERSONA_LIMITS,
  useConnectionModels,
  useConnections,
  useCreatePersona,
  useUpdatePersona,
} from '#/data'
import type { Connection, Persona } from '#/data'
import { PROVIDERS } from '#/lib/providers'
import type { PersonaDraft } from '#/lib/personas'
import { PersonaGenerator } from './persona-generator'

/** Select values must be non-empty strings; these stand for "no model" and "type my own". */
const NO_MODEL = '__none__'
const CUSTOM_MODEL = '__custom__'

/**
 * The create/edit fields and save button, with no page chrome, so the page and the edit modal
 * (spec 13) share one form. Pass `persona` to edit; omit it to create.
 * The "persona card" is the system prompt sent with every message (architecture section 9).
 *
 * @param onSaved - called with the saved persona; by default opens that persona's chats.
 */
export function PersonaFields({
  persona,
  onSaved,
  className,
  drafting,
}: {
  persona?: Persona
  onSaved?: (saved: Persona) => void
  className?: string
  /** Shows the "Draft with AI" section (spec 20); only the create page passes it. */
  drafting?: boolean
}) {
  const navigate = useNavigate()
  const create = useCreatePersona()
  const update = useUpdatePersona(persona?.id ?? '')
  const id = useId()
  const [name, setName] = useState(persona?.name ?? '')
  const [tagline, setTagline] = useState(persona?.tagline ?? '')
  const [systemPrompt, setSystemPrompt] = useState(
    persona?.systemPrompt ?? DEFAULT_PERSONA_PROMPT,
  )
  const { data: connections = [] } = useConnections()
  const [connectionId, setConnectionId] = useState(
    persona?.chatModel?.connectionId ?? '',
  )
  const [modelId, setModelId] = useState(persona?.chatModel?.modelId ?? '')
  const [memoryConnectionId, setMemoryConnectionId] = useState(
    persona?.memoryModel?.connectionId ?? '',
  )
  const [memoryModelId, setMemoryModelId] = useState(
    persona?.memoryModel?.modelId ?? '',
  )
  const [embeddingConnectionId, setEmbeddingConnectionId] = useState(
    persona?.embeddingModel?.connectionId ?? '',
  )
  const [embeddingModelId, setEmbeddingModelId] = useState(
    persona?.embeddingModel?.modelId ?? '',
  )
  const [isolated, setIsolated] = useState(persona?.isolated ?? false)
  const [error, setError] = useState<string | null>(null)
  // Fall back to the first connection when none is chosen yet (or the chosen one was deleted).
  const activeConnection =
    connections.find((c) => c.id === connectionId) ?? connections.at(0)
  const memoryActiveConnection =
    connections.find((c) => c.id === memoryConnectionId) ?? connections.at(0)
  const embeddingActiveConnection =
    connections.find((c) => c.id === embeddingConnectionId) ?? connections.at(0)
  const saving = create.isPending || update.isPending

  // True when any drafted field holds content, so a new draft asks before overwriting (spec 20).
  const fieldsTouched =
    name.trim() !== '' ||
    tagline.trim() !== '' ||
    systemPrompt !== DEFAULT_PERSONA_PROMPT
  const applyDraft = (draft: PersonaDraft) => {
    setName(draft.name)
    setTagline(draft.tagline)
    setSystemPrompt(draft.systemPrompt)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedModel = modelId.trim()
    const input = {
      name: name.trim(),
      tagline: tagline.trim(),
      systemPrompt: systemPrompt.trim(),
      chatModel:
        activeConnection && trimmedModel
          ? { connectionId: activeConnection.id, modelId: trimmedModel }
          : null,
      // An empty background model means "same as the chat model" (spec 14).
      memoryModel:
        memoryActiveConnection && memoryModelId.trim()
          ? {
              connectionId: memoryActiveConnection.id,
              modelId: memoryModelId.trim(),
            }
          : null,
      // An empty embedding model means the in-browser embedder (spec 18).
      embeddingModel:
        embeddingActiveConnection && embeddingModelId.trim()
          ? {
              connectionId: embeddingActiveConnection.id,
              modelId: embeddingModelId.trim(),
            }
          : null,
      isolated,
    }
    if (!input.name) return setError('Give your persona a name.')
    if (!input.systemPrompt)
      return setError('Describe how this persona talks and behaves.')

    setError(null)
    try {
      const saved = persona
        ? await update.mutateAsync(input)
        : await create.mutateAsync(input)
      if (onSaved) onSaved(saved)
      else
        await navigate({
          to: '/app/$personaId',
          params: { personaId: saved.id },
        })
    } catch {
      setError(
        'Couldn’t save the persona. Check your connection and try again.',
      )
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={className}>
      <FieldGroup className="mx-auto max-w-[560px]">
        {drafting && (
          <PersonaGenerator
            connection={activeConnection}
            modelId={modelId}
            hasFields={fieldsTouched}
            onDraft={applyDraft}
          />
        )}

        <Field>
          <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            name="name"
            autoComplete="off"
            maxLength={PERSONA_LIMITS.name}
            placeholder="Coach Kai…"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={`${id}-tagline`}>Tagline</FieldLabel>
          <Input
            id={`${id}-tagline`}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            name="tagline"
            autoComplete="off"
            maxLength={PERSONA_LIMITS.tagline}
            placeholder="Personal trainer…"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={`${id}-card`}>Persona card</FieldLabel>
          <Textarea
            id={`${id}-card`}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            name="systemPrompt"
            rows={8}
            className="resize-y leading-relaxed"
          />
          <FieldDescription>
            Who they are and how they talk. This is sent with every message.
          </FieldDescription>
        </Field>

        <FieldSet>
          <FieldLegend variant="label">Model</FieldLegend>
          {connections.length === 0 ? (
            <Alert>
              <AlertDescription>
                No provider keys yet.{' '}
                <Link
                  to="/app/settings/connections"
                  className="font-medium text-brand-ink underline underline-offset-4"
                >
                  Add a connection in Settings
                </Link>{' '}
                to choose a model. You can come back and pick one later.
              </AlertDescription>
            </Alert>
          ) : (
            <FieldGroup>
              <ModelPicker
                id={`${id}-chat`}
                label="Model name"
                connections={connections}
                connectionId={connectionId}
                onConnectionIdChange={setConnectionId}
                modelId={modelId}
                onModelIdChange={setModelId}
                noneLabel="No model"
                noneDescription="The persona can’t reply until a model is chosen."
              />
              <FieldSet>
                <FieldLegend variant="label">Background model</FieldLegend>
                <ModelPicker
                  id={`${id}-memory`}
                  label="Model name"
                  connections={connections}
                  connectionId={memoryConnectionId}
                  onConnectionIdChange={setMemoryConnectionId}
                  modelId={memoryModelId}
                  onModelIdChange={setMemoryModelId}
                  noneLabel="Same as chat model"
                  noneDescription="Background work runs on the chat model."
                />
                <FieldDescription>
                  Runs summaries and memory extraction between chats. Keep it
                  cheap — it works in the background.
                </FieldDescription>
              </FieldSet>
              <FieldSet>
                <FieldLegend variant="label">Memory search</FieldLegend>
                <ModelPicker
                  id={`${id}-embedding`}
                  label="Model name"
                  connections={connections}
                  connectionId={embeddingConnectionId}
                  onConnectionIdChange={setEmbeddingConnectionId}
                  modelId={embeddingModelId}
                  onModelIdChange={setEmbeddingModelId}
                  noneLabel="In-browser (default)"
                  noneDescription="Memories are embedded on this device."
                />
                <FieldDescription>
                  Embeds memories so search matches by meaning. In-browser is
                  free and stays on-device; pick a provider that offers an
                  embedding model (for example Azure or an OpenAI-compatible
                  endpoint).
                </FieldDescription>
              </FieldSet>
              <Field>
                <FieldLabel
                  htmlFor={`${id}-isolated`}
                  className="flex items-center gap-3"
                >
                  <Checkbox
                    id={`${id}-isolated`}
                    checked={isolated}
                    onCheckedChange={(v) => setIsolated(v === true)}
                  />
                  Isolated
                </FieldLabel>
                <FieldDescription>
                  Never reads your global memories — only what is said in its
                  own chats.
                </FieldDescription>
              </Field>
            </FieldGroup>
          )}
        </FieldSet>

        <FieldError>{error}</FieldError>

        <Button type="submit" disabled={saving} className="self-start">
          {saving && <Spinner data-icon="inline-start" />}
          {saving ? 'Saving…' : persona ? 'Save changes' : 'Create persona'}
        </Button>
      </FieldGroup>
    </form>
  )
}

/** The new-persona page: a header and the fields (editing happens in a modal, see `EditPersonaDialog`). */
export function PersonaForm() {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b px-2 md:px-6">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/app" aria-label="Back">
            <ChevronLeftIcon />
          </Link>
        </Button>
        <h1 className="m-0 text-lg font-medium tracking-[-0.008em]">
          New persona
        </h1>
      </header>
      <PersonaFields
        drafting
        className="thin-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-8 md:px-10"
      />
    </section>
  )
}

/**
 * One connection + model row (spec 08's addendum, shared by the chat and background-model
 * slots in spec 14). Lists the provider's models through the API; "Custom model…" swaps to
 * free text for Azure deployments and unlisted ids. An empty model means the `noneLabel`
 * state ("No model" / "Same as chat model").
 */
function ModelPicker(props: {
  id: string
  label: string
  connections: Array<Connection>
  connectionId: string
  onConnectionIdChange: (id: string) => void
  modelId: string
  onModelIdChange: (id: string) => void
  noneLabel: string
  noneDescription: string
}) {
  const [manual, setManual] = useState(false)
  const modelListId = useId()
  const activeConnection =
    props.connections.find((c) => c.id === props.connectionId) ??
    props.connections.at(0)
  const modelsQuery = useConnectionModels(activeConnection)
  const suggestions = modelsQuery.data ?? []
  const modelsLoading = modelsQuery.fetchStatus === 'fetching'
  // The saved model stays selectable even when the provider no longer lists it.
  const modelOptions = useMemo(
    () =>
      Array.from(new Set([...suggestions, props.modelId].filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [suggestions, props.modelId],
  )
  const providerName = activeConnection
    ? PROVIDERS[activeConnection.provider].name
    : 'your provider'

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${props.id}-connection`}>Connection</FieldLabel>
        <Select
          value={activeConnection?.id ?? ''}
          onValueChange={props.onConnectionIdChange}
        >
          <SelectTrigger id={`${props.id}-connection`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {props.connections.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label} ({PROVIDERS[c.provider].name})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${props.id}-model`}>{props.label}</FieldLabel>
        {suggestions.length > 0 && !manual ? (
          <>
            <Select
              value={props.modelId || (modelsLoading ? '' : NO_MODEL)}
              onValueChange={(value) => {
                if (value === CUSTOM_MODEL) return setManual(true)
                props.onModelIdChange(value === NO_MODEL ? '' : value)
              }}
            >
              <SelectTrigger id={`${props.id}-model`} className="w-full">
                <SelectValue placeholder="Loading models…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectGroup>
                  <SelectItem value={NO_MODEL}>{props.noneLabel}</SelectItem>
                  {modelOptions.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                  <SelectSeparator />
                  <SelectItem value={CUSTOM_MODEL}>Custom model…</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              {props.modelId
                ? `${modelOptions.length} models from ${providerName}.`
                : `${props.noneDescription} Models: ${modelOptions.length} from ${providerName}.`}
            </FieldDescription>
          </>
        ) : (
          <>
            <Input
              id={`${props.id}-model`}
              value={props.modelId}
              onChange={(e) => props.onModelIdChange(e.target.value)}
              name="model"
              list={modelListId}
              autoComplete="off"
              spellCheck={false}
              placeholder="For example openai/gpt-4o-mini…"
            />
            <datalist id={modelListId}>
              {suggestions.slice(0, 500).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <FieldDescription>
              Type the exact model name from your provider. For Azure, use your
              deployment name.
            </FieldDescription>
            {suggestions.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setManual(false)}
              >
                Choose from the list
              </Button>
            )}
          </>
        )}
      </Field>
    </>
  )
}
