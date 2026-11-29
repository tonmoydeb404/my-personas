import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { DownloadIcon, EllipsisVerticalIcon, InfoIcon, TextCursorInputIcon, Trash2Icon, UserPenIcon } from 'lucide-react'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  ResponsiveDialog,
  Spinner,
} from '#/components'
import { useIsMobile } from '#/hooks'
import { useEditPersona } from '#/features/personas'
import { usePwaInstall } from '#/features/pwa'
import { ThemeMenuItems } from '#/features/theme'
import { CHAT_TITLE_MAX, useDeleteChat, useRenameChat } from '#/data'
import type { Chat, Persona } from '#/data'

function RenameDialog({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const id = useId()
  const isMobile = useIsMobile()
  const rename = useRenameChat()
  const [title, setTitle] = useState(chat.title)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const next = title.trim()
    if (!next) return setError('Give the chat a name.')
    if (next === chat.title) return onClose()
    try {
      await rename.mutateAsync({ chatId: chat.id, title: next })
      onClose()
    } catch {
      setError('Couldn’t rename the chat. Try again.')
    }
  }

  return (
    <ResponsiveDialog title="Rename chat" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={id}>Name</FieldLabel>
            <Input
              id={id}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              name="title"
              maxLength={CHAT_TITLE_MAX}
              autoComplete="off"
              // Skipped on phones: it would raise the keyboard over the dialog before anyone asked for it.
              autoFocus={!isMobile}
              onFocus={(e) => e.currentTarget.select()}
            />
          </Field>
          <FieldError>{error}</FieldError>
          <Button type="submit" disabled={rename.isPending} className="self-start">
            {rename.isPending && <Spinner data-icon="inline-start" />}
            Save
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  )
}

function DeleteDialog({ chat, persona, onClose }: { chat: Chat; persona: Persona; onClose: () => void }) {
  const navigate = useNavigate()
  const remove = useDeleteChat()
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setFailed(false)
    try {
      await remove.mutateAsync(chat.id)
      await navigate({
        to: '/app/$personaId',
        params: { personaId: persona.id },
      })
    } catch {
      setFailed(true)
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this chat?</AlertDialogTitle>
          <AlertDialogDescription>
            {`“${chat.title}” and all of its messages will be removed. This can’t be undone.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{failed ? 'Couldn’t delete the chat. Try again.' : null}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            // Keep the dialog open while deleting, and after a failure so the error is seen.
            onClick={(event) => {
              event.preventDefault()
              void confirm()
            }}
          >
            {remove.isPending && <Spinner data-icon="inline-start" />}
            Delete chat
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * The thread header's three-dot menu (spec 13): session details, edit persona, rename and delete
 * the chat, and the theme. Rename and delete open modals owned here.
 */
export function ChatMenu({
  chat,
  persona,
  onShowDetails,
}: {
  chat: Chat
  persona: Persona
  onShowDetails: () => void
}) {
  const editPersona = useEditPersona()
  const { canInstall, openInstall } = usePwaInstall()
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="More">
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={onShowDetails}>
              <InfoIcon /> Session details
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={editPersona}>
              <UserPenIcon /> Edit persona
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDialog('rename')}>
              <TextCursorInputIcon /> Rename chat
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <ThemeMenuItems />
          <DropdownMenuSeparator />
          {canInstall && (
            <DropdownMenuItem onSelect={openInstall}>
              <DownloadIcon /> Install app
            </DropdownMenuItem>
          )}
          <DropdownMenuItem variant="destructive" onSelect={() => setDialog('delete')}>
            <Trash2Icon /> Delete chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === 'rename' && <RenameDialog chat={chat} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteDialog chat={chat} persona={persona} onClose={() => setDialog(null)} />}
    </>
  )
}
