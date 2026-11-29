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
import { InstallAppCard } from '#/features/pwa'
import { PERSONA_LIMITS, useCurrentUser, useProfile, useUpdateProfile } from '#/data'
import { SettingsPageShell } from './settings-page-shell'
import { SettingsCard } from './settings-ui'

/** Profile: change the display name; the email comes from Google and is read-only. */
export function ProfilePage() {
  const user = useCurrentUser()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const id = useId()
  const [name, setName] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Until the user edits the field, show the saved name (or the Google name as a fallback).
  const current = profile?.displayName || user.name
  const value = name ?? current

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) return setError('Enter the name you’d like to go by.')

    setError(null)
    setSaved(false)
    try {
      await update.mutateAsync({ displayName: trimmed })
      setName(null)
      setSaved(true)
    } catch {
      setError('Couldn’t save your name. Check your connection and try again.')
    }
  }

  return (
    <SettingsPageShell title="Profile">
      <SettingsCard description="This is the name personas know you by.">
        <form onSubmit={(e) => void handleSubmit(e)}>
          <FieldGroup>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor={`${id}-name`}>Your name</FieldLabel>
              <Input
                id={`${id}-name`}
                name="name"
                autoComplete="name"
                maxLength={PERSONA_LIMITS.name}
                aria-invalid={error ? true : undefined}
                value={value}
                onChange={(e) => {
                  setName(e.target.value)
                  setSaved(false)
                }}
              />
              <FieldError>{error}</FieldError>
              {saved && (
                <FieldDescription role="status" className="text-brand-ink">
                  Saved.
                </FieldDescription>
              )}
            </Field>
            <Button type="submit" disabled={update.isPending || value.trim() === current} className="self-start">
              {update.isPending && <Spinner data-icon="inline-start" />}
              {update.isPending ? 'Saving…' : 'Save name'}
            </Button>
          </FieldGroup>
        </form>
      </SettingsCard>

      <SettingsCard description="You sign in with Google, so this can’t be changed here.">
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
          <Input id={`${id}-email`} value={user.email} readOnly name="email" autoComplete="email" />
        </Field>
      </SettingsCard>

      <InstallAppCard />
    </SettingsPageShell>
  )
}
