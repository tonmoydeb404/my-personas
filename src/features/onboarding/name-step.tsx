import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorText, Field, fieldClass, primaryButton } from '#/components'
import { PERSONA_LIMITS, useCurrentUser, useProfile, useUpdateProfile } from '#/data'

/**
 * Onboarding step 1: confirm the name. It is prefilled from the Google account, so most
 * people just press Continue. The name is saved to the profile.
 */
export function NameStep({ onDone }: { onDone: () => void }) {
  const user = useCurrentUser()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const [name, setName] = useState(profile?.displayName || user.name)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Enter the name you’d like to go by.')

    setError(null)
    try {
      if (trimmed !== profile?.displayName) await update.mutateAsync({ displayName: trimmed })
      onDone()
    } catch {
      setError('Couldn’t save your name. Check your connection and try again.')
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <p className="m-0 text-[15px] leading-relaxed text-ink-2">
        We took this from your Google account. Change it if you’d like to go by something else.
      </p>
      <Field label="Your name">
        <input
          name="name"
          autoComplete="name"
          autoFocus
          maxLength={PERSONA_LIMITS.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
        />
      </Field>
      {error && <ErrorText>{error}</ErrorText>}
      <button type="submit" disabled={update.isPending} className={`${primaryButton} self-start`}>
        {update.isPending ? 'Saving…' : 'Continue'}
      </button>
    </form>
  )
}
