import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArchiveIcon, ArchiveRestoreIcon, Trash2Icon } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  FieldError,
  Spinner,
} from '#/components'
import { useArchivePersona, useDeletePersona } from '#/data'
import type { Persona } from '#/data'

function DeletePersonaDialog({
  persona,
  onClose,
}: {
  persona: Persona
  onClose: () => void
}) {
  const navigate = useNavigate()
  const remove = useDeletePersona()
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setFailed(false)
    try {
      await remove.mutateAsync(persona.id)
      await navigate({ to: '/app' })
    } catch {
      setFailed(true)
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this persona?</AlertDialogTitle>
          <AlertDialogDescription>
            {`“${persona.name}” and all of their chats and messages will be removed. This can’t be undone.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{failed ? 'Couldn’t delete the persona. Try again.' : null}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            // Keep the dialog open while deleting: large chats cascade slowly (spec 28).
            onClick={(event) => {
              event.preventDefault()
              void confirm()
            }}
          >
            {remove.isPending && <Spinner data-icon="inline-start" />}
            Delete persona
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Archive and delete controls at the bottom of the persona edit page (spec 28). One home for
 * both actions on desktop and mobile: the rail and list rows have no room for per-persona menus.
 */
export function PersonaManageSection({ persona }: { persona: Persona }) {
  const [confirming, setConfirming] = useState(false)
  const [archiveFailed, setArchiveFailed] = useState(false)
  const archive = useArchivePersona()

  const toggleArchive = async () => {
    setArchiveFailed(false)
    try {
      await archive.mutateAsync({ personaId: persona.id, archived: !persona.archived })
    } catch {
      setArchiveFailed(true)
    }
  }

  return (
    <div className="shrink-0 border-t px-4 py-5 md:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        <Button variant="outline" disabled={archive.isPending} onClick={() => void toggleArchive()}>
          {archive.isPending && <Spinner data-icon="inline-start" />}
          {persona.archived ? (
            <ArchiveRestoreIcon data-icon="inline-start" />
          ) : (
            <ArchiveIcon data-icon="inline-start" />
          )}
          {persona.archived ? 'Unarchive persona' : 'Archive persona'}
        </Button>
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          <Trash2Icon data-icon="inline-start" />
          Delete persona
        </Button>
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {persona.archived
            ? 'Archived: hidden from your lists, but their chats stay.'
            : 'Archiving hides a persona from your lists without touching its chats.'}
        </p>
        <FieldError>{archiveFailed ? 'Couldn’t update the persona. Try again.' : null}</FieldError>
      </div>
      {confirming && <DeletePersonaDialog persona={persona} onClose={() => setConfirming(false)} />}
    </div>
  )
}
