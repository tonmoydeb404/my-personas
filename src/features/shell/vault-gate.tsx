import { LockIcon } from 'lucide-react'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, StatusPane } from '#/components'
import { useVault } from '#/data'

/**
 * Splash shown instead of the app's data screens while the key vault is not
 * unlocked (spec 29). Nothing inside the sidebar, outlet or app bar is mounted,
 * so no persona, chat, message or memory query runs until the user has verified
 * the vault through the onboarding dialog that overlays this pane.
 */
export function VaultGate() {
  const vault = useVault()

  if (vault.status === 'loading') {
    return <StatusPane loading title="Loading…" body="Checking your key vault." />
  }

  return (
    <section role="status" className="wallpaper flex min-w-0 flex-1 items-center justify-center px-6">
      <Empty className="max-w-sm flex-none">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="size-14 rounded-2xl bg-primary text-primary-foreground">
            <LockIcon size={30} />
          </EmptyMedia>
          <EmptyTitle>Your chats are locked</EmptyTitle>
          <EmptyDescription>
            Chats stay hidden until your key vault is verified. Your chats, personas and
            memories load right after.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </section>
  )
}
