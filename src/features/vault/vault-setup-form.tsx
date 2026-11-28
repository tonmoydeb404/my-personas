import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorText, Field, fieldClass, primaryButton } from '#/components'
import { useVault } from '#/data'
import { validatePassphrase } from '#/lib/vault'

/**
 * Create the vault with a passphrase. Used by onboarding and by Settings.
 *
 * @param autoFocus - focus the first field on mount (onboarding does; Settings does not).
 */
export function VaultSetupForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const vault = useVault()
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
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <p className="m-0 text-[15px] leading-relaxed text-ink-2">
        Your API keys are encrypted in this browser before they are saved. Nobody else can read them,
        including us. <strong>If you forget this passphrase it can’t be recovered</strong>, and you would
        need to enter your keys again.
      </p>
      <Field label="Vault passphrase" hint="At least 12 characters. A few random words work well.">
        <input
          type="password"
          name="vault-passphrase"
          autoComplete="new-password"
          autoFocus={autoFocus}
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <Field label="Confirm passphrase">
        <input
          type="password"
          name="vault-passphrase-confirm"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <label className="flex items-center gap-2.5 text-[15px]">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-accent" />
        Keep this vault unlocked on this device
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <button type="submit" disabled={busy} className={`${primaryButton} self-start`}>
        {busy ? 'Creating…' : 'Create vault'}
      </button>
    </form>
  )
}
