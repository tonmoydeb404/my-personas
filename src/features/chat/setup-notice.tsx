import { Link } from '@tanstack/react-router'
import { Alert, AlertDescription, Button } from '#/components'
import type { ChatModelResolution } from '#/data'

/**
 * Shown in place of a working composer when the persona cannot reply yet: no provider key,
 * no model chosen, or the chosen connection was removed. Each case links to where it is fixed.
 */
export function SetupNotice({
  resolution,
  personaId,
  personaName,
}: {
  resolution: Exclude<ChatModelResolution, { status: 'ready' }>
  personaId: string
  personaName: string
}) {
  return (
    <Alert role="status" className="mx-auto mb-2 max-w-[640px]">
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {resolution.status === 'no-connections' ? (
          <>
            <span>Add a provider key to start chatting.</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/app/settings/connections">Add a connection</Link>
            </Button>
          </>
        ) : (
          <>
            <span>
              {resolution.status === 'no-model'
                ? `Choose a model for ${personaName} to start chatting.`
                : 'The connection this persona used was removed. Choose another.'}
            </span>
            <Button asChild size="sm" variant="outline">
              <Link to="/app/personas/$personaId/edit" params={{ personaId }}>
                Choose a model
              </Link>
            </Button>
          </>
        )}
      </AlertDescription>
    </Alert>
  )
}
