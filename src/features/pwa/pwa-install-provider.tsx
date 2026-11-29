import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

/** The installed-app element's API that we use (the library's own types are not loaded in SSR). */
type InstallElement = HTMLElement & {
  isUnderStandaloneMode: boolean
  isAppleMobilePlatform: boolean
  isAppleDesktopPlatform: boolean
  showDialog: (forced?: boolean) => void
}

type PwaInstall = {
  /** True when installing is possible and the app is not already installed. */
  canInstall: boolean
  /** Opens the install dialog: the native prompt, or step-by-step instructions where there is none. */
  openInstall: () => void
}

const PwaInstallContext = createContext<PwaInstall>({ canInstall: false, openInstall: () => {} })

/**
 * PWA setup (spec 17): registers the service worker in production and mounts the
 * `@khmyznikov/pwa-install` dialog in manual mode, so it only appears when the user asks.
 * The element is created in an effect because the library reads `window` on import.
 */
export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<InstallElement | null>(null)
  const [canInstall, setCanInstall] = useState(false)

  useEffect(() => {
    // A worker under `vite dev` would serve stale modules, so only production registers it.
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {})
    }

    let cancelled = false
    let el: InstallElement | null = null
    const refresh = () => {
      if (!el) return
      const apple = el.isAppleMobilePlatform || el.isAppleDesktopPlatform
      // Chromium announces itself with the available event; Apple browsers never do, so they are
      // detected by platform. Either way an installed (standalone) app has nothing to offer.
      setCanInstall(!el.isUnderStandaloneMode && (apple || chromiumReady))
    }
    let chromiumReady = false

    void import('@khmyznikov/pwa-install').then(() => {
      if (cancelled) return
      el = document.createElement('pwa-install') as InstallElement
      el.setAttribute('manifest-url', '/manifest.webmanifest')
      el.setAttribute('manual-apple', '')
      el.setAttribute('manual-chrome', '')
      el.setAttribute('disable-screenshots', '')
      el.setAttribute('use-local-storage', '')
      el.addEventListener('pwa-install-available-event', () => {
        chromiumReady = true
        refresh()
      })
      el.addEventListener('pwa-install-success-event', () => setCanInstall(false))
      document.body.append(el)
      setElement(el)
      // The element works out its platform as it connects; check again once it has.
      window.setTimeout(refresh, 500)
    })

    return () => {
      cancelled = true
      el?.remove()
    }
  }, [])

  const value = useMemo<PwaInstall>(
    () => ({ canInstall, openInstall: () => element?.showDialog(true) }),
    [canInstall, element],
  )
  return <PwaInstallContext value={value}>{children}</PwaInstallContext>
}

/** Whether the app can be installed, and a way to start it. */
export function usePwaInstall(): PwaInstall {
  return useContext(PwaInstallContext)
}
