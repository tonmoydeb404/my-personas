import { useState } from 'react'
import { PinIcon, PinOffIcon, Trash2Icon, PencilIcon, CheckIcon, XIcon } from 'lucide-react'
import { Badge, Button, Textarea } from '#/components'
import {
  useChatMemories,
  useEditMemory,
  usePersonaMemories,
  useRemoveMemory,
  useToggleMemoryPin,
} from '#/data'
import type { Chat, Memory, Persona } from '#/data'

const importanceFormat = new Intl.NumberFormat()

function MemoryRow({ memory }: { memory: Memory }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(memory.text)
  const edit = useEditMemory()
  const togglePin = useToggleMemoryPin(memory.scope === 'chat' ? memory.scopeId : '')
  const remove = useRemoveMemory()

  return (
    <li className="flex flex-col gap-1.5 py-2">
      {editing ? (
        <div className="flex flex-col gap-2">
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} aria-label="Edit memory" />
          <div className="flex gap-1">
            <Button
              size="icon-sm"
              aria-label="Save memory"
              disabled={edit.isPending || !draft.trim()}
              onClick={() =>
                void edit
                  .mutateAsync({ id: memory.id, text: draft.trim() })
                  .then(() => setEditing(false))
                  .catch(() => {})
              }
            >
              <CheckIcon />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Cancel editing"
              onClick={() => {
                setDraft(memory.text)
                setEditing(false)
              }}
            >
              <XIcon />
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="m-0 text-[14.5px] leading-snug break-words">{memory.text}</p>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Badge variant="secondary" className="capitalize">
              {memory.kind}
            </Badge>
            <span className="text-xs" title="Importance">
              {importanceFormat.format(memory.importance)}/5
            </span>
            {memory.userEdited && <span className="text-xs">edited</span>}
            <span className="ml-auto flex gap-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={memory.pinned ? 'Unpin memory' : 'Pin memory'}
                onClick={() => void togglePin.mutateAsync({ id: memory.id, pinned: !memory.pinned }).catch(() => {})}
              >
                {memory.pinned ? <PinOffIcon /> : <PinIcon />}
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Edit memory" onClick={() => setEditing(true)}>
                <PencilIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Forget memory"
                onClick={() => void remove.mutateAsync(memory.id).catch(() => {})}
              >
                <Trash2Icon />
              </Button>
            </span>
          </div>
        </>
      )}
    </li>
  )
}

function MemoryGroup({ title, memories }: { title: string; memories: ReadonlyArray<Memory> }) {
  return (
    <div>
      <h4 className="m-0 mb-1 text-[13px] font-medium text-muted-foreground">{title}</h4>
      {memories.length === 0 ? (
        <p className="m-0 py-1 text-[13.5px] text-muted-foreground">Nothing yet.</p>
      ) : (
        <ul className="m-0 divide-y divide-border p-0 list-none">
          {memories.map((m) => (
            <MemoryRow key={m.id} memory={m} />
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * "What I remember" (spec 14): every stored memory for this persona, by tier, editable and
 * deletable — memory stays visible and correctable in the UI (architecture principle 4).
 */
export function RememberPanel({ persona, chat }: { persona: Persona; chat: Chat }) {
  const { data: personaMemories } = usePersonaMemories(persona.id)
  const { data: chatMemories } = useChatMemories(chat.id)
  const pinnedFirst = (list: ReadonlyArray<Memory>) =>
    [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="flex flex-col gap-4">
      {persona.isolated && (
        <p className="m-0 text-[13px] text-muted-foreground">
          This persona is isolated: it never reads your global memories.
        </p>
      )}
      {!persona.isolated && (
        <MemoryGroup title="About you" memories={pinnedFirst(personaMemories?.user ?? [])} />
      )}
      <MemoryGroup title={`About ${persona.name}`} memories={pinnedFirst(personaMemories?.persona ?? [])} />
      <MemoryGroup title="This chat" memories={pinnedFirst(chatMemories ?? [])} />
      <p className="m-0 text-[12.5px] leading-relaxed text-muted-foreground">
        The persona only "knows" what is listed here. Edit or forget anything that is wrong.
      </p>
    </div>
  )
}
