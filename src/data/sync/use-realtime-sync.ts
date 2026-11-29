import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { subscribeToTables, TABLES } from '#/lib/appwrite'
import { chatKeys, messageKeys } from '../chats'
import { connectionKeys } from '../connections'
import { memoryKeys } from '../memories'
import { personaKeys } from '../personas'
import { profileKeys } from '../profile'
import { styleCardKeys } from '../style-cards'

/**
 * Keeps the cache fresh across tabs and devices.
 *
 * Any change to a persona, chat, message, connection or profile makes the matching queries refetch.
 * This is also how a vault created or reset on another device shows up here.
 * Events never edit the cache directly: invalidating is simpler and always
 * correct, at the cost of one redundant refetch after the user's own writes.
 */
export function useRealtimeSync(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    return subscribeToTables(
      [
        TABLES.personas,
        TABLES.chats,
        TABLES.messages,
        TABLES.memories,
        TABLES.providerConfigs,
        TABLES.profiles,
        TABLES.styleCards,
      ],
      (event) => {
        const touches = (table: string) =>
          event.events.some((e) => e.includes(`.tables.${table}.`))
        if (touches(TABLES.personas))
          void queryClient.invalidateQueries({ queryKey: personaKeys.all })
        if (touches(TABLES.chats))
          void queryClient.invalidateQueries({ queryKey: chatKeys.all })
        if (touches(TABLES.messages)) {
          void queryClient.invalidateQueries({ queryKey: messageKeys.all })
          void queryClient.invalidateQueries({ queryKey: chatKeys.all })
        }
        if (touches(TABLES.memories))
          void queryClient.invalidateQueries({ queryKey: memoryKeys.all })
        if (touches(TABLES.styleCards))
          void queryClient.invalidateQueries({ queryKey: styleCardKeys.all })
        if (touches(TABLES.providerConfigs))
          void queryClient.invalidateQueries({ queryKey: connectionKeys.all })
        if (touches(TABLES.profiles))
          void queryClient.invalidateQueries({ queryKey: profileKeys.all })
      },
    )
  }, [queryClient])
}
