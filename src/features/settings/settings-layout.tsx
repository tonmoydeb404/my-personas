import { Outlet } from '@tanstack/react-router'
import { SettingsNav } from './settings-nav'

/** The settings area: the page list beside (desktop) or before (mobile) the selected page. */
export function SettingsLayout() {
  return (
    <>
      <SettingsNav />
      <Outlet />
    </>
  )
}
