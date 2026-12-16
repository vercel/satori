/**
 * `--satori-long-shadow` (spec/index.html): a solid shadow cast far in one
 * direction, drawn as vector geometry. The shadow is the area the shapes sweep
 * through when moved along the line: each edge of the outline sweeps a
 * parallelogram, and the outline itself is at both ends. That's exact at any
 * length and angle and in every renderer, and one path instead of the
 * hundreds of stacked `text-shadow`s it's usually faked with.
 */

import cssColorParse from 'parse-css-color'
import {
  buildXMLString,
  calcDegree,
  lengthToNumber,
  splitEffects,
} from '../utils.js'
import { flatten, parsePath, type Point } from './path.js'

export interface LongShadow {
  length: number
  /** Degrees, 0 casts to the right, clockwise. */
  angle: number
  color: string
  fade: boolean
}

export const LONG_SHADOW = '--satori-long-shadow'

/** Parses `none | [ <length> <angle> <color> fade? ]#`. */
export function parseLongShadow(
  value: string,
  fontSize: number,
  style: Record<string, string | number>,
  currentColor: string
): LongShadow[] {
  value = value.trim()
  if (!value || value === 'none') return []
  return splitEffects(value, ',').map((shadow) => {
    const parts = splitEffects(shadow.trim(), /\s/).filter(Boolean)
    let length: number | undefined
    let angle: number | undefined
    let color = currentColor
    let fade = false
    for (const part of parts) {
      if (part === 'fade') fade = true
      else if (/^[+-]?[\d.]+(deg|rad|grad|turn)$/i.test(part))
        angle = calcDegree(part)
      else if (part.toLowerCase() === 'currentcolor') color = currentColor
      else if (cssColorParse(part)) color = part
      else {
        length = lengthToNumber(part, fontSize, 0, style)
        if (length === undefined || Number.isNaN(length)) {
          throw new Error(
            `Invalid \`${LONG_SHADOW}\` value: "${shadow.trim()}".`
          )
        }
      }
    }
    if (length === undefined || angle === undefined || length < 0) {
      throw new Error(
        `Invalid \`${LONG_SHADOW}\` value: "${shadow.trim()}", expected a length, an angle and a color.`
      )
    }
    return { length, angle, color, fade }
  })
}

const fmt = (n: number) => {
  const r = Math.round(n * 100) / 100
  return Object.is(r, -0) ? '0' : String(r)
}

/**
 * The parallelograms the edges of the polygons sweep along `v`, all wound
 * the same way so the nonzero fill rule unites them.
 */
function sweptEdges(polygons: Point[][], v: Point): string {
  let d = ''
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i]
      const q = polygon[(i + 1) % polygon.length]
      const cross = (q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]
      if (Math.abs(cross) < 1e-6) continue
      const [a, b] = cross > 0 ? [p, q] : [q, p]
      d += `M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}L${fmt(
        b[0] + v[0]
      )} ${fmt(b[1] + v[1])}L${fmt(a[0] + v[0])} ${fmt(a[1] + v[1])}Z`
    }
  }
  return d
}

const signedArea = (polygon: Point[]) => {
  let area = 0
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    const q = polygon[(i + 1) % polygon.length]
    area += p[0] * q[1] - q[0] * p[1]
  }
  return area
}

const contains = (polygon: Point[], [x, y]: Point) => {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside
  }
  return inside
}

/** The most edges that orienting the contours of an outline tests. */
const MAX_CONTAINMENT_EDGES = 50_000_000

/**
 * The polygons wound by their nesting: outer contours (inside an even number
 * of others) like the swept edges, holes (inside an odd number, like the
 * counter of an "o") the other way. Each shape then counts +1 inside it and 0
 * in its holes under the nonzero fill rule, whatever way its font wound it.
 */
function orient(polygons: Point[][]): Point[][] {
  // Only contours whose bounds hold a point can contain it, so the bounds are
  // put in a grid of cells about a contour's size, and each point is tested
  // against the contours of its cell: text, with many small contours side by
  // side, takes about linear time rather than testing every pair.
  const bounds = polygons.map((polygon) => {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x, y] of polygon) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
    return [x0, y0, x1, y1]
  })
  const sizes = bounds
    .map(([x0, y0, x1, y1]) => Math.max(x1 - x0, y1 - y0))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  const cell = Math.max(sizes[sizes.length >> 1] || 0, 1e-6)
  // Cells are counted from the contours' corner, and only where they're
  // exact integers: other contours, far out, are tested for every point,
  // like those that would cover too many cells.
  const origin = bounds.reduce(
    ([ox, oy], [x0, y0]) => [
      Number.isFinite(x0) ? Math.min(ox, x0) : ox,
      Number.isFinite(y0) ? Math.min(oy, y0) : oy,
    ],
    [Infinity, Infinity]
  )
  const [ox, oy] = origin.map((v) => (Number.isFinite(v) ? v : 0))
  const cellOf = (x: number, y: number) => {
    const cx = Math.floor((x - ox) / cell)
    const cy = Math.floor((y - oy) / cell)
    return Number.isSafeInteger(cx) && Number.isSafeInteger(cy)
      ? [cx, cy]
      : undefined
  }
  const grid = new Map<string, number[]>()
  const large: number[] = []
  bounds.forEach(([x0, y0, x1, y1], i) => {
    const from = cellOf(x0, y0)
    const to = cellOf(x1, y1)
    if (!from || !to) return large.push(i)
    const across = to[0] - from[0] + 1
    const down = to[1] - from[1] + 1
    if (!(across * down <= 64)) return large.push(i)
    for (let dx = 0; dx < across; dx++)
      for (let dy = 0; dy < down; dy++) {
        const key = `${from[0] + dx},${from[1] + dy}`
        const list = grid.get(key)
        if (list) list.push(i)
        else grid.set(key, [i])
      }
  })
  // A budget of edges tested in all; past it, the rest count as outside,
  // which can only wind a hole the wrong way.
  let budget = MAX_CONTAINMENT_EDGES
  return polygons.map((polygon, i) => {
    const point = polygon[0]
    const [x, y] = point
    const at = cellOf(x, y)
    const nearby = (at && grid.get(`${at[0]},${at[1]}`)) || []
    let depth = 0
    for (const j of [...nearby, ...large]) {
      const [x0, y0, x1, y1] = bounds[j]
      if (j === i || !(x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue
      if (budget < polygons[j].length) break
      budget -= polygons[j].length
      if (contains(polygons[j], point)) depth++
    }
    const positive = signedArea(polygon) > 0
    return positive === (depth % 2 === 0) ? polygon : [...polygon].reverse()
  })
}

const polygonPath = (polygon: Point[], [dx, dy]: Point) =>
  polygon
    .map((p, i) => `${i ? 'L' : 'M'}${fmt(p[0] + dx)} ${fmt(p[1] + dy)}`)
    .join('') + 'Z'

/**
 * The area the polygons sweep along `v`, as one path: the swept edges, and
 * the shapes at both ends, all under the nonzero fill rule. Every swept edge
 * counts +1 and every shape at least 0 everywhere (its holes cancel only its
 * own outline), so the path covers exactly the union, holes swept over
 * included. One path, so renderers don't leave anti-aliasing seams where the
 * parts meet.
 */
function sweep(
  polygons: Point[][],
  v: Point,
  attributes: Record<string, string>
) {
  return buildXMLString('path', {
    ...attributes,
    d:
      sweptEdges(polygons, v) +
      polygons
        .map(
          (polygon) => polygonPath(polygon, [0, 0]) + polygonPath(polygon, v)
        )
        .join(''),
  })
}

/**
 * The long shadows of an outline (path data), back to front, to be drawn
 * behind it in the same coordinates. A fading shadow is a rectangle of its
 * color masked by copies of a short sweep, stepped along the line and painted
 * far to near in lighter greys, so each point takes the grey of the nearest
 * step: the shadow fades with the distance from the shape that casts it.
 */
export function buildLongShadows(
  outline: string,
  shadows: LongShadow[],
  id: string
): string {
  if (!outline.trim() || !shadows.some((shadow) => shadow.length)) return ''
  const polygons = orient(flatten(parsePath(outline), 0.3))
  if (!polygons.length) return ''
  let result = ''
  // The first shadow is on top, like `text-shadow`.
  shadows
    .map((shadow, index) => ({ shadow, index }))
    .reverse()
    .forEach(({ shadow, index }) => {
      const radians = (shadow.angle * Math.PI) / 180
      const direction: Point = [Math.cos(radians), Math.sin(radians)]
      if (!shadow.length) return
      if (!shadow.fade) {
        const v: Point = [
          direction[0] * shadow.length,
          direction[1] * shadow.length,
        ]
        result += buildXMLString(
          'g',
          { fill: shadow.color },
          sweep(polygons, v, {})
        )
        return
      }
      const steps = Math.max(2, Math.min(32, Math.ceil(shadow.length / 3)))
      const step = shadow.length / steps
      const v: Point = [direction[0] * step, direction[1] * step]
      const maskId = `satori_ls-${id}-${index}`
      const unit = `${maskId}-step`
      let copies = ''
      for (let k = steps - 1; k >= 0; k--) {
        const gray = Math.round(255 * (1 - k / steps))
        // Consecutive steps share their sides, where each only partly covers
        // the pixels; a thin stroke of the step's grey closes the seam.
        copies += buildXMLString('use', {
          href: `#${unit}`,
          fill: `rgb(${gray},${gray},${gray})`,
          stroke: `rgb(${gray},${gray},${gray})`,
          'stroke-width': 0.8,
          'stroke-linejoin': 'round',
          transform: k
            ? `translate(${fmt(v[0] * k)} ${fmt(v[1] * k)})`
            : undefined,
        })
      }
      // The region the shadow can reach: the outline's bounds and their move.
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
      for (const polygon of polygons) {
        for (const [x, y] of polygon) {
          x0 = Math.min(x0, x, x + direction[0] * shadow.length)
          y0 = Math.min(y0, y, y + direction[1] * shadow.length)
          x1 = Math.max(x1, x, x + direction[0] * shadow.length)
          y1 = Math.max(y1, y, y + direction[1] * shadow.length)
        }
      }
      const box = {
        x: fmt(x0 - 1),
        y: fmt(y0 - 1),
        width: fmt(x1 - x0 + 2),
        height: fmt(y1 - y0 + 2),
      }
      result +=
        buildXMLString(
          'defs',
          {},
          buildXMLString('g', { id: unit }, sweep(polygons, v, {})) +
            buildXMLString(
              'mask',
              { id: maskId, maskUnits: 'userSpaceOnUse', ...box },
              copies
            )
        ) +
        buildXMLString('rect', {
          ...box,
          fill: shadow.color,
          mask: `url(#${maskId})`,
        })
    })
  return result
}
