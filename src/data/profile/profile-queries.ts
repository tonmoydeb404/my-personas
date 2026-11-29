import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { VaultRecord } from '#/lib/vault'
import { useCurrentUser } from '../session'
import { getProfile, saveVaultRecord, updateProfile } from './profile-repository'

export const profileKeys = { all: ['profile'] as const }

export function useProfile() {
  const user = useCurrentUser()
  return useQuery({ queryKey: profileKeys.all, queryFn: () => getProfile(user) })
}

/** Saves or clears the vault record on the profile. Needs the profile to be loaded. */
export function useSaveVaultRecord() {
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  return useMutation({
    mutationFn: (record: VaultRecord | null) => {
      if (!profile) throw new Error('Profile not loaded.')
      return saveVaultRecord(profile.id, record)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}

/**
 * Saves the display name and/or marks onboarding complete. Existing settings keys are kept.
 * Needs the profile to be loaded.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  return useMutation({
    mutationFn: (changes: { displayName?: string; onboardedAt?: string }) => {
      if (!profile) throw new Error('Profile not loaded.')
      return updateProfile(profile.id, {
        ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
        ...(changes.onboardedAt ? { settings: { ...profile.settings, onboardedAt: changes.onboardedAt } } : {}),
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}

/** Turns style adaptation on or off for one persona (spec 15). */
export function useSetAdaptationOff() {
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  return useMutation({
    mutationFn: (input: { personaId: string; off: boolean }) => {
      if (!profile) throw new Error('Profile not loaded.')
      const current = new Set(profile.adaptationOff)
      if (input.off) current.add(input.personaId)
      else current.delete(input.personaId)
      return updateProfile(profile.id, { settings: { ...profile.settings, adaptationOff: [...current] } })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}
