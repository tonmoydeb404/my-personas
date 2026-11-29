import { describe, expect, it } from 'vitest'
import { showsMobileAppBar } from './mobile-app-bar'

describe('showsMobileAppBar', () => {
  it('shows on the top-level screens', () => {
    for (const path of ['/app', '/app/', '/app/p1', '/app/p1/', '/app/settings', '/app/settings/']) {
      expect(showsMobileAppBar(path), path).toBe(true)
    }
  })

  it('hides in a thread, on forms and on settings pages', () => {
    for (const path of ['/app/p1/c1', '/app/personas/new', '/app/settings/profile', '/app/settings/vault']) {
      expect(showsMobileAppBar(path), path).toBe(false)
    }
  })

  it('hides outside the app', () => {
    for (const path of ['/', '/auth', '/privacy']) expect(showsMobileAppBar(path), path).toBe(false)
  })
})
