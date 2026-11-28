import { useState } from 'react'
import { Alert, AlertDescription, Badge, Button, Spinner } from '#/components'
import { useVault } from '#/data'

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
      <div role="status" className="flex flex-wrap items-center gap-2">
        <Badge>Unlocked</Badge>
        {vault.remembered && <Badge variant="secondary">Remembered on this device</Badge>}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={() => void vault.lock()}>
          Lock now
        </Button>
        {confirmReset ? (
          <>
            <span className="text-sm text-muted-foreground">Delete the vault and all saved keys?</span>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void handleReset()}>
              {busy && <Spinner data-icon="inline-start" />}
              {busy ? 'Resetting…' : 'Yes, reset'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <Button type="button" variant="destructive" onClick={() => setConfirmReset(true)}>
            Reset vault
          </Button>
        )}
      </div>
    </div>
  )
}
