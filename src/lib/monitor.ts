/**
 * Client error sink (spec 21, architecture section 14 "error monitoring"): tags uncaught errors
 * and rejections into the console and keeps the last few in memory. A real sink (Sentry — the
 * nitro config already marks `@sentry/*` external) can drain `recentErrors()` later without
 * touching the wiring.
 */
export type ErrorEntry = { message: string; kind: 'error' | 'unhandledrejection'; at: string }

const RING_MAX = 50
const ring: Array<ErrorEntry> = []
let started = false

function record(entry: ErrorEntry): void {
  ring.push(entry)
  if (ring.length > RING_MAX) ring.shift()
  console.error('[monitor]', entry.kind, entry.message)
}

/** Installs the listeners once. Safe to call from anywhere; no-ops outside the browser. */
export function startErrorMonitoring(): void {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('error', (event) => {
    record({ message: event.message || 'unknown error', kind: 'error', at: new Date().toISOString() })
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? 'unknown rejection')
    record({ message: reason, kind: 'unhandledrejection', at: new Date().toISOString() })
  })
}

/** The most recent errors, oldest first (for a future remote sink or a diagnostics screen). */
export function recentErrors(): ReadonlyArray<ErrorEntry> {
  return ring
}
