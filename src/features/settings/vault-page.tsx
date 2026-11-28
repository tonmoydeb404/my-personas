import { Skeleton } from '#/components'
import { useVault } from '#/data'
import { VaultSetupForm, VaultUnlockForm } from '#/features/vault'
import { SettingsPageShell } from './settings-page-shell'
import { SettingsCard } from './settings-ui'
import { VaultUnlockedPanel } from './vault-unlocked-panel'

/** The key vault: create, unlock, lock or reset. Onboarding normally handles the first two. */
export function VaultPage() {
  const { status } = useVault()
  return (
    <SettingsPageShell title="Key vault">
      <SettingsCard description="Keeps your provider API keys encrypted, so they sync across your devices without anyone else being able to read them.">
        {status === 'loading' && <Skeleton className="h-9 w-40" />}
        {status === 'no-vault' && <VaultSetupForm />}
        {status === 'locked' && <VaultUnlockForm />}
        {status === 'unlocked' && <VaultUnlockedPanel />}
      </SettingsCard>
    </SettingsPageShell>
  )
}
