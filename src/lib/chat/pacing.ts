/**
 * Reply pacing (specs 35, 40): the waiting between presence beats, and when it collapses
 * to zero. Split from `typing-delay.ts` because it owns *whether* we wait, not how long a
 * beat is. No React or Appwrite in here.
 */

const abortError = () => new DOMException('Aborted', 'AbortError')

/** Waits `ms`, but rejects with an AbortError as soon as `signal` aborts (for example when a reply is replaced). */
export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/** Everything that collapses pacing to zero. Read once per wait by `currentPaceEnv`. */
export type PaceEnv = { hidden: boolean; reducedMotion: boolean }

/**
 * The pacing to actually apply (spec 40): zero while the page is hidden, because nobody is
 * watching and background tabs clamp timers (a hidden tab would otherwise trickle bubbles in
 * over minutes); zero under reduced motion (architecture section 10).
 */
export function paceMs(ms: number, env: PaceEnv): number {
  if (env.hidden || env.reducedMotion) return 0
  return ms
}

/** Reads the environment for `paceMs`. Browser-only; callers are client-side by construction. */
export function currentPaceEnv(): PaceEnv {
  if (typeof window === 'undefined') return { hidden: true, reducedMotion: true }
  return {
    hidden: document.hidden,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}
