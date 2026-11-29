import { createFileRoute } from '@tanstack/react-router'
import { PersonaForm } from '#/features/personas'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/personas/new')({
  head: () => ({ meta: [{ title: `New persona · ${APP_NAME}` }] }),
  component: () => <PersonaForm />,
})
