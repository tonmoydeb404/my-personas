import { useState } from 'react'
import { useVault } from '#/data'
import { dangerButton, ErrorText, secondaryButton } from '#/components'

/** Shown while the vault is unlocked: lock it, or reset it (which deletes every saved key). */
export function VaultUnlockedPanel() {
  const vault = useVault()
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleReset = async () => {
    setError(null)
    setBusy(true)
    try {
      await vault.reset()
    } catch {
      setError('Couldn’t reset the vault. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <p role="status" className="m-0 text-[15px] font-medium text-accent-ink">
        Unlocked{vault.remembered ? ' (remembered on this device)' : ''}
      </p>

      {error && <ErrorText>{error}</ErrorText>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void vault.lock()} className={secondaryButton}>
          Lock now
        </button>
        {confirmReset ? (
          <>
            <span className="text-[14.5px] text-ink-2">Delete the vault and all saved keys?</span>
            <button type="button" disabled={busy} onClick={() => void handleReset()} className={dangerButton}>
              {busy ? 'Resetting…' : 'Yes, reset'}
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className={secondaryButton}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className={dangerButton}>
            Reset vault
          </button>
        )}
      </div>
    </div>
  )
}
