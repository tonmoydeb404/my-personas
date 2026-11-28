/** Background and text colors per avatar tint. */
const tints = {
  teal: 'bg-accent text-[#f4fbfa]',
  violet: 'bg-[#e2e0f4] text-[#4b4880]',
  blush: 'bg-[#f7dce4] text-[#9c3f5c]',
  sand: 'bg-[#f0e4d2] text-[#8a6b3d]',
} as const

const tintNames = Object.keys(tints) as Array<keyof typeof tints>

/** Picks a tint from a string so the same seed always gets the same color. */
function tintFor(seed: string): keyof typeof tints {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return tintNames[hash % tintNames.length]
}

/**
 * Round initial avatar. Personas have no uploaded image yet, so a tint (not a
 * photo) tells them apart. The tint is derived from `seed` (use the persona id)
 * and is not stored. Leading titles ("Coach", "Chef") are skipped when picking the initial.
 *
 * @param seed - stable value that decides the color; defaults to the name.
 */
export function Avatar({
  name,
  seed = name,
  size = 51,
}: {
  name: string
  seed?: string
  size?: number
}) {
  const initial = name.replace(/^(Coach|Chef|Dr\.?)\s+/i, '').charAt(0).toUpperCase() || '?'
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.37 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${tints[tintFor(seed)]}`}
    >
      {initial}
    </span>
  )
}
