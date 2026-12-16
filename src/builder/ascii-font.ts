/**
 * The characters of `--satori-ascii()`, drawn in the element's own font:
 * each glyph's outline fitted into a cell, and its ink measured as the share
 * of the cell it covers.
 */

/** The default ramp of `--satori-ascii()`, light to dark. */
export const ASCII_RAMP = ' .:-=+*#%@'

export interface AsciiGlyph {
  /** Path data in a cell from (0, 0). */
  path: string
  /** The share of the cell inked, from 0 to 1. */
  ink: number
}

export interface AsciiEngine {
  measure: (
    s: string,
    style: { fontSize: number; letterSpacing: number }
  ) => number
  getSVG: (
    s: string,
    style: {
      fontSize: number
      top: number
      left: number
      letterSpacing: number
    }
  ) => { path: string; boldPath: string }
}

type Polygon = [number, number][]

/** The size of the measuring font, and the samples across a cell for ink. */
const PROBE = 100
const SAMPLES_X = 24
const SAMPLES_Y = 32

/**
 * The glyphs of the ramp's characters in cells of `width` × `height`. All
 * share one size and baseline: the largest at which every glyph of the ramp
 * fits the cell, from the top of the tallest to the bottom of the lowest, and
 * each is centered across its cell.
 */
export function buildAsciiGlyphs(
  ramp: string,
  width: number,
  height: number,
  engine: AsciiEngine
): Record<string, AsciiGlyph> {
  const chars = [...new Set(ramp)]
  let top = Infinity
  let bottom = -Infinity
  let widest = 0
  for (const char of chars) {
    widest = Math.max(widest, advance(engine, char, PROBE))
    for (const polygon of polygons(outline(engine, char, PROBE, 0, 0))) {
      for (const [, y] of polygon) {
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }

  const glyphs: Record<string, AsciiGlyph> = {}
  if (!(bottom > top) || !widest) {
    for (const char of chars) glyphs[char] = { path: '', ink: 0 }
    return glyphs
  }
  const scale = Math.min(width / widest, height / (bottom - top))
  const fontSize = PROBE * scale
  const baseline = (height - (bottom - top) * scale) / 2 - top * scale
  for (const char of chars) {
    const left = (width - advance(engine, char, fontSize)) / 2
    const path = outline(engine, char, fontSize, left, baseline)
    glyphs[char] = { path, ink: ink(polygons(path), width, height) }
  }
  return glyphs
}

function advance(engine: AsciiEngine, char: string, fontSize: number) {
  return engine.measure(char, { fontSize, letterSpacing: 0 })
}

function outline(
  engine: AsciiEngine,
  char: string,
  fontSize: number,
  left: number,
  top: number
) {
  if (!char.trim()) return ''
  const { path, boldPath } = engine.getSVG(char, {
    fontSize,
    left,
    top,
    letterSpacing: 0,
  })
  return path + boldPath
}

/**
 * The share of a cell inside the outline by the nonzero rule, sampled on a
 * grid, so overlapping contours (as in variable fonts) count once.
 */
function ink(shapes: Polygon[], width: number, height: number) {
  if (!shapes.length) return 0
  let inside = 0
  for (let j = 0; j < SAMPLES_Y; j++) {
    const y = ((j + 0.5) / SAMPLES_Y) * height
    for (let i = 0; i < SAMPLES_X; i++) {
      const x = ((i + 0.5) / SAMPLES_X) * width
      let winding = 0
      for (const polygon of shapes) {
        for (let k = 0; k < polygon.length; k++) {
          const [x0, y0] = polygon[k]
          const [x1, y1] = polygon[(k + 1) % polygon.length]
          if (y0 <= y ? y1 > y : y1 <= y) {
            const crossing = x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)
            if (crossing > x) winding += y1 > y0 ? 1 : -1
          }
        }
      }
      if (winding) inside++
    }
  }
  return inside / (SAMPLES_X * SAMPLES_Y)
}

/** The contours of path data of absolute M, L, Q, C and Z commands. */
function polygons(d: string): Polygon[] {
  const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || []
  const result: Polygon[] = []
  let current: Polygon = []
  let x = 0
  let y = 0
  let i = 0
  const num = () => +tokens[i++]
  const close = () => {
    if (current.length > 2) result.push(current)
    current = []
  }
  while (i < tokens.length) {
    const command = tokens[i++]
    if (command === 'M') {
      close()
      x = num()
      y = num()
      current.push([x, y])
    } else if (command === 'L') {
      x = num()
      y = num()
      current.push([x, y])
    } else if (command === 'Q') {
      const [x1, y1, x2, y2] = [num(), num(), num(), num()]
      const [x0, y0] = [x, y]
      for (let k = 1; k <= 8; k++) {
        const t = k / 8
        const u = 1 - t
        current.push([
          u * u * x0 + 2 * u * t * x1 + t * t * x2,
          u * u * y0 + 2 * u * t * y1 + t * t * y2,
        ])
      }
      x = x2
      y = y2
    } else if (command === 'C') {
      const [x1, y1, x2, y2, x3, y3] = [
        num(),
        num(),
        num(),
        num(),
        num(),
        num(),
      ]
      const [x0, y0] = [x, y]
      for (let k = 1; k <= 8; k++) {
        const t = k / 8
        const u = 1 - t
        current.push([
          u * u * u * x0 +
            3 * u * u * t * x1 +
            3 * u * t * t * x2 +
            t * t * t * x3,
          u * u * u * y0 +
            3 * u * u * t * y1 +
            3 * u * t * t * y2 +
            t * t * t * y3,
        ])
      }
      x = x3
      y = y3
    } else if (command === 'Z') {
      close()
    }
  }
  close()
  return result
}
