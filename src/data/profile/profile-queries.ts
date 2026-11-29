import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ModelRef } from '../personas/persona'
import type { VaultRecord } from '#/lib/vault'
import { useCurrentUser } from '../session'
import { getProfile, saveVaultRecord, updateProfile } from './profile-repository'
import type { LastModelSection, LastModels } from './profile'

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

/**
 * Remembers the last model used in one picker section (spec 25): the draft card after a
 * successful generation, the persona form's slots after a save. Pass `model: null` to forget
 * a section. Needs the profile to be loaded.
 */
export function useRememberModel() {
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  return useMutation({
    mutationFn: (input: { section: LastModelSection; model: ModelRef | null }) => {
      if (!profile) throw new Error('Profile not loaded.')
      const next: LastModels = { ...profile.lastModels }
      if (input.model) next[input.section] = input.model
      else delete next[input.section]
      return updateProfile(profile.id, { settings: { ...profile.settings, lastModels: next } })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}
