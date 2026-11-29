import { describe, expect, it } from 'vitest'
import { AVATAR_MAX_BYTES, validateAvatarFile } from './storage'

describe('validateAvatarFile', () => {
  it('accepts the supported image types', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
      expect(validateAvatarFile({ type, size: 1024 })).toBeNull()
    }
  })

  it('rejects files that are not supported images', () => {
    expect(validateAvatarFile({ type: 'application/pdf', size: 1024 })).toMatch(
      /JPG, PNG/,
    )
    expect(validateAvatarFile({ type: 'video/mp4', size: 1024 })).toMatch(
      /JPG, PNG/,
    )
    expect(validateAvatarFile({ type: '', size: 1024 })).toMatch(/JPG, PNG/)
  })

  it('rejects files over the size cap', () => {
    expect(
      validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES }),
    ).toBeNull()
    expect(
      validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES + 1 }),
    ).toMatch(/too big/)
  })
})
