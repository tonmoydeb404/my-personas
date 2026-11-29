import { Link } from '@tanstack/react-router'
import { Alert, AlertDescription, Button } from '#/components'
import { useEditPersona } from '#/features/personas'
import type { ChatModelResolution } from '#/data'

/**
 * Shown in place of a working composer when the persona cannot reply yet: no provider key,
 * no model chosen, or the chosen connection was removed. Each case points to where it is fixed.
 * Copy names the persona, not the machinery (spec 36).
 */
export function SetupNotice({
  resolution,
  personaName,
}: {
  resolution: Exclude<ChatModelResolution, { status: 'ready' }>
  personaName: string
}) {
  const editPersona = useEditPersona()
  return (
    <Alert role="status" className="mx-auto mb-2 max-w-[640px]">
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {resolution.status === 'no-connections' ? (
          <>
            <span>Connect a service before {personaName} can reply.</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/app/settings/connections">Open Settings</Link>
            </Button>
          </>
        ) : (
          <>
            <span>
              {resolution.status === 'no-model'
                ? `${personaName} isn’t set up to reply yet.`
                : `The service ${personaName} used was removed. Pick another.`}
            </span>
            <Button size="sm" variant="outline" onClick={editPersona}>
              Finish setup
            </Button>
          </>
        )}
      </AlertDescription>
    </Alert>
  )
}
