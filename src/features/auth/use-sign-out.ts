import { useNavigate } from '@tanstack/react-router'
import { cancelAllReplies } from '#/data'
import { signOut } from '#/lib/appwrite'

/**
 * Returns a handler that ends the session and sends the user to the sign-in page.
 * If the request fails (for example offline) the user stays signed in and nothing changes.
 * Replies are aborted first (spec 40): after sign-out there is no session to write into.
 */
export function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    cancelAllReplies()
    try {
      await signOut()
    } catch {
      return
    }
    await navigate({ to: '/auth' })
  }
}
