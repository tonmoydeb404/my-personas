import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/app/settings/')({
  // Desktop shows the page list beside a page, so it should never rest on an empty pane: go to
  // Profile. On a phone this route *is* the list screen, so nothing is rendered here.
  beforeLoad: () => {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) {
      throw redirect({ to: '/app/settings/profile', replace: true })
    }
  },
  component: () => null,
})
