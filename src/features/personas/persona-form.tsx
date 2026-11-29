import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import {
  Alert,
  AlertDescription,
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
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Input,
  PersonaAvatar,
  Spinner,
  Textarea,
} from '#/components'
import {
  DEFAULT_PERSONA_PROMPT,
  PERSONA_LIMITS,
  useConnections,
  useCreatePersona,
  useUpdatePersona,
} from '#/data'
import type { Persona } from '#/data'
import {
  deleteAvatarImage,
  uploadAvatarImage,
  validateAvatarFile,
} from '#/lib/appwrite'
import type { PersonaDraft } from '#/lib/personas'
import { ModelPicker } from './model-picker'
import { PersonaGenerator } from './persona-generator'

/**
 * The create/edit fields and save button, with no page chrome, so the create page and the edit
 * page (spec 20) share one form. Pass `persona` to edit; omit it to create.
 * The "persona card" is the system prompt sent with every message (architecture section 9).
 *
 * Layout: a full-width creation workspace. On wide containers the fields split into a persona
 * card (identity) and a sticky rail card (models + save); narrow containers stack them, which is
 * what phones get (container queries — the container decides, not the viewport).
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
  // Avatar (spec 22): a picked file previews locally and uploads on save; removal only takes
  // effect on save, so cancelling the form never loses the stored image.
  const existingAvatarId = persona?.avatarId ?? null
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  // Revoke the local object URL when replaced and when the form goes away.
  useEffect(() => {
    if (!avatarPreview) return
    return () => URL.revokeObjectURL(avatarPreview)
  }, [avatarPreview])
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

  const pickAvatar = (file: File | undefined) => {
    setAvatarError(null)
    if (!file) return
    const problem = validateAvatarFile(file)
    if (problem) return setAvatarError(problem)
    setRemoveAvatar(false)
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const removeChosenAvatar = () => {
    setAvatarFile(null)
    setAvatarPreview(null)
    setRemoveAvatar(true)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Give your persona a name.')
    if (!systemPrompt.trim())
      return setError('Describe how this persona talks and behaves.')

    // Upload a picked image before the row is written, so the row never points at a missing
    // file; a failed save then cleans the orphan up.
    const originalAvatarId = persona?.avatarId ?? null
    let uploadedAvatarId: string | null = null
    if (avatarFile) {
      try {
        uploadedAvatarId = await uploadAvatarImage(avatarFile)
      } catch {
        return setError('Couldn’t upload the image. Try again.')
      }
    }
    const avatarId =
      uploadedAvatarId ?? (removeAvatar ? null : originalAvatarId)

    const input = {
      name: name.trim(),
      tagline: tagline.trim(),
      systemPrompt: systemPrompt.trim(),
      avatarId,
      chatModel:
        activeConnection && modelId.trim()
          ? { connectionId: activeConnection.id, modelId: modelId.trim() }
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

    setError(null)
    try {
      const saved = persona
        ? await update.mutateAsync(input)
        : await create.mutateAsync(input)
      // The stored image is deleted only after the row points away from it (best effort).
      if (originalAvatarId && avatarId !== originalAvatarId)
        void deleteAvatarImage(originalAvatarId)
      if (onSaved) onSaved(saved)
      else
        await navigate({
          to: '/app/$personaId',
          params: { personaId: saved.id },
        })
    } catch {
      if (uploadedAvatarId) void deleteAvatarImage(uploadedAvatarId)
      setError(
        'Couldn’t save the persona. Check your connection and try again.',
      )
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={className}>
      <FieldGroup>
        {drafting && (
          <PersonaGenerator hasFields={fieldsTouched} onDraft={applyDraft} />
        )}

        <div className="grid min-w-0 items-start gap-5 @3xl/field-group:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
          <Card>
            <CardHeader>
              <CardTitle>Persona</CardTitle>
              <CardDescription className="text-pretty">
                Who they are and how they come across in a chat.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Field>
                <FieldLabel htmlFor={`${id}-avatar-file`}>Avatar</FieldLabel>
                <div className="flex items-center gap-4">
                  <PersonaAvatar
                    name={name}
                    seed={persona?.id ?? 'new'}
                    size={72}
                    avatarId={removeAvatar ? null : existingAvatarId}
                    src={avatarPreview}
                  />
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        Upload image…
                      </Button>
                      {(avatarFile || (existingAvatarId && !removeAvatar)) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={removeChosenAvatar}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <FieldDescription>
                      Optional. JPG, PNG, WebP or GIF up to 4 MB — shown
                      everywhere the persona appears.
                    </FieldDescription>
                    <FieldError>{avatarError}</FieldError>
                  </div>
                </div>
                <input
                  ref={avatarInputRef}
                  id={`${id}-avatar-file`}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    pickAvatar(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </Field>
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
                  rows={12}
                  className="resize-y leading-relaxed"
                />
                <FieldDescription>
                  Who they are and how they talk. This is sent with every
                  message.
                </FieldDescription>
              </Field>
            </CardContent>
          </Card>

          <Card className="@3xl/field-group:sticky @3xl/field-group:top-6">
            <CardHeader>
              <CardTitle>Model</CardTitle>
              <CardDescription className="text-pretty">
                Which AI answers for this persona, and what runs in the
                background.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
                <>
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
                      Runs summaries and memory extraction between chats. Keep
                      it cheap — it works in the background.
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
                      Embeds memories so search matches by meaning. In-browser
                      is free and stays on-device; pick a provider that offers
                      an embedding model (for example Azure or an
                      OpenAI-compatible endpoint).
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
                      Never reads your global memories — only what is said in
                      its own chats.
                    </FieldDescription>
                  </Field>
                  <FieldError>{error}</FieldError>
                  <Button type="submit" disabled={saving} className="w-full">
                    {saving && <Spinner data-icon="inline-start" />}
                    {saving
                      ? 'Saving…'
                      : persona
                        ? 'Save changes'
                        : 'Create persona'}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </FieldGroup>
    </form>
  )
}

/**
 * The new-persona page (spec 20): the app header above a full-width creation workspace — the
 * Draft with AI hero card, then the identity card and the sticky model rail.
 */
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
      <div className="thin-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 md:px-6 xl:px-10">
        <PersonaFields drafting className="w-full" />
      </div>
    </section>
  )
}
