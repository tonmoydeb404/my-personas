import { useState } from 'react'
import { dangerButton, ErrorText, secondaryButton } from '#/components'
import { useVault } from '#/data'

/**
 * Confirmation for a forgotten passphrase. Nothing can be recovered (spec 06), so the
 * only way forward is deleting the vault and every saved key; the user then sets a new passphrase.
 * Cancel is the safe default and gets the autofocus.
 */
export function ForgotPassphrase({ onCancel }: { onCancel: () => void }) {
  const vault = useVault()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleReset = async () => {
    setError(null)
    setBusy(true)
    try {
      await vault.reset()
    } catch {
      setError('Couldn’t delete your keys. Check your connection and try again.')
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-[15px] leading-relaxed text-ink-2">
        Your keys are encrypted with your passphrase, so we can’t recover them. You can delete the
        vault and every saved key, then set a new passphrase and add your keys again.
      </p>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" autoFocus onClick={onCancel} className={secondaryButton}>
          Go back
        </button>
        <button type="button" disabled={busy} onClick={() => void handleReset()} className={dangerButton}>
          {busy ? 'Deleting…' : 'Delete keys and start over'}
        </button>
      </div>
    </div>
  )
}
