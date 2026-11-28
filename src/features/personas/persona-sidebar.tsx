import { Link, useParams } from '@tanstack/react-router'
import { Avatar, PlusSquareIcon, SettingsIcon, SignOutIcon, SparkMark } from '#/components'
import { useSignOut } from '#/features/auth'
import { personas } from '#/lib'

const toolBtn =
  'flex size-10 items-center justify-center rounded-md text-ink-2 transition-colors duration-250 ease-pop hover:bg-ink/6 hover:text-ink'

/**
 * Desktop-only narrow rail listing every persona as an avatar.
 * Clicking one opens that persona's session list (route /app/$personaId).
 * On mobile the full-width PersonaList is used instead.
 *
 * @param userName - shown as the profile initial at the bottom of the rail.
 */
export function PersonaSidebar({ userName }: { userName: string }) {
  const { personaId } = useParams({ strict: false })
  const signOut = useSignOut()

  return (
    <nav
      aria-label="Personas"
      className="hidden w-[72px] shrink-0 flex-col items-center border-r border-line bg-rail pt-3 pb-4 md:flex"
    >
      <Link
        to="/app"
        aria-label="All personas"
        className="flex size-10 items-center justify-center rounded-md bg-accent shadow-[0_4px_10px_-4px_rgba(15,125,118,0.55)]"
      >
        <SparkMark size={26} />
      </Link>

      <div className="my-3 h-px w-8 bg-line" />

      <ul className="no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-x-hidden overflow-y-auto py-1">
        {personas.map((p) => {
          const active = p.id === personaId
          return (
            <li key={p.id} className="relative">
              <Link
                to="/app/$personaId"
                params={{ personaId: p.id }}
                aria-label={p.unread ? `${p.name}, ${p.unread} unread` : p.name}
                aria-current={active ? 'page' : undefined}
                title={p.name}
                className={`relative flex rounded-full p-[3px] transition duration-250 ease-pop ${
                  active ? 'ring-2 ring-accent' : 'hover:scale-105'
                }`}
              >
                <Avatar name={p.name} tint={p.tint} size={42} />
                {p.unread > 0 && (
                  <span className="box-content absolute -top-px -right-px block h-[17px] min-w-[17px] rounded-[9px] border-2 border-rail bg-accent px-px text-center text-[11px] leading-[17px] font-semibold text-[#fbfefe]">
                    {p.unread}
                  </span>
                )}
              </Link>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -left-[10px] h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
                />
              )}
            </li>
          )
        })}
        <li>
          <button
            aria-label="New persona"
            title="New persona"
            className="flex size-[42px] items-center justify-center rounded-full border border-dashed border-ink-3/60 text-ink-2 transition-colors duration-250 ease-pop hover:border-accent hover:text-accent"
          >
            <PlusSquareIcon size={20} />
          </button>
        </li>
      </ul>

      <button className={`${toolBtn} mt-2`} aria-label="Settings">
        <SettingsIcon size={22} />
      </button>
      <button onClick={() => void signOut()} className={toolBtn} aria-label="Sign out" title="Sign out">
        <SignOutIcon />
      </button>
      <span
        role="img"
        aria-label="Your profile"
        className="mt-3 flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/8 bg-accent-soft text-sm font-semibold text-accent-ink"
      >
        {userName.trim().charAt(0).toUpperCase() || '?'}
      </span>
    </nav>
  )
}
