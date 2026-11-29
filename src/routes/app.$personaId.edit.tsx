import { createFileRoute } from '@tanstack/react-router'
import { PersonaEditPage } from '#/features/personas'

export const Route = createFileRoute('/app/$personaId/edit')({
  head: () => ({ meta: [{ title: 'Edit persona · Personas' }] }),
  component: EditPersonaRoute,
})

function EditPersonaRoute() {
  const { personaId } = Route.useParams()
  return <PersonaEditPage personaId={personaId} />
}
