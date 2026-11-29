import { Link, useParams } from '@tanstack/react-router'
import { LogOutIcon, SettingsIcon, SquarePlusIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  Avatar,
  AvatarFallback,
  Button,
  PersonaAvatar,
  Separator,
  SparkMark,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components'
import { SignOutConfirm } from '#/features/auth'
import { ThemeToggle } from '#/features/theme'
import { usePersonas } from '#/data'

/** A small icon button with a tooltip, for the rail's tools. */
function RailButton({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Desktop-only narrow rail listing every persona as an avatar.
 * Clicking one opens that persona's session list (route /app/$personaId).
 * On mobile the full-width PersonaList is used instead.
 *
 * @param userName - shown as the profile initial at the bottom of the rail.
 */
export function PersonaSidebar({ userName }: { userName: string }) {
  const { personaId } = useParams({ strict: false })
  const { data: personas = [], isError } = usePersonas()
  // Archived personas trail the active ones, dimmed, so they stay reachable (spec 28).
  const active = personas.filter((p) => !p.archived)
  const archived = personas.filter((p) => p.archived)

  return (
    <nav
      aria-label="Personas"
      className="hidden w-[72px] shrink-0 flex-col items-center border-r bg-rail pt-3 pb-4 md:flex"
    >
      <Button asChild size="icon-lg" className="size-10 rounded-lg">
        <Link to="/app" aria-label="All personas">
          <SparkMark size={26} />
        </Link>
      </Button>

      <Separator className="my-3 w-8" />

      <ul className="no-scrollbar m-0 flex min-h-0 w-full flex-1 list-none flex-col items-center gap-3 overflow-x-hidden overflow-y-auto p-0 py-1">
        {active.map((p) => {
          const activePersona = p.id === personaId
          return (
            <li key={p.id} className="relative">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to="/app/$personaId"
                    params={{ personaId: p.id }}
                    aria-label={p.name}
                    aria-current={activePersona ? 'page' : undefined}
                    className={cn(
                      'flex rounded-full p-[3px] transition duration-200',
                      activePersona ? 'ring-2 ring-primary' : 'hover:scale-105',
                    )}
                  >
                    <PersonaAvatar name={p.name} seed={p.id} avatarId={p.avatarId} size={42} />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{p.name}</TooltipContent>
              </Tooltip>
              {activePersona && (
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -left-[10px] h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                />
              )}
            </li>
          )
        })}
        <li>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                asChild
                variant="outline"
                size="icon-lg"
                className="size-[42px] rounded-full border-2 border-dashed border-muted-foreground/40 bg-transparent hover:border-primary hover:bg-transparent hover:text-primary"
              >
                <Link to="/app/personas/new" aria-label="New persona">
                  <SquarePlusIcon />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New persona</TooltipContent>
          </Tooltip>
        </li>
        {archived.length > 0 && (
          <>
            <li aria-hidden="true">
              <Separator className="my-1 w-8" />
            </li>
            {archived.map((p) => (
              <li key={p.id} className="relative">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      to="/app/$personaId"
                      params={{ personaId: p.id }}
                      aria-label={`${p.name} (archived)`}
                      aria-current={p.id === personaId ? 'page' : undefined}
                      className={cn(
                        'flex rounded-full p-[3px] opacity-40 transition duration-200 hover:opacity-100',
                        p.id === personaId && 'ring-2 ring-primary',
                      )}
                    >
                      <PersonaAvatar name={p.name} seed={p.id} avatarId={p.avatarId} size={42} />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right">{`${p.name} (archived)`}</TooltipContent>
                </Tooltip>
              </li>
            ))}
          </>
        )}
        {isError && (
          <li role="alert" className="px-1 text-center text-[11px] leading-tight text-muted-foreground">
            Couldn’t load
          </li>
        )}
      </ul>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon-lg" className="mt-2">
            <Link to="/app/settings" aria-label="Settings">
              <SettingsIcon />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">Settings</TooltipContent>
      </Tooltip>
      <ThemeToggle size="icon-lg" />
      <SignOutConfirm>
        <RailButton label="Sign out">
          <LogOutIcon />
        </RailButton>
      </SignOutConfirm>
      <Avatar className="mt-3 size-9" role="img" aria-label="Your profile">
        <AvatarFallback className="bg-brand-soft font-semibold text-brand-ink">
          {userName.trim().charAt(0).toUpperCase() || '?'}
        </AvatarFallback>
      </Avatar>
    </nav>
  )
}
