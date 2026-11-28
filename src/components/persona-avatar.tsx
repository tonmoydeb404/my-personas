import { Avatar, AvatarFallback } from './ui'

/** Background and text colors per avatar tint. */
const tints = {
  brand: 'bg-primary text-primary-foreground',
  violet: 'bg-[#e2e0f4] text-[#4b4880] dark:bg-[#312f55] dark:text-[#d3d0f7]',
  blush: 'bg-[#f7dce4] text-[#9c3f5c] dark:bg-[#55283a] dark:text-[#f6c6d4]',
  sand: 'bg-[#f0e4d2] text-[#8a6b3d] dark:bg-[#4a3d26] dark:text-[#ecd5ae]',
} as const

const tintNames = Object.keys(tints) as Array<keyof typeof tints>

/** Picks a tint from a string so the same seed always gets the same color. */
function tintFor(seed: string): keyof typeof tints {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return tintNames[hash % tintNames.length]
}

/**
 * A persona's avatar: the shadcn `Avatar` with an initial. Personas have no uploaded image yet, so
 * a tint tells them apart. The tint is derived from `seed` (use the persona id) and is not stored.
 * Leading titles ("Coach", "Chef") are skipped when picking the initial.
 *
 * @param seed - stable value that decides the color; defaults to the name.
 * @param size - pixel size (the shadcn avatar sizes are fixed steps, and the app's rows need more).
 */
export function PersonaAvatar({ name, seed = name, size = 51 }: { name: string; seed?: string; size?: number }) {
  const initial =
    name
      .replace(/^(Coach|Chef|Dr\.?)\s+/i, '')
      .charAt(0)
      .toUpperCase() || '?'
  return (
    <Avatar style={{ width: size, height: size }} aria-hidden="true">
      <AvatarFallback className={tints[tintFor(seed)]} style={{ fontSize: size * 0.37, fontWeight: 600 }}>
        {initial}
      </AvatarFallback>
    </Avatar>
  )
}
