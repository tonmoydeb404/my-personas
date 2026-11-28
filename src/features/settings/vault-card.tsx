import { useVault } from '#/data'
import { VaultSetupForm, VaultUnlockForm } from '#/features/vault'
import { VaultUnlockedPanel } from './vault-unlocked-panel'
import { SettingsCard } from './settings-ui'

/** The key vault section: shows setup, unlock or management depending on the vault state. */
export function VaultCard() {
  const { status } = useVault()
  return (
    <SettingsCard
      title="Key vault"
      description="Keeps your provider API keys encrypted, so they sync across your devices without anyone else being able to read them."
    >
      {status === 'loading' && <p className="m-0 text-[15px] text-ink-3">Loading…</p>}
      {status === 'no-vault' && <VaultSetupForm />}
      {status === 'locked' && <VaultUnlockForm />}
      {status === 'unlocked' && <VaultUnlockedPanel />}
    </SettingsCard>
  )
}
