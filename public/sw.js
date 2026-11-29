/*
 * Service worker (spec 17). Deliberately small:
 *  - hashed build assets (/assets/*) are cache-first, they never change under the same name;
 *  - page navigations are network-first and fall back to the last good copy, then an offline note;
 *  - everything else (other origins such as Appwrite and the AI providers, non-GET requests) is left
 *    alone, so keys, chats and replies are always live and never stored by this worker.
 * Bump VERSION to drop every old cache.
 */
const VERSION = 'v2'
const ASSETS = `personas-assets-${VERSION}`
const PAGES = `personas-pages-${VERSION}`

const OFFLINE_HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · My Personas</title><style>body{font:17px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100dvh;margin:0;padding:24px;text-align:center;background:#e7eeee;color:#12201f}@media(prefers-color-scheme:dark){body{background:#0b1313;color:#e6efee}}h1{font-size:24px;margin:0 0 8px}p{margin:0;opacity:.75}</style><main><h1>You’re offline</h1><p>My Personas needs a connection to reach your chats. Try again once you’re back online.</p></main>`

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([ASSETS, PAGES])
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request))
  }
})

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch {
    const cached = await cache.match(request)
    if (cached) return cached
    return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}
