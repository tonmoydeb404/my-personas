import { AppwriteException, OAuthProvider } from 'appwrite'
import type { Models } from 'appwrite'
import { account } from './client'
import { ensureProfile } from './profiles'

/** The signed-in Appwrite user. */
export type AppUser = Models.User<Models.Preferences>

const STATE_KEY = 'personas.oauth-state'

/**
 * Returns the current user, or `null` when signed out.
 * Only a 401 means "signed out"; any other error is a real failure and is rethrown.
 */
export async function getCurrentUser(): Promise<AppUser | null> {
  try {
    return await account.get()
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) return null
    throw error
  }
}

/**
 * Starts Google sign-in and redirects the browser away.
 *
 * Uses the OAuth *token* flow (not the session flow): Appwrite redirects back to
 * `/auth/callback` with a one-time `userId` + `secret`, which `completeSignIn`
 * exchanges for a session. This avoids third-party-cookie problems in iOS Safari.
 * A random `state` is stored locally and checked on return to reject forged callbacks.
 */
export function signInWithGoogle(): void {
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  account.createOAuth2Token({
    provider: OAuthProvider.Google,
    success: `${window.location.origin}/auth/callback`,
    failure: `${window.location.origin}/auth?error=oauth_failed`,
    state,
  })
}

/**
 * Finishes sign-in on the callback page: validates `state`, exchanges the
 * one-time token for a session, and makes sure the user's profile row exists.
 * The secret is single-use, so call this exactly once per callback.
 */
export async function completeSignIn(params: {
  userId: string
  secret: string
  state?: string
}): Promise<AppUser> {
  const expected = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  if (!expected || expected !== params.state) {
    throw new Error('Sign-in could not be verified. Please try again.')
  }

  await account.createSession({ userId: params.userId, secret: params.secret })
  const user = await account.get()
  await ensureProfile(user)
  return user
}

/** Ends the current session on this device. */
export async function signOut(): Promise<void> {
  await account.deleteSession({ sessionId: 'current' })
}
