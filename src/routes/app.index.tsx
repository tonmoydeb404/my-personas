import { Link, createFileRoute } from '@tanstack/react-router'
import { Button, EmptyPane } from '#/components'
import { PersonaList } from '#/features/personas'
import { usePersonas } from '#/data'

export const Route = createFileRoute('/app/')({ component: AppHome })

function AppHome() {
  const { data: personas = [], isPending } = usePersonas()
  const hasPersonas = isPending || personas.length > 0
  return (
    <>
      <PersonaList />
      <EmptyPane
        title={hasPersonas ? 'Pick a persona' : 'Create your first persona'}
        body={
          hasPersonas
            ? 'Choose someone from the left to see your chats with them.'
            : 'Describe who you want to talk to. A coach, an editor, a friend.'
        }
        action={
          hasPersonas ? undefined : (
            <Button asChild>
              <Link to="/app/personas/new">New persona</Link>
            </Button>
          )
        }
      />
    </>
  )
}
