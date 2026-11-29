import { createFileRoute } from '@tanstack/react-router'
import { PersonaEditPage } from '#/features/personas'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/$personaId/edit')({
  head: () => ({ meta: [{ title: `Edit persona · ${APP_NAME}` }] }),
  component: EditPersonaRoute,
})

function EditPersonaRoute() {
  const { personaId } = Route.useParams()
  return <PersonaEditPage personaId={personaId} />
}
