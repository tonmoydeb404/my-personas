import { createFileRoute } from '@tanstack/react-router'
import { StatusPane } from '#/components'
import { PersonaForm } from '#/features/personas'
import { usePersona } from '#/data'

export const Route = createFileRoute('/app/personas/$personaId/edit')({
  head: () => ({ meta: [{ title: 'Edit persona · Personas' }] }),
  component: EditPersona,
})

function EditPersona() {
  const { personaId } = Route.useParams()
  const { data: persona, isPending } = usePersona(personaId)
  if (isPending) return <StatusPane title="Loading…" />
  if (!persona) return <StatusPane title="Persona not found" />
  return <PersonaForm persona={persona} />
}
