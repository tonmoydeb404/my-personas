import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { PwaInstallProvider } from '#/features/pwa'
import { AppThemeProvider } from '#/features/theme'
import { APP_NAME, startErrorMonitoring } from '#/lib'
import appCss from '../styles.css?url'

// Client-side error sink (spec 21): tagged console lines + a ring buffer for a future remote sink.
if (typeof window !== 'undefined') startErrorMonitoring()

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      {
        name: 'theme-color',
        content: '#e7eeee',
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: '#0b1313',
        media: '(prefers-color-scheme: dark)',
      },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { name: 'apple-mobile-web-app-title', content: APP_NAME },
      {
        name: 'google-site-verification',
        content: 'bUd2Agr_1BmiU1IKos0K0vRynPmR92Ua9TwRs5dNq48',
      },
      {
        title: APP_NAME,
      },
    ],
    links: [
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <AppThemeProvider>
          <PwaInstallProvider>{children}</PwaInstallProvider>
        </AppThemeProvider>
        {/* Dev only: keeps the devtools button and its code out of production (spec 23). */}
        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        )}
        <Scripts />
      </body>
    </html>
  )
}
