import { createFileRoute } from '@tanstack/react-router'
import { PersonaForm } from '#/features/personas'

export const Route = createFileRoute('/app/personas/new')({
  head: () => ({ meta: [{ title: 'New persona · Personas' }] }),
  component: () => <PersonaForm />,
})
