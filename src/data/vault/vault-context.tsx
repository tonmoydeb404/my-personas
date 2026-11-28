import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  clearDeviceKey,
  createVault,
  loadDeviceKey,
  saveDeviceKey,
  unlockWithPassphrase as unlockVaultWithPassphrase,
} from '#/lib/vault'
import type { VaultRecord } from '#/lib/vault'
import { connectionKeys, deleteAllConnections } from '../connections'
import { useProfile, useSaveVaultRecord } from '../profile'
import { useCurrentUser } from '../session'

export type VaultStatus = 'loading' | 'no-vault' | 'locked' | 'unlocked'

export type VaultApi = {
  status: VaultStatus
  record: VaultRecord | null
  /** The vault key while unlocked. Only the key-handling code should use it. */
  vaultKey: CryptoKey | null
  /** True when this device remembers the vault key and will unlock automatically. */
  remembered: boolean
  /** Creates a vault protected by a passphrase and leaves it unlocked. */
  setup: (passphrase: string, remember: boolean) => Promise<void>
  /** Returns `false` for a wrong passphrase. */
  unlockWithPassphrase: (
    passphrase: string,
    remember: boolean,
  ) => Promise<boolean>
  /** Locks the vault and makes this device forget the key. */
  lock: () => Promise<void>
  /** Deletes the vault AND every saved connection. Cannot be undone. */
  reset: () => Promise<void>
}

const VaultContext = createContext<VaultApi | null>(null)

/**
 * Owns the vault lifecycle for the signed-in user (spec 06): load the record from
 * the profile, hold the vault key in memory while unlocked, optionally remember it
 * on this device, and expose the actions the settings screen needs.
 */
export function VaultProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  const { data: profile, isPending } = useProfile()
  const saveRecord = useSaveVaultRecord()
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null)
  const [remembered, setRemembered] = useState(false)
  // The vault id for which we have finished looking for a device-remembered key.
  const [deviceCheckedFor, setDeviceCheckedFor] = useState<string | null>(null)

  const record = profile?.vault ?? null
  const recordId = record?.id

  // Unlock automatically when this device remembers the key for the current vault.
  useEffect(() => {
    if (!recordId || vaultKey) return
    let cancelled = false
    void loadDeviceKey(user.$id, recordId).then((key) => {
      if (cancelled) return
      if (key) {
        setVaultKey(key)
        setRemembered(true)
      }
      setDeviceCheckedFor(recordId)
    })
    return () => {
      cancelled = true
    }
  }, [recordId, vaultKey, user.$id])

  const remember = useCallback(
    async (key: CryptoKey, vaultId: string, enabled: boolean) => {
      if (enabled) {
        await saveDeviceKey(user.$id, vaultId, key)
        setRemembered(true)
      }
    },
    [user.$id],
  )

  const api = useMemo<VaultApi>(() => {
    // Until the device-key lookup finishes, report 'loading' so a remembered vault never flashes as locked.
    const lookingForDeviceKey =
      record !== null && !vaultKey && deviceCheckedFor !== record.id
    const status: VaultStatus =
      isPending || lookingForDeviceKey
        ? 'loading'
        : !record
          ? 'no-vault'
          : vaultKey
            ? 'unlocked'
            : 'locked'

    return {
      status,
      record,
      vaultKey,
      remembered,

      setup: async (passphrase, rememberHere) => {
        const created = await createVault(passphrase)
        await saveRecord.mutateAsync(created.record)
        setVaultKey(created.vaultKey)
        await remember(created.vaultKey, created.record.id, rememberHere)
      },

      unlockWithPassphrase: async (passphrase, rememberHere) => {
        if (!record) return false
        const key = await unlockVaultWithPassphrase(record, passphrase)
        if (!key) return false
        setVaultKey(key)
        await remember(key, record.id, rememberHere)
        return true
      },

      lock: async () => {
        await clearDeviceKey(user.$id)
        setRemembered(false)
        setVaultKey(null)
      },

      reset: async () => {
        await deleteAllConnections()
        await saveRecord.mutateAsync(null)
        await clearDeviceKey(user.$id)
        setRemembered(false)
        setVaultKey(null)
        await queryClient.invalidateQueries({ queryKey: connectionKeys.all })
      },
    }
  }, [
    isPending,
    record,
    vaultKey,
    remembered,
    deviceCheckedFor,
    remember,
    saveRecord,
    user.$id,
    queryClient,
  ])

  return <VaultContext.Provider value={api}>{children}</VaultContext.Provider>
}

/** The vault state and actions. Must be used inside `<VaultProvider>`. */
export function useVault(): VaultApi {
  const api = useContext(VaultContext)
  if (!api) throw new Error('useVault must be used inside <VaultProvider>.')
  return api
}
