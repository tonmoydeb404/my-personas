import { useEffect, useState } from 'react'
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '#/components'
import { ThemeMenuItems } from './theme-menu-items'

/**
 * An icon button that opens the theme menu (light, dark, system). The icon shows the *choice*, so
 * "system" is visible as such. It renders a neutral icon until mounted because the stored choice is
 * unknown on the server.
 */
export function ThemeToggle({ size = 'icon' }: { size?: 'icon' | 'icon-lg' }) {
  const { theme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const Icon = !mounted ? SunIcon : theme === 'dark' ? MoonIcon : theme === 'light' ? SunIcon : MonitorIcon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size={size} aria-label="Theme (press D to toggle dark mode)">
          <Icon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ThemeMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
