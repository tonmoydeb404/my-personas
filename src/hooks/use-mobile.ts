import { useSyncExternalStore } from 'react'

/** Matches the layout's `md` breakpoint: below 768px the app uses its single-pane phone layout. */
const QUERY = '(max-width: 767px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** True on phone-width screens. Server renders report `false`, since there is no window there. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
