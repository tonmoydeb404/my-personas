import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

/**
 * Security headers (spec 21). `connect-src` is intentionally broad: the app is bring-your-own-key,
 * so the browser talks straight to whatever provider endpoint the user configures (https:, plus
 * localhost for local models), and the embedding model downloads from the Hugging Face CDN.
 * `wasm-unsafe-eval` is required for the ONNX runtime; `style-src unsafe-inline` covers the
 * inline style attributes the app and its libraries set.
 */
/**
 * Security headers (spec 21). `connect-src` is intentionally broad: the app is bring-your-own-key,
 * so the browser talks straight to whatever provider endpoint the user configures (https:, plus
 * localhost for local models), and the embedding model downloads from the Hugging Face CDN.
 * `wasm-unsafe-eval` is required for the ONNX runtime; `style-src unsafe-inline` covers the
 * inline style attributes the app and its libraries set. `script-src unsafe-inline` is required
 * by TanStack Start's inline SSR bootstrap scripts (no nonce plumbing yet — see spec 21).
 * `img-src blob:` covers the local object-URL previews of files the user picked (avatar crop,
 * spec 22).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:*",
  'worker-src ' + ["'self'", 'blob:'].join(' '),
  "frame-ancestors 'none'",
].join('; ')

const SECURITY_HEADERS = {
  'content-security-policy': CSP,
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
}

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      routeRules: { '/**': { headers: SECURITY_HEADERS } },
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
