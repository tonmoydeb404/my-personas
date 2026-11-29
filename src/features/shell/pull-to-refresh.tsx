import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { RefreshCwIcon } from 'lucide-react'
import { cn } from 'cn'

/**
 * Pull-to-refresh for the signed-in area (spec 29). An installed PWA has no browser
 * refresh, so a downward drag at the very top of any screen refetches the live
 * queries instead of reloading the page — a reload would drop the in-memory vault
 * key and force users without "remember on this device" to re-enter their passphrase.
 *
 * Gesture rules:
 *  - the pull only arms when every scrollable element under the finger is at the top,
 *    so reading a chat (scrolled to the latest message) never triggers it;
 *  - the gesture is claimed after a small deliberate downward travel and is then
 *    consumed until the finger lifts — it is never handed back to native scrolling
 *    mid-drag, which would make the page jump;
 *  - listeners are attached manually because React registers `touchmove` passively,
 *    where `preventDefault` is ignored.
 */

/** Content offset (px) that triggers a refresh on release. */
export const PULL_THRESHOLD = 64
/** Hard cap (px) for the content offset. */
export const PULL_MAX = 112
/** Downward travel (px) before a touch becomes a pull. */
const PULL_CLAIM = 12
/** Resistance applied to travel past the threshold. */
const PULL_DAMPING = 0.35
/** Gap (px) the indicator sits above the frame when hidden. */
const INDICATOR_CLEARANCE = 52

/** The scroll state the gesture check needs from one element in the chain. */
export type ScrollBox = {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
  overflowY: string
  parent: ScrollBox | null
}

/** Finger travel in px → content offset: 1:1 up to the threshold, damped beyond. */
export function pullDistance(travelPx: number): number {
  if (travelPx <= 0) return 0
  if (travelPx <= PULL_THRESHOLD) return Math.round(travelPx)
  return Math.round(Math.min(PULL_MAX, PULL_THRESHOLD + (travelPx - PULL_THRESHOLD) * PULL_DAMPING))
}

const SCROLLABLE_OVERFLOW = new Set(['auto', 'scroll', 'overlay'])

/**
 * True when nothing in the chain from `start` up through its ancestors is scrolled,
 * so a downward drag has nowhere to go and can become a pull. Elements the user
 * cannot scroll by touch (hidden/visible overflow) are skipped even when their
 * scrollTop was set programmatically.
 */
export function scrollChainAtTop(start: ScrollBox | null): boolean {
  for (let box = start; box; box = box.parent) {
    if (box.scrollTop <= 0) continue
    if (box.scrollHeight > box.clientHeight && SCROLLABLE_OVERFLOW.has(box.overflowY)) return false
  }
  return true
}

/** Builds the scroll chain from a DOM element up through its ancestors. */
function boxFromElement(element: Element | null): ScrollBox | null {
  let box: ScrollBox | null = null
  for (let el = element; el; el = el.parentElement) {
    box = {
      scrollTop: el.scrollTop,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
      parent: box,
    }
  }
  return box
}

type Phase = 'idle' | 'pulling' | 'refreshing'

/**
 * Wraps the app content and turns a top-of-screen downward touch drag into a data
 * refresh. The content translates under the finger while an indicator winds up;
 * releasing past the threshold runs `refresh()` (expected to return a promise that
 * settles when the data is fresh) before everything eases back.
 */
export function PullToRefresh({
  refresh,
  children,
}: {
  refresh: () => unknown
  children: ReactNode
}) {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [pull, setPull] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const gesture = useRef({ pointerY: 0, active: false, claimed: false, pull: 0 })
  const refreshRef = useRef(refresh)
  const running = useRef(false)
  const buzzed = useRef(false)

  useEffect(() => {
    refreshRef.current = refresh
  })

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return

    const reset = () => {
      const g = gesture.current
      g.active = false
      if (!g.claimed) return
      g.claimed = false
      g.pull = 0
      setPull(0)
      setPhase('idle')
    }

    const onTouchStart = (event: TouchEvent) => {
      if (running.current || event.touches.length !== 1) {
        reset()
        return
      }
      const touch = event.touches[0]
      gesture.current = { pointerY: touch.clientY, active: true, claimed: false, pull: 0 }
      buzzed.current = false
    }

    const onTouchMove = (event: TouchEvent) => {
      const g = gesture.current
      if (!g.active || running.current) return
      const touch = event.touches[0]
      const travel = touch.clientY - g.pointerY
      if (!g.claimed) {
        if (travel < PULL_CLAIM) return
        const target = event.target instanceof Element ? event.target : null
        if (!scrollChainAtTop(boxFromElement(target))) {
          g.active = false
          return
        }
        // The pull starts from where the gesture was claimed, so the first visible
        // movement is 1:1 with the finger instead of jumping by the claim travel.
        g.pointerY = touch.clientY
        g.claimed = true
      }
      // Claimed: the pull owns this gesture; keep the browser from scrolling or bouncing.
      event.preventDefault()
      const distance = pullDistance(touch.clientY - g.pointerY)
      if (distance >= PULL_THRESHOLD && !buzzed.current) {
        buzzed.current = true
        if (typeof navigator.vibrate === 'function') navigator.vibrate(10)
      }
      g.pull = distance
      setPhase('pulling')
      setPull(distance)
    }

    const onTouchEnd = () => {
      const g = gesture.current
      g.active = false
      if (!g.claimed) return
      g.claimed = false
      if (g.pull < PULL_THRESHOLD) {
        g.pull = 0
        setPull(0)
        setPhase('idle')
        return
      }
      // Hold at the threshold until the refresh settles, then ease back.
      g.pull = PULL_THRESHOLD
      setPull(PULL_THRESHOLD)
      setPhase('refreshing')
      running.current = true
      void Promise.resolve(refreshRef.current())
        .catch(() => {})
        .finally(() => {
          running.current = false
          setPull(0)
          setPhase('idle')
        })
    }

    frame.addEventListener('touchstart', onTouchStart, { passive: true })
    frame.addEventListener('touchmove', onTouchMove, { passive: false })
    frame.addEventListener('touchend', onTouchEnd, { passive: true })
    frame.addEventListener('touchcancel', reset, { passive: true })
    return () => {
      frame.removeEventListener('touchstart', onTouchStart)
      frame.removeEventListener('touchmove', onTouchMove)
      frame.removeEventListener('touchend', onTouchEnd)
      frame.removeEventListener('touchcancel', reset)
    }
  }, [])

  const pulling = phase === 'pulling'
  const shown = Math.min(pull, PULL_THRESHOLD)
  const spin = Math.round((shown / PULL_THRESHOLD) * 180)

  return (
    <div ref={frameRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        aria-hidden={phase === 'idle'}
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
        style={{
          transform: `translateY(${shown - INDICATOR_CLEARANCE}px)`,
          opacity: Math.min(1, Math.max(0, (shown - 8) / 32)),
          transition: pulling ? 'none' : 'transform 200ms, opacity 200ms',
        }}
      >
        <div className="flex size-9 items-center justify-center rounded-full border bg-background shadow-pop">
          <RefreshCwIcon
            aria-hidden="true"
            className={cn('size-4 text-brand', phase === 'refreshing' && 'animate-spin')}
            style={pulling ? { transform: `rotate(${spin}deg)` } : undefined}
          />
        </div>
      </div>
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={{ transform: `translateY(${pull}px)`, transition: pulling ? 'none' : 'transform 200ms' }}
      >
        {children}
      </div>
      {phase === 'refreshing' && (
        <span role="status" className="sr-only">
          Refreshing…
        </span>
      )}
    </div>
  )
}
