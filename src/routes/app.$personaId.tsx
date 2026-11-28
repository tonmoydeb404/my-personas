import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { StatusPane } from '#/components'
import { SessionList } from '#/features/chat'
import { EditPersonaProvider } from '#/features/personas'
import { usePersona } from '#/data'

export const Route = createFileRoute('/app/$personaId')({ component: PersonaLayout })

function PersonaLayout() {
  const { personaId } = Route.useParams()
  const { data: persona, isPending } = usePersona(personaId)

  if (isPending) return <StatusPane title="Loading…" />
  if (!persona) {
    return (
      <StatusPane
        title="Persona not found"
        body="It may have been removed, or the link is wrong."
        action={
          <Link to="/app" className="font-medium text-brand-ink underline underline-offset-4">
            Back to your personas
          </Link>
        }
      />
    )
  }

  return (
    <EditPersonaProvider persona={persona}>
      <SessionList persona={persona} />
      <Outlet />
    </EditPersonaProvider>
  )
}
