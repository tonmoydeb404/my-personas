import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { cn } from 'cn'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ImageUpIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from '#/components'
import {
  DEFAULT_PERSONA_PROMPT,
  PERSONA_LIMITS,
  REPLY_STYLE_OPTIONS,
  TEMPERATURE_PRESETS,
  VOICE_SAMPLE_CHARS,
  VOICE_SAMPLE_LIMIT,
  parseReplyStyle,
  useConnections,
  useCreatePersona,
  useProfile,
  useRememberModel,
  useUpdatePersona,
} from '#/data'
import type { Persona, VoiceSample } from '#/data'
import {
  deleteAvatarImage,
  uploadAvatarImage,
  validateAvatarFile,
} from '#/lib/appwrite'
import type { PersonaDraft } from '#/lib/personas'
import { ModelPicker } from './model-picker'
import { AvatarCropDialog } from './avatar-crop-dialog'
import { PersonaGenerator } from './persona-generator'

/**
 * The create/edit fields and save button, with no page chrome, so the create page and the edit
 * page (spec 20) share one form. Pass `persona` to edit; omit it to create.
 * The "persona card" is the system prompt sent with every message (architecture section 9).
 *
 * Layout: a centred workspace (max 6xl) that scrolls above a sticky save bar. On wide containers
 * the fields split into a persona card (identity) and a sticky model rail; narrow containers stack
 * them, which is what phones get (container queries — the container decides, not the viewport).
 * It owns the scroll area, so pages only render their header above it.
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
  const router = useRouter()
  const onCancel = () => router.history.back()
  const create = useCreatePersona()
  const update = useUpdatePersona(persona?.id ?? '')
  const { data: profile } = useProfile()
  const rememberModel = useRememberModel()
  const id = useId()
  const [name, setName] = useState(persona?.name ?? '')
  const [tagline, setTagline] = useState(persona?.tagline ?? '')
  const [systemPrompt, setSystemPrompt] = useState(
    persona?.systemPrompt ?? DEFAULT_PERSONA_PROMPT,
  )
  const [samples, setSamples] = useState<Array<VoiceSample>>(
    persona?.voiceSamples ?? [],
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
  // Sampling temperature (spec 34); `null` keeps the provider default.
  const [temperature, setTemperature] = useState<number | null>(
    persona?.temperature ?? null,
  )
  // Reply style (spec 37); the rules layer's length bullets swap per style.
  const [replyStyle, setReplyStyle] = useState(persona?.replyStyle ?? 'texting')
  // Select values are strings; 'default' stands for null. A stored value that matches no
  // preset is offered as "Custom" so saving never silently rewrites it.
  const temperatureValue = temperature === null ? 'default' : String(temperature)
  const customTemperature =
    temperature !== null && !TEMPERATURE_PRESETS.some((p) => p.value === temperature)
      ? temperature
      : null
  const [error, setError] = useState<string | null>(null)
  // Avatar (spec 22): a picked file is cropped in the browser (avatar-crop), previews locally
  // via an object URL, and uploads on save; removal only takes effect on save, so cancelling
  // the form never loses the stored image.
  const existingAvatarId = persona?.avatarId ?? null
  /** The final image to upload on save — the crop output, or the original for GIFs. */
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  /** The original picked file, held while the crop dialog is open. */
  const [pickedFile, setPickedFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  // Create and revoke the local preview URL per file (setup creates it, its cleanup revokes
  // it), so a replaced or gone file never leaves a dead blob URL behind.
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null)
      return
    }
    const url = URL.createObjectURL(avatarFile)
    setAvatarPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])
  // Create page only: prefill still-empty model slots with the last models used there
  // (spec 25). The edit page stays prefilled from the persona — it *is* the remembered
  // choice, and saving refreshes the memory. Each slot prefills atomically (connection and
  // model together, only while nothing is chosen), so a picked connection never ends up
  // paired with another connection's model, and a deleted connection is never prefilled.
  useEffect(() => {
    if (persona || !profile) return
    const last = profile.lastModels
    const connectionExists = (connection: string) =>
      connections.some((c) => c.id === connection)
    if (!connectionId && last.chat && connectionExists(last.chat.connectionId)) {
      setConnectionId(last.chat.connectionId)
      setModelId(last.chat.modelId)
    }
    if (
      !memoryConnectionId &&
      last.memory &&
      connectionExists(last.memory.connectionId)
    ) {
      setMemoryConnectionId(last.memory.connectionId)
      setMemoryModelId(last.memory.modelId)
    }
    if (
      !embeddingConnectionId &&
      last.embedding &&
      connectionExists(last.embedding.connectionId)
    ) {
      setEmbeddingConnectionId(last.embedding.connectionId)
      setEmbeddingModelId(last.embedding.modelId)
    }
  }, [
    persona,
    profile,
    connections,
    connectionId,
    memoryConnectionId,
    embeddingConnectionId,
  ])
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
    samples.length > 0 ||
    systemPrompt !== DEFAULT_PERSONA_PROMPT
  // The fields as a draft for the generator (spec 25): the saved persona on the edit page,
  // whatever is typed or previously drafted on create. `null` while only the default
  // template is there — boilerplate is not a draft and would anchor the model on filler.
  const currentDraft: PersonaDraft | null = fieldsTouched
    ? { name: name.trim(), tagline: tagline.trim(), systemPrompt, samples }
    : null
  const applyDraft = (draft: PersonaDraft) => {
    setName(draft.name)
    setTagline(draft.tagline)
    setSystemPrompt(draft.systemPrompt)
    setSamples(draft.samples)
  }

  // Voice-samples editor (spec 32). Rows may hold an empty side while typing; incomplete
  // rows are dropped on save, so the stored JSON stays valid.
  const addSample = () =>
    setSamples((current) =>
      current.length >= VOICE_SAMPLE_LIMIT
        ? current
        : [...current, { user: '', reply: '' }],
    )
  const updateSample = (index: number, patch: Partial<VoiceSample>) =>
    setSamples((current) =>
      current.map((sample, i) =>
        i === index ? { ...sample, ...patch } : sample,
      ),
    )
  const removeSample = (index: number) =>
    setSamples((current) => current.filter((_, i) => i !== index))

  const pickAvatar = (file: File | undefined) => {
    setAvatarError(null)
    if (!file) return
    const problem = validateAvatarFile(file)
    if (problem) return setAvatarError(problem)
    setRemoveAvatar(false)
    if (file.type === 'image/gif') {
      // Canvas re-encoding would drop the animation, so GIFs skip the crop step (spec 22).
      setAvatarFile(file)
    } else {
      setPickedFile(file)
    }
  }

  const applyCrop = (cropped: File) => {
    setPickedFile(null)
    setAvatarFile(cropped)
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
      voiceSamples: samples.filter(
        (sample) => sample.user.trim() && sample.reply.trim(),
      ),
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
      temperature,
      replyStyle,
    }

    setError(null)
    try {
      const saved = persona
        ? await update.mutateAsync(input)
        : await create.mutateAsync(input)
      // Remember the models just used (spec 25), so the next create page prefills them.
      // Fire-and-forget: a failed write only costs the prefill, never the save.
      if (activeConnection && modelId.trim())
        rememberModel.mutate({
          section: 'chat',
          model: { connectionId: activeConnection.id, modelId: modelId.trim() },
        })
      if (memoryActiveConnection && memoryModelId.trim())
        rememberModel.mutate({
          section: 'memory',
          model: {
            connectionId: memoryActiveConnection.id,
            modelId: memoryModelId.trim(),
          },
        })
      if (embeddingActiveConnection && embeddingModelId.trim())
        rememberModel.mutate({
          section: 'embedding',
          model: {
            connectionId: embeddingActiveConnection.id,
            modelId: embeddingModelId.trim(),
          },
        })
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

  const hasAvatar = Boolean(avatarFile || (existingAvatarId && !removeAvatar))

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={cn('flex min-h-0 min-w-0 flex-1 flex-col', className)}
    >
      <div className="thin-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 md:px-6">
        <FieldGroup className="mx-auto max-w-6xl">
          {drafting && (
            <PersonaGenerator
              hasFields={fieldsTouched}
              current={currentDraft}
              onDraft={applyDraft}
            />
          )}

          <div className="grid min-w-0 items-start gap-5 @3xl/field-group:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
            <Card>
              <CardHeader>
                <CardTitle>Persona</CardTitle>
                <CardDescription className="text-pretty">
                  Who they are and how they come across in a chat.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col gap-5 @xl/field-group:flex-row @xl/field-group:items-start">
                  <div className="flex shrink-0 flex-col items-start gap-3 @xl/field-group:items-center">
                    <PersonaAvatar
                      name={name}
                      seed={persona?.id ?? 'new'}
                      size={88}
                      avatarId={removeAvatar ? null : existingAvatarId}
                      src={avatarPreview}
                    />
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <ImageUpIcon data-icon="inline-start" />
                        {hasAvatar ? 'Change' : 'Upload'}
                      </Button>
                      {hasAvatar && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove image"
                          onClick={removeChosenAvatar}
                        >
                          <Trash2Icon />
                        </Button>
                      )}
                    </div>
                    <input
                      ref={avatarInputRef}
                      id={`${id}-avatar-file`}
                      type="file"
                      aria-label="Avatar image"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        pickAvatar(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </div>
                  <FieldGroup className="min-w-0 flex-1 gap-4">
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
                    <FieldError>{avatarError}</FieldError>
                    <FieldDescription>
                      Image is optional — JPG, PNG, WebP or GIF up to 4 MB.
                      You'll pick the crop after choosing a file.
                    </FieldDescription>
                  </FieldGroup>
                </div>
                <Field>
                  <FieldLabel htmlFor={`${id}-card`}>Persona card</FieldLabel>
                  <Textarea
                    id={`${id}-card`}
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    name="systemPrompt"
                    rows={14}
                    className="min-h-64 resize-y leading-relaxed"
                  />
                  <FieldDescription>
                    Who they are and how they talk. This is sent with every
                    message.
                  </FieldDescription>
                </Field>
                <FieldSet className="gap-3">
                  <FieldLegend variant="label">Voice samples</FieldLegend>
                  <div className="flex flex-col gap-2.5">
                    {samples.map((sample, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-2 @xl/field-group:flex-row @xl/field-group:items-start"
                      >
                        <Input
                          value={sample.user}
                          onChange={(e) =>
                            updateSample(index, { user: e.target.value })
                          }
                          maxLength={VOICE_SAMPLE_CHARS}
                          autoComplete="off"
                          placeholder="They say…"
                          aria-label={`Example ${index + 1}: what the user texts`}
                        />
                        <Input
                          value={sample.reply}
                          onChange={(e) =>
                            updateSample(index, { reply: e.target.value })
                          }
                          maxLength={VOICE_SAMPLE_CHARS}
                          autoComplete="off"
                          placeholder="They reply…"
                          aria-label={`Example ${index + 1}: how the persona answers`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove example ${index + 1}`}
                          onClick={() => removeSample(index)}
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={samples.length >= VOICE_SAMPLE_LIMIT}
                      onClick={addSample}
                    >
                      <PlusIcon data-icon="inline-start" />
                      Add example
                    </Button>
                  </div>
                  <FieldDescription>
                    3 to 5 short exchanges that show how they talk — sent with
                    every message as examples to match, better than any
                    description.
                    {samples.length > 0 ? ` ${samples.length} of ${VOICE_SAMPLE_LIMIT} added.` : ''}
                  </FieldDescription>
                </FieldSet>
              </CardContent>
            </Card>

            <Card className="@3xl/field-group:sticky @3xl/field-group:top-0">
              <CardHeader>
                <CardTitle>Model</CardTitle>
                <CardDescription className="text-pretty">
                  The service and model this persona answers with.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {connections.length === 0 ? (
                  <Alert>
                    <AlertDescription>
                      No services connected yet.{' '}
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
                    <FieldGroup className="gap-4">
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
                    </FieldGroup>
                    {/* Native disclosure: rarely changed options stay out of the way. */}
                    <details className="group rounded-xl border bg-muted/30 open:bg-transparent">
                      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-[15px] font-medium select-none [&::-webkit-details-marker]:hidden">
                        <ChevronDownIcon
                          className="size-4 -rotate-90 text-muted-foreground transition-transform group-open:rotate-0 motion-reduce:transition-none"
                          aria-hidden
                        />
                        Advanced
                      </summary>
                      <FieldGroup className="gap-5 border-t px-4 py-4">
                        <FieldSet>
                          <FieldLegend variant="label">
                            Background model
                          </FieldLegend>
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
                            Runs summaries and memory extraction between chats.
                            Keep it cheap.
                          </FieldDescription>
                        </FieldSet>
                        <FieldSet>
                          <FieldLegend variant="label">
                            Memory search
                          </FieldLegend>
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
                            In-browser is free and stays on-device; pick a
                            provider embedding model for better matching.
                          </FieldDescription>
                        </FieldSet>
                        <Field>
                          <FieldLabel htmlFor={`${id}-variety`}>Variety</FieldLabel>
                          <Select
                            value={temperatureValue}
                            onValueChange={(value) =>
                              setTemperature(value === 'default' ? null : Number(value))
                            }
                          >
                            <SelectTrigger id={`${id}-variety`} className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="default">Default</SelectItem>
                              {TEMPERATURE_PRESETS.map((preset) => (
                                <SelectItem key={preset.value} value={String(preset.value)}>
                                  {preset.label}
                                </SelectItem>
                              ))}
                              {customTemperature !== null && (
                                <SelectItem value={String(customTemperature)}>
                                  Custom ({customTemperature.toFixed(1)})
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          <FieldDescription>
                            {TEMPERATURE_PRESETS.find((p) => p.value === temperature)?.hint ??
                              'How much the wording varies from reply to reply. Steadier is safer on small models.'}
                          </FieldDescription>
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={`${id}-reply-style`}>Reply style</FieldLabel>
                          <Select
                            value={replyStyle}
                            onValueChange={(value) => setReplyStyle(parseReplyStyle(value))}
                          >
                            <SelectTrigger id={`${id}-reply-style`} className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {REPLY_STYLE_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FieldDescription>
                            {REPLY_STYLE_OPTIONS.find((o) => o.value === replyStyle)?.hint ??
                              'How long replies run by default. Asking for detail always works either way.'}
                          </FieldDescription>
                        </Field>
                      </FieldGroup>
                    </details>
                  </>
                )}
                <Field orientation="horizontal" className="items-start">
                  <Checkbox
                    className="mt-0.5"
                    id={`${id}-isolated`}
                    checked={isolated}
                    onCheckedChange={(v) => setIsolated(v === true)}
                  />
                  <div className="flex flex-col gap-1">
                    <FieldLabel htmlFor={`${id}-isolated`}>Isolated</FieldLabel>
                    <FieldDescription>
                      Never reads your global memories — only what is said in
                      its own chats.
                    </FieldDescription>
                  </div>
                </Field>
              </CardContent>
            </Card>
          </div>
        </FieldGroup>
      </div>

      <div className="shrink-0 border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3">
          <FieldError className="mr-auto">{error}</FieldError>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner data-icon="inline-start" />}
            {saving ? 'Saving…' : persona ? 'Save changes' : 'Create persona'}
          </Button>
        </div>
      </div>
      <AvatarCropDialog
        file={pickedFile}
        onCropped={applyCrop}
        onClose={() => setPickedFile(null)}
      />
    </form>
  )
}

/**
 * The new-persona page (spec 20): the app header above the creation workspace — the compact
 * Draft with AI card, then the identity card and the model rail, with a sticky save bar.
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
      <PersonaFields drafting />
    </section>
  )
}
