import type { ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '#/components'
import { useSignOut } from './use-sign-out'

/**
 * Wraps a button so that pressing it asks "Sign out?" first, and only ends the session on confirm.
 * Signing out is easy to hit by accident on the rail and on the mobile list, so it is never one tap.
 *
 * @param children - the trigger element (a single button).
 */
export function SignOutConfirm({ children }: { children: ReactNode }) {
  const signOut = useSignOut()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out?</AlertDialogTitle>
          <AlertDialogDescription>
            You’ll need to sign in with Google again to get back to your personas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay signed in</AlertDialogCancel>
          <AlertDialogAction onClick={() => void signOut()}>Sign out</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
