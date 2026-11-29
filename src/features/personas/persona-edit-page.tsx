import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import { Badge, Button, StatusPane } from '#/components'
import { usePersona } from '#/data'
import { PersonaFields } from './persona-form'
import { PersonaManageSection } from './persona-manage-section'

/**
 * Opens the persona editor page (spec 20). Replaces the old edit modal: a page can host the same
 * "Draft with AI" card as creation, so AI-updating a persona later needs no new layout. Used from
 * the chat header menu, the chat list and the setup notices.
 */
export function useEditPersona(): () => void {
  const navigate = useNavigate()
  const { personaId } = useParams({ strict: false })
  return () => {
    if (personaId)
      void navigate({ to: '/app/$personaId/edit', params: { personaId } })
  }
}

/**
 * The edit-persona page (spec 20): the same full-width workspace as the create page, prefilled
 * with the persona. Lives under `/app/$personaId`, so the sessions pane stays beside it on
 * desktop; on phones it is its own screen.
 */
export function PersonaEditPage({ personaId }: { personaId: string }) {
  const { data: persona, isPending } = usePersona(personaId)

  if (isPending) return <StatusPane title="Loading…" />
  if (!persona) {
    return (
      <StatusPane
        title="Persona not found"
        body="It may have been removed, or the link is wrong."
        action={
          <Link
            to="/app"
            className="font-medium text-brand-ink underline underline-offset-4"
          >
            Back to your personas
          </Link>
        }
      />
    )
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b px-2 md:px-6">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/app/$personaId" params={{ personaId }} aria-label="Back">
            <ChevronLeftIcon />
          </Link>
        </Button>
        <h1 className="m-0 min-w-0 truncate text-lg font-medium tracking-[-0.008em]">
          Edit {persona.name}
        </h1>
        {persona.archived && <Badge>Archived</Badge>}
      </header>
      <PersonaFields persona={persona} drafting />
      <PersonaManageSection persona={persona} />
    </section>
  )
}
