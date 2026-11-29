/**
 * App-wide constants and helpers.
 * Import from '#/lib', never from a file inside this folder.
 * The Appwrite integration is deliberately NOT re-exported here: its client is
 * created at import time, so it would end up in every page's bundle. Import it
 * from '#/lib/appwrite' only where needed.
 */
export * from './brand'
export * from './format-time'
export * from './monitor'
export * from './query-client'
export * from './seo'
