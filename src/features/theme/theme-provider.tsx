import { useEffect } from 'react'
import { ThemeProvider, useTheme } from 'next-themes'
import type { ReactNode } from 'react'

/** Where the choice is remembered (light, dark or system). */
export const THEME_STORAGE_KEY = 'personas-theme'

/** Typing in a field must never flip the theme. */
function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return (
    el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.tagName === 'SELECT' || Boolean(el?.isContentEditable)
  )
}

/** Pressing `d` (no modifiers, outside text fields) flips between light and dark. */
function ThemeKeyboardShortcut() {
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'd' || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.repeat || isTypingTarget(event.target)) return
      setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resolvedTheme, setTheme])

  return null
}

/** The browser bar / status bar color per theme (matches the `wallpaper` token in each). */
const THEME_COLORS = { light: '#e7eeee', dark: '#0b1313' } as const

/** Keeps `<meta name="theme-color">` in step with the theme (a media-query pair cannot follow a manual choice). */
function ThemeColorMeta() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    if (resolvedTheme !== 'light' && resolvedTheme !== 'dark') return
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[resolvedTheme])
  }, [resolvedTheme])
  return null
}

/**
 * App-wide theming (spec 13): a `dark` class on `<html>`, following the OS until the user picks one.
 * next-themes injects a pre-hydration script, so there is no flash of the wrong theme.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      <ThemeKeyboardShortcut />
      <ThemeColorMeta />
      {children}
    </ThemeProvider>
  )
}
