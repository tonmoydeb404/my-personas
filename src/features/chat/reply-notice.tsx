import { Link } from '@tanstack/react-router'
import { Alert, AlertDescription, Button } from '#/components'
import type { ChatError } from '#/lib/chat'

/**
 * Explains why a reply failed, says what to do about it, and offers a retry.
 * The user's message stays in the thread; Retry asks the model again without resending it.
 */
export function ReplyNotice({
  error,
  personaId,
  onRetry,
}: {
  error: ChatError
  personaId: string
  onRetry: () => void
}) {
  return (
    <Alert variant="destructive" className="mx-auto mb-2 max-w-[640px]">
      <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>{error.message}</span>
        <span className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Retry
          </Button>
          {error.kind === 'invalid-key' && (
            <Button asChild size="sm" variant="ghost">
              <Link to="/app/settings/connections">Update the key</Link>
            </Button>
          )}
          {error.kind === 'model-not-found' && (
            <Button asChild size="sm" variant="ghost">
              <Link to="/app/personas/$personaId/edit" params={{ personaId }}>
                Change the model
              </Link>
            </Button>
          )}
        </span>
      </AlertDescription>
    </Alert>
  )
}
