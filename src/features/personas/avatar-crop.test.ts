import { describe, expect, it } from 'vitest'
import { AVATAR_MAX_EDGE, avatarOutputEdge } from './avatar-crop'

describe('avatarOutputEdge', () => {
  it('uses the crop area’s short side', () => {
    expect(avatarOutputEdge({ width: 300, height: 200 })).toBe(200)
    expect(avatarOutputEdge({ width: 200, height: 300 })).toBe(200)
  })

  it('caps the edge at the maximum avatar edge', () => {
    expect(avatarOutputEdge({ width: 4000, height: 3000 })).toBe(
      AVATAR_MAX_EDGE,
    )
  })

  it('never rounds down to nothing', () => {
    expect(avatarOutputEdge({ width: 0.2, height: 0.4 })).toBe(1)
  })
})
