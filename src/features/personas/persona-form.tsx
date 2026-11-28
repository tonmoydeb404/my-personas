import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeftIcon } from '#/components'
import {
  DEFAULT_PERSONA_PROMPT,
  PERSONA_LIMITS,
  useCreatePersona,
  useUpdatePersona,
} from '#/data'
import type { Persona } from '#/data'

const fieldClass =
  'w-full rounded-md border border-line bg-surface px-3.5 py-3 text-[16px] text-ink outline-none transition-colors duration-250 ease-pop placeholder:text-ink-3 focus:border-accent focus:outline-2 focus:outline-accent/30'

/**
 * Create or edit a persona. Pass `persona` to edit; omit it to create.
 * The "persona card" is the system prompt sent with every message (architecture section 9).
 */
export function PersonaForm({ persona }: { persona?: Persona }) {
  const navigate = useNavigate()
  const create = useCreatePersona()
  const update = useUpdatePersona(persona?.id ?? '')
  const [name, setName] = useState(persona?.name ?? '')
  const [tagline, setTagline] = useState(persona?.tagline ?? '')
  const [systemPrompt, setSystemPrompt] = useState(persona?.systemPrompt ?? DEFAULT_PERSONA_PROMPT)
  const [error, setError] = useState<string | null>(null)
  const saving = create.isPending || update.isPending

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const input = { name: name.trim(), tagline: tagline.trim(), systemPrompt: systemPrompt.trim() }
    if (!input.name) return setError('Give your persona a name.')
    if (!input.systemPrompt) return setError('Describe how this persona talks and behaves.')

    setError(null)
    try {
      const saved = persona ? await update.mutateAsync(input) : await create.mutateAsync(input)
      await navigate({ to: '/app/$personaId', params: { personaId: saved.id } })
    } catch {
      setError('Couldn’t save the persona. Check your connection and try again.')
    }
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b border-line-soft px-2 md:px-6">
        <Link
          to={persona ? '/app/$personaId' : '/app'}
          params={persona ? { personaId: persona.id } : undefined}
          aria-label="Back"
          className="flex size-9 items-center justify-center rounded-full text-ink-2 transition duration-250 ease-pop hover:bg-hover hover:text-ink md:hidden"
        >
          <ChevronLeftIcon />
        </Link>
        <h1 className="m-0 text-lg font-medium tracking-[-0.008em]">
          {persona ? 'Edit persona' : 'New persona'}
        </h1>
      </header>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-8 md:px-10"
      >
        <div className="mx-auto flex max-w-[560px] flex-col gap-6">
          <label className="flex flex-col gap-2 text-[15px] font-medium">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              name="name"
              autoComplete="off"
              maxLength={PERSONA_LIMITS.name}
              placeholder="Coach Kai…"
              className={fieldClass}
            />
          </label>

          <label className="flex flex-col gap-2 text-[15px] font-medium">
            Tagline
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              name="tagline"
              autoComplete="off"
              maxLength={PERSONA_LIMITS.tagline}
              placeholder="Personal trainer…"
              className={fieldClass}
            />
          </label>

          <label className="flex flex-col gap-2 text-[15px] font-medium">
            Persona card
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              name="systemPrompt"
              rows={8}
              className={`${fieldClass} resize-y leading-relaxed`}
            />
            <span className="text-[13.5px] font-normal text-ink-3">
              Who they are and how they talk. This is sent with every message.
            </span>
          </label>

          {error && (
            <p role="alert" className="m-0 text-[14.5px] text-[#9c3f5c]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="self-start rounded-full bg-accent px-7 py-3 text-[16px] font-semibold text-[#f4fbfa] transition duration-250 ease-pop hover:bg-accent-ink active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? 'Saving…' : persona ? 'Save changes' : 'Create persona'}
          </button>
        </div>
      </form>
    </section>
  )
}
