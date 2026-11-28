import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ResponsiveDialog } from '#/components'
import type { Persona } from '#/data'
import { PersonaFields } from './persona-form'

const EditPersonaContext = createContext<(() => void) | null>(null)

/**
 * Lets anything under a persona's routes open that persona's edit modal (spec 13): the chat header,
 * the chat list and the "choose a model" notices all call `useEditPersona()`. One provider owns the
 * single dialog, so there is no edit page to navigate to.
 */
export function EditPersonaProvider({ persona, children }: { persona: Persona; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const openEditor = useCallback(() => setOpen(true), [])
  const value = useMemo(() => openEditor, [openEditor])

  return (
    <EditPersonaContext value={value}>
      {children}
      {open && (
        <ResponsiveDialog title="Edit persona" description={persona.name} onClose={() => setOpen(false)}>
          <PersonaFields persona={persona} onSaved={() => setOpen(false)} />
        </ResponsiveDialog>
      )}
    </EditPersonaContext>
  )
}

/** Returns a function that opens the edit modal for the current persona. */
export function useEditPersona(): () => void {
  const open = useContext(EditPersonaContext)
  if (!open) throw new Error('useEditPersona must be used inside EditPersonaProvider.')
  return open
}
