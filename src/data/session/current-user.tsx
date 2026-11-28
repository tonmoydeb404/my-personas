import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { AppUser } from '#/lib/appwrite'

const CurrentUserContext = createContext<AppUser | null>(null)

/** Makes the signed-in user available to data hooks. Mounted once by the `/app` shell. */
export function CurrentUserProvider({ user, children }: { user: AppUser; children: ReactNode }) {
  return <CurrentUserContext.Provider value={user}>{children}</CurrentUserContext.Provider>
}

/** The signed-in user. Throws outside `/app`, where there is no guaranteed session. */
export function useCurrentUser(): AppUser {
  const user = useContext(CurrentUserContext)
  if (!user) throw new Error('useCurrentUser must be used inside <CurrentUserProvider>.')
  return user
}
