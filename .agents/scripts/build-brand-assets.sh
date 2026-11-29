#!/usr/bin/env bash
# Regenerates the PNG icons and the Open Graph image in public/ from public/icon.svg (spec 23).
# Needs rsvg-convert (brew install librsvg). Run from anywhere: bash .agents/scripts/build-brand-assets.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=public
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# The mark: the five dots from icon.svg, scaled to fill the maskable safe zone (a centred circle of
# 80% of the icon's width, radius 205px at 512px; the dots reach 194px) and centred on their bounding
# box. Full-bleed (no rounded corners) for maskable and apple icons: Android masks them and iOS
# rounds them itself.
GLYPH='<g transform="translate(-20 14.5) scale(23)"><circle cx="12" cy="5.4" r="2.5" fill="#8fe6da"/><circle cx="17" cy="9.4" r="2.5" fill="#d9f6f1"/><circle cx="15" cy="15.6" r="2.5" fill="#a5dff3"/><circle cx="9" cy="15.6" r="2.5" fill="#bfe9ff"/><circle cx="7" cy="9.4" r="2.5" fill="#6fd9c9"/></g>'
cat > "$TMP/square.svg" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0f7d76"/>$GLYPH</svg>
SVG

rsvg-convert -w 192 -h 192 "$OUT/icon.svg" -o "$OUT/icon-192.png"
rsvg-convert -w 512 -h 512 "$OUT/icon.svg" -o "$OUT/icon-512.png"
rsvg-convert -w 512 -h 512 "$TMP/square.svg" -o "$OUT/icon-maskable-512.png"
rsvg-convert -w 180 -h 180 "$TMP/square.svg" -o "$OUT/apple-touch-icon.png"

# Open Graph card, 1200x630.
cat > "$TMP/og.svg" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#e7eeee"/>
<g transform="translate(96 120) scale(0.4)"><rect width="512" height="512" rx="112" fill="#0f7d76"/>$GLYPH</g>
<text x="96" y="425" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="96" font-weight="700" fill="#0f7d76">My Personas</text>
<text x="96" y="500" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="44" fill="#12201f">Text anyone you can describe.</text>
</svg>
SVG
rsvg-convert "$TMP/og.svg" -o "$OUT/og.png"
echo "Wrote icons and og.png to $OUT/"
