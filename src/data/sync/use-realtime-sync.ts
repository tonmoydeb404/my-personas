import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { subscribeToTables, TABLES } from '#/lib/appwrite'
import { chatKeys, messageKeys } from '../chats'
import { personaKeys } from '../personas'

/**
 * Keeps the cache fresh across tabs and devices.
 *
 * Any change to a persona, chat or message makes the matching queries refetch.
 * Events never edit the cache directly: invalidating is simpler and always
 * correct, at the cost of one redundant refetch after the user's own writes.
 */
export function useRealtimeSync(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    return subscribeToTables([TABLES.personas, TABLES.chats, TABLES.messages], (event) => {
      const touches = (table: string) => event.events.some((e) => e.includes(`.tables.${table}.`))
      if (touches(TABLES.personas)) void queryClient.invalidateQueries({ queryKey: personaKeys.all })
      if (touches(TABLES.chats)) void queryClient.invalidateQueries({ queryKey: chatKeys.all })
      if (touches(TABLES.messages)) {
        void queryClient.invalidateQueries({ queryKey: messageKeys.all })
        void queryClient.invalidateQueries({ queryKey: chatKeys.all })
      }
    })
  }, [queryClient])
}
