import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  GoogleIcon,
  SparkMark,
  Spinner,
} from '#/components'
import { SiteHeader } from '#/features/site'
import { APP_NAME } from '#/lib'
import { signInWithGoogle } from '#/lib/appwrite'

/**
 * Sign-in page. Google is the only sign-in method.
 *
 * @param failed - true when Appwrite sent the user back after a failed sign-in.
 */
export function AuthPage({ failed = false }: { failed?: boolean }) {
  const [redirecting, setRedirecting] = useState(false)

  const handleSignIn = () => {
    setRedirecting(true)
    signInWithGoogle()
  }

  return (
    <div className="wallpaper flex min-h-dvh flex-col">
      <SiteHeader showAuthLinks={false} />
      <main id="main" className="flex flex-1 items-center justify-center px-5 pt-4 pb-24">
        <Card className="w-full max-w-sm text-center">
          <CardHeader className="items-center gap-3">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-primary">
              <SparkMark size={34} />
            </span>
            <CardTitle>
              <h1 className="m-0 font-display text-3xl font-bold tracking-[-0.025em] text-balance">
                Sign in to <span translate="no">{APP_NAME}</span>
              </h1>
            </CardTitle>
            <CardDescription className="text-pretty">
              Your personas and chats sync across every device you use.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {failed && (
              <Alert variant="destructive">
                <AlertDescription>Google sign-in didn’t complete. Try again.</AlertDescription>
              </Alert>
            )}
            <Button
              variant="outline"
              size="lg"
              onClick={handleSignIn}
              disabled={redirecting}
              className="w-full"
            >
              {redirecting ? <Spinner data-icon="inline-start" /> : <GoogleIcon />}
              {redirecting ? 'Redirecting to Google…' : 'Continue with Google'}
            </Button>
          </CardContent>
          <CardFooter className="justify-center text-center text-[13.5px] leading-relaxed text-muted-foreground">
            <p className="m-0">
              By continuing, you agree to the{' '}
              <Link to="/terms" className="text-foreground underline underline-offset-4">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-foreground underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
          </CardFooter>
        </Card>
      </main>
    </div>
  )
}
