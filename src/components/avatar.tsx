import type { Tint } from '#/lib'

/** Background and text colors per persona tint. */
const tints: Record<Tint, string> = {
  teal: 'bg-accent text-[#f4fbfa]',
  violet: 'bg-[#e2e0f4] text-[#4b4880]',
  blush: 'bg-[#f7dce4] text-[#9c3f5c]',
  sand: 'bg-[#f0e4d2] text-[#8a6b3d]',
}

/**
 * Round initial avatar. Personas have no uploaded image yet, so the tint
 * (not a photo) is what tells them apart. Leading titles ("Coach", "Chef")
 * are skipped when picking the initial.
 */
export function Avatar({
  name,
  tint,
  size = 51,
}: {
  name: string
  tint: Tint
  size?: number
}) {
  const initial = name.replace(/^(Coach|Chef|Dr\.?)\s+/i, '').charAt(0)
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.37 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${tints[tint]}`}
    >
      {initial}
    </span>
  )
}
