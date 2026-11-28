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
import { validatePassphrase } from '#/lib/vault'

/**
 * Create the vault with a passphrase. Used by onboarding and by Settings.
 *
 * @param autoFocus - focus the first field on mount (onboarding does; Settings does not).
 */
export function VaultSetupForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const vault = useVault()
  const id = useId()
  const [passphrase, setPassphrase] = useState('')
  const [confirm, setConfirm] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = validatePassphrase(passphrase)
    if (problem) return setError(problem)
    if (passphrase !== confirm) return setError('The two passphrases don’t match.')

    setError(null)
    setBusy(true)
    try {
      await vault.setup(passphrase, remember)
    } catch {
      setError('Couldn’t create the vault. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)}>
      <FieldGroup>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          Your API keys are encrypted in this browser before they are saved. Nobody else can read them,
          including us. <strong className="text-foreground">If you forget this passphrase it can’t be recovered</strong>,
          and you would need to enter your keys again.
        </p>
        <Field>
          <FieldLabel htmlFor={`${id}-pass`}>Vault passphrase</FieldLabel>
          <Input
            id={`${id}-pass`}
            type="password"
            name="vault-passphrase"
            autoComplete="new-password"
            autoFocus={autoFocus}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
          />
          <FieldDescription>Pick something you’ll remember. A longer one is harder to guess.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-confirm`}>Confirm passphrase</FieldLabel>
          <Input
            id={`${id}-confirm`}
            type="password"
            name="vault-passphrase-confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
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
        <FieldError>{error}</FieldError>
        <Button type="submit" disabled={busy} className="self-start">
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? 'Creating…' : 'Create vault'}
        </Button>
      </FieldGroup>
    </form>
  )
}
