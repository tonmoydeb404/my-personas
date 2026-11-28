import { useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Button,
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
import type { Persona } from '#/data'
import { PROVIDERS } from '#/lib/providers'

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
}: {
  persona?: Persona
  onSaved?: (saved: Persona) => void
  className?: string
}) {
  const navigate = useNavigate()
  const create = useCreatePersona()
  const update = useUpdatePersona(persona?.id ?? '')
  const id = useId()
  const [name, setName] = useState(persona?.name ?? '')
  const [tagline, setTagline] = useState(persona?.tagline ?? '')
  const [systemPrompt, setSystemPrompt] = useState(persona?.systemPrompt ?? DEFAULT_PERSONA_PROMPT)
  const { data: connections = [] } = useConnections()
  const [connectionId, setConnectionId] = useState(persona?.chatModel?.connectionId ?? '')
  const [modelId, setModelId] = useState(persona?.chatModel?.modelId ?? '')
  // Manual mode swaps the API-backed model selector for free text (Azure deployments, odd endpoints).
  const [manualModel, setManualModel] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const modelListId = useId()
  // Fall back to the first connection when none is chosen yet (or the chosen one was deleted).
  const activeConnection = connections.find((c) => c.id === connectionId) ?? connections.at(0)
  const modelsQuery = useConnectionModels(activeConnection)
  const suggestions = modelsQuery.data ?? []
  const modelsLoading = modelsQuery.fetchStatus === 'fetching'
  // The saved model stays selectable even when the provider no longer lists it.
  const modelOptions = useMemo(
    () => Array.from(new Set([...suggestions, modelId].filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [suggestions, modelId],
  )
  const providerName = activeConnection ? PROVIDERS[activeConnection.provider].name : 'your provider'
  const saving = create.isPending || update.isPending

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedModel = modelId.trim()
    const input = {
      name: name.trim(),
      tagline: tagline.trim(),
      systemPrompt: systemPrompt.trim(),
      chatModel: activeConnection && trimmedModel ? { connectionId: activeConnection.id, modelId: trimmedModel } : null,
    }
    if (!input.name) return setError('Give your persona a name.')
    if (!input.systemPrompt) return setError('Describe how this persona talks and behaves.')

    setError(null)
    try {
      const saved = persona ? await update.mutateAsync(input) : await create.mutateAsync(input)
      if (onSaved) onSaved(saved)
      else
        await navigate({
          to: '/app/$personaId',
          params: { personaId: saved.id },
        })
    } catch {
      setError('Couldn’t save the persona. Check your connection and try again.')
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={className}>
      <FieldGroup className="mx-auto max-w-[560px]">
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
          <FieldDescription>Who they are and how they talk. This is sent with every message.</FieldDescription>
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
              <Field>
                <FieldLabel htmlFor={`${id}-connection`}>Connection</FieldLabel>
                <Select value={activeConnection?.id ?? ''} onValueChange={setConnectionId}>
                  <SelectTrigger id={`${id}-connection`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {connections.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.label} ({PROVIDERS[c.provider].name})
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-model`}>Model name</FieldLabel>
                {suggestions.length > 0 && !manualModel ? (
                  <>
                    <Select
                      value={modelId || (modelsLoading ? '' : NO_MODEL)}
                      onValueChange={(value) => {
                        if (value === CUSTOM_MODEL) return setManualModel(true)
                        setModelId(value === NO_MODEL ? '' : value)
                      }}
                    >
                      <SelectTrigger id={`${id}-model`} className="w-full">
                        <SelectValue placeholder="Loading models…" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectGroup>
                          <SelectItem value={NO_MODEL}>No model</SelectItem>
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
                    <FieldDescription>{`${modelOptions.length} models from ${providerName}.`}</FieldDescription>
                  </>
                ) : (
                  <>
                    <Input
                      id={`${id}-model`}
                      value={modelId}
                      onChange={(e) => setModelId(e.target.value)}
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
                      Type the exact model name from your provider. For Azure, use your deployment name.
                    </FieldDescription>
                    {suggestions.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="self-start"
                        onClick={() => setManualModel(false)}
                      >
                        Choose from the list
                      </Button>
                    )}
                  </>
                )}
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
        <h1 className="m-0 text-lg font-medium tracking-[-0.008em]">New persona</h1>
      </header>
      <PersonaFields className="thin-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-8 md:px-10" />
    </section>
  )
}
