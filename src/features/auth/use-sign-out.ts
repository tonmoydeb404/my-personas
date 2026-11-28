import { useNavigate } from '@tanstack/react-router'
import { signOut } from '#/lib/appwrite'

/**
 * Returns a handler that ends the session and sends the user to the sign-in page.
 * If the request fails (for example offline) the user stays signed in and nothing changes.
 */
export function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    try {
      await signOut()
    } catch {
      return
    }
    await navigate({ to: '/auth' })
  }
}
