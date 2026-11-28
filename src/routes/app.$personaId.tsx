import { Outlet, createFileRoute, notFound } from '@tanstack/react-router'
import { SessionList } from '#/components/session-list'
import { getPersona } from '#/lib/mock'

export const Route = createFileRoute('/app/$personaId')({
  loader: ({ params }) => {
    const persona = getPersona(params.personaId)
    if (!persona) throw notFound()
    return { persona }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.persona.name ?? 'Chat'} · Personas` }],
  }),
  component: PersonaLayout,
})

function PersonaLayout() {
  const { persona } = Route.useLoaderData()
  return (
    <>
      <SessionList persona={persona} />
      <Outlet />
    </>
  )
}
