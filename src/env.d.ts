/** Typed build-time environment variables (Vite exposes only `VITE_*` to the browser). */
interface ImportMetaEnv {
  readonly VITE_APPWRITE_ENDPOINT: string
  readonly VITE_APPWRITE_PROJECT_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
