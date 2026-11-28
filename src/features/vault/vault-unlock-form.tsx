import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Button,
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Spinner,
} from '#/components'
import { useVault } from '#/data'

/**
 * Unlock a locked vault with the passphrase. Used by onboarding and by Settings.
 *
 * @param autoFocus - focus the field on mount (onboarding does; Settings does not).
 * @param onForgot - when given, shows a "Forgot passphrase?" link that calls it.
 */
export function VaultUnlockForm({
  autoFocus = false,
  onForgot,
}: {
  autoFocus?: boolean
  onForgot?: () => void
}) {
  const vault = useVault()
  const id = useId()
  const [passphrase, setPassphrase] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const ok = await vault.unlockWithPassphrase(passphrase, remember)
      if (!ok) setError('That passphrase isn’t right.')
    } catch {
      setError('Couldn’t unlock the vault. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)}>
      <FieldGroup>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={`${id}-pass`}>Vault passphrase</FieldLabel>
          <Input
            id={`${id}-pass`}
            type="password"
            name="vault-passphrase"
            autoComplete="current-password"
            autoFocus={autoFocus}
            aria-invalid={error ? true : undefined}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
          />
          <FieldError>{error}</FieldError>
        </Field>
        <Field orientation="horizontal">
          <Checkbox id={`${id}-remember`} checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
          <FieldContent>
            <FieldLabel htmlFor={`${id}-remember`} className="font-normal">
              Don’t ask for my passphrase again on this device
            </FieldLabel>
            <FieldDescription>
              Saves an unlock key in this browser. Anyone who can use this browser can open your vault, so
              only turn it on for a device you trust.
            </FieldDescription>
          </FieldContent>
        </Field>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" disabled={busy || !passphrase}>
            {busy && <Spinner data-icon="inline-start" />}
            {busy ? 'Unlocking…' : 'Unlock'}
          </Button>
          {onForgot && (
            <Button type="button" variant="link" onClick={onForgot} className="px-0 text-muted-foreground">
              Forgot passphrase?
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  )
}
