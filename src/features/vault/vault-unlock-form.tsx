import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorText, Field, fieldClass, primaryButton } from '#/components'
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
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <Field label="Vault passphrase">
        <input
          type="password"
          name="vault-passphrase"
          autoComplete="current-password"
          autoFocus={autoFocus}
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <label className="flex items-center gap-2.5 text-[15px]">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-accent" />
        Keep this vault unlocked on this device
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" disabled={busy || !passphrase} className={primaryButton}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
        {onForgot && (
          <button type="button" onClick={onForgot} className="text-[15px] text-ink-2 underline underline-offset-4 hover:text-ink">
            Forgot passphrase?
          </button>
        )}
      </div>
    </form>
  )
}
