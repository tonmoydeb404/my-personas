import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Spinner,
} from '#/components'
import { PERSONA_LIMITS, useCurrentUser, useProfile, useUpdateProfile } from '#/data'

/**
 * Onboarding step 1: confirm the name. It is prefilled from the Google account, so most
 * people just press Continue. The name is saved to the profile.
 */
export function NameStep({ onDone }: { onDone: () => void }) {
  const user = useCurrentUser()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const id = useId()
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
    <form onSubmit={(e) => void handleSubmit(e)}>
      <FieldGroup>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={`${id}-name`}>Your name</FieldLabel>
          <Input
            id={`${id}-name`}
            name="name"
            autoComplete="name"
            autoFocus
            maxLength={PERSONA_LIMITS.name}
            aria-invalid={error ? true : undefined}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldDescription>
            We took this from your Google account. Change it if you’d like to go by something else.
          </FieldDescription>
          <FieldError>{error}</FieldError>
        </Field>
        <Button type="submit" disabled={update.isPending} className="self-start">
          {update.isPending && <Spinner data-icon="inline-start" />}
          {update.isPending ? 'Saving…' : 'Continue'}
        </Button>
      </FieldGroup>
    </form>
  )
}
