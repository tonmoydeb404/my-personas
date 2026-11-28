import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ResponsiveDialog } from '#/components'
import { useProfile, useUpdateProfile, useVault } from '#/data'
import { ForgotPassphrase, VaultSetupForm, VaultUnlockForm } from '#/features/vault'
import { NameStep } from './name-step'

/**
 * The required onboarding modal (spec 07). It cannot be dismissed and stays up until
 * the user has confirmed their name (once) and their key vault is unlocked (every session,
 * unless this device remembers the vault key).
 *
 * Steps:
 *  - name:        the profile is not onboarded yet and the name has not been confirmed this visit
 *  - create:      no vault exists, so the user sets a passphrase
 *  - unlock:      a vault exists, so the user enters the passphrase (or chooses "forgot")
 * Once the name is confirmed and the vault is unlocked, completion is recorded on the profile.
 */
export function OnboardingDialog() {
  const vault = useVault()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const [nameConfirmed, setNameConfirmed] = useState(false)
  const [forgetting, setForgetting] = useState(false)
  const markedComplete = useRef(false)

  const unlocked = vault.status === 'unlocked'

  // Record completion once, after both steps are done.
  useEffect(() => {
    if (!profile || profile.onboardedAt || !nameConfirmed || !unlocked || markedComplete.current) return
    markedComplete.current = true
    update.mutate({ onboardedAt: new Date().toISOString() })
  }, [profile, nameConfirmed, unlocked, update])

  // Wait until we know both the profile and the vault state.
  if (!profile || vault.status === 'loading') return null

  const needsName = !profile.onboardedAt && !nameConfirmed
  if (unlocked && !needsName) return null

  let title: string
  let description: string | undefined
  let body: ReactNode
  if (needsName) {
    title = 'Welcome'
    description = 'Let’s get you set up. It only takes a minute.'
    body = <NameStep onDone={() => setNameConfirmed(true)} />
  } else if (vault.status === 'no-vault') {
    title = 'Create your key vault'
    description = 'This protects the API keys you add.'
    body = <VaultSetupForm autoFocus />
  } else if (forgetting) {
    title = 'Delete your saved keys?'
    body = <ForgotPassphrase onCancel={() => setForgetting(false)} />
  } else {
    title = 'Unlock your key vault'
    description = 'Enter your passphrase to use your saved providers.'
    body = <VaultUnlockForm autoFocus onForgot={() => setForgetting(true)} />
  }

  return (
    <ResponsiveDialog title={title} description={description}>
      {body}
    </ResponsiveDialog>
  )
}
