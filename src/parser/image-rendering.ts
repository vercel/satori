/**
 * CSS Images 3 `image-rendering`.
 * https://www.w3.org/TR/css-images-3/#the-image-rendering
 */

const CANONICAL = new Set([
  'auto',
  'smooth',
  'high-quality',
  'pixelated',
  'crisp-edges',
])

/** Deprecated CSS 2 aliases. */
const ALIAS: Record<string, string> = {
  optimizequality: 'smooth',
  optimizespeed: 'crisp-edges',
}

export function parseImageRendering(value: string | number) {
  const raw = String(value).trim().toLowerCase()
  const keyword = ALIAS[raw] || raw
  if (!CANONICAL.has(keyword)) {
    throw new Error(`Invalid \`image-rendering\` value: "${value}".`)
  }
  return keyword
}

/**
 * SVG presentation `image-rendering`. CSS Images 3 keywords, not SVG 1.1
 * `optimizeSpeed` (Chrome still interpolates that).
 * https://www.w3.org/TR/css-images-3/#the-image-rendering
 */
export function svgImageRendering(value: unknown) {
  const v = String(value || 'auto').toLowerCase()
  if (v === 'pixelated') return 'pixelated'
  if (v === 'crisp-edges' || v === 'optimizespeed') return 'crisp-edges'
  if (v === 'smooth' || v === 'high-quality' || v === 'optimizequality')
    return 'optimizeQuality'
  return undefined
}

/**
 * PDF `/Interpolate`. `auto` is UA: photos nearest, generated rasters smooth.
 * `pixelated` and `crisp-edges` both map to no interpolate (PDF is boolean).
 */
export function pdfInterpolate(value: unknown, kind: 'photo' | 'generated') {
  const v = String(value || 'auto').toLowerCase()
  if (v === 'pixelated' || v === 'crisp-edges' || v === 'optimizespeed')
    return false
  if (v === 'smooth' || v === 'high-quality' || v === 'optimizequality')
    return true
  void kind
  return true
}
