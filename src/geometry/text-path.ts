/**
 * `--satori-text-path` (spec/index.html): text set along a curve, each glyph
 * kept rigid and turned to the curve's direction, like SVG's `<textPath>`.
 * Satori draws text as glyph outlines, so each glyph's outline is moved and
 * rotated as a whole: curves stay exact, and long shadows and other effects
 * built from the outlines follow.
 *
 * A glyph is found as the contours of a line that overlap horizontally (the
 * dot of an "i" with its stem). Its position along the line becomes a
 * distance along the curve, its distance from the first line's baseline a
 * distance from the curve.
 */

import { lengthToNumber, splitEffects } from '../utils.js'
import {
  flatten,
  mapPoints,
  parsePath,
  serializePath,
  type Point,
  type Segment,
} from './path.js'

export const TEXT_PATH = '--satori-text-path'
export const TEXT_PATH_START = '--satori-text-path-start'
export const TEXT_PATH_SIDE = '--satori-text-path-side'
export const TEXT_PATH_CORNERS = '--satori-text-path-corners'
export const TEXT_PATH_OFFSET = '--satori-text-path-offset'

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** A curve as points with their distance along it. */
interface Curve {
  points: Point[]
  lengths: number[]
  closed: boolean
}

const POSITIONS: Record<string, number> = {
  left: 0,
  top: 0,
  center: 0.5,
  right: 1,
  bottom: 1,
}

/**
 * Parses `none | circle() | ellipse() | path()` into path data, in the
 * coordinates of the image. The shapes take the arguments of `clip-path`'s,
 * relative to `box`; `circle()` and `ellipse()` start at the top and run
 * clockwise.
 */
export function parseTextPathShape(
  value: string,
  box: Box,
  fontSize: number,
  style: Record<string, string | number>,
  outlines?: Map<string, string>
): string | undefined {
  value = value.trim()
  if (!value || value === 'none') return
  const match = value.match(/^([a-z]+)\((.*)\)$/is)
  const invalid = () => new Error(`Invalid \`${TEXT_PATH}\` value: "${value}".`)
  if (!match) throw invalid()
  const name = match[1].toLowerCase()
  const args = match[2].trim()
  const length = (token: string, basis: number) => {
    const n = lengthToNumber(token, fontSize, basis, style, true)
    if (n === undefined || Number.isNaN(n)) throw invalid()
    return n
  }
  const position = (tokens: string[]): Point => {
    const keyword = (token: string, axis: 'x' | 'y') => {
      const basis = axis === 'x' ? box.width : box.height
      return token in POSITIONS
        ? POSITIONS[token] * basis
        : length(token, basis)
    }
    const [x = 'center', y = 'center'] =
      tokens.length === 1 && ['top', 'bottom'].includes(tokens[0])
        ? ['center', tokens[0]]
        : tokens
    return [box.left + keyword(x, 'x'), box.top + keyword(y, 'y')]
  }

  if (name === 'path') {
    const d = args.match(/^(?:(nonzero|evenodd)\s*,\s*)?(["'])(.*)\2$/s)?.[3]
    if (d === undefined) throw invalid()
    // Relative to the box, like `clip-path: path()`.
    return serializePath(
      mapPoints(parsePath(d), ([x, y]) => [box.left + x, box.top + y])
    )
  }
  if (name === 'circle' || name === 'ellipse') {
    const [radii, at] = args.split(/\s+at\s+/i)
    const tokens = splitEffects(radii || '', /\s/).filter(Boolean)
    const [cx, cy] = position(splitEffects(at || '', /\s/).filter(Boolean))
    const side = (token: string | undefined, axis: 'x' | 'y' | 'r') => {
      const toLeft = cx - box.left
      const toTop = cy - box.top
      const toRight = box.left + box.width - cx
      const toBottom = box.top + box.height - cy
      const closest =
        axis === 'x'
          ? Math.min(toLeft, toRight)
          : axis === 'y'
          ? Math.min(toTop, toBottom)
          : Math.min(toLeft, toRight, toTop, toBottom)
      const farthest =
        axis === 'x'
          ? Math.max(toLeft, toRight)
          : axis === 'y'
          ? Math.max(toTop, toBottom)
          : Math.max(toLeft, toRight, toTop, toBottom)
      if (!token || token === 'closest-side') return closest
      if (token === 'farthest-side') return farthest
      const basis =
        axis === 'x'
          ? box.width
          : axis === 'y'
          ? box.height
          : Math.hypot(box.width, box.height) / Math.SQRT2
      return length(token, basis)
    }
    const rx = name === 'circle' ? side(tokens[0], 'r') : side(tokens[0], 'x')
    const ry = name === 'circle' ? rx : side(tokens[1], 'y')
    if (!(rx > 0) || !(ry > 0)) throw invalid()
    return `M${cx} ${cy - ry}A${rx} ${ry} 0 1 1 ${cx} ${
      cy + ry
    }A${rx} ${ry} 0 1 1 ${cx} ${cy - ry}Z`
  }
  if (name === 'outline') {
    // `outline(#<id> [contour <n>])`: a contour of the glyphs of the element
    // with that `id`, drawn before, the first by default. Contours run
    // clockwise from their top, like `circle()`, so text stands outside.
    const m = args.match(/^#([^\s]+)(?:\s+contour\s+(\d+))?$/i)
    if (!m) throw invalid()
    const outline = outlines?.get(m[1])
    if (!outline) {
      throw new Error(
        `\`outline(#${m[1]})\` in \`${TEXT_PATH}\` needs an element with that id, with text, drawn before it.`
      )
    }
    const polygons = flatten(parsePath(outline), 0.1).filter(
      (p) => p.length > 2
    )
    const index = (m[2] ? Number(m[2]) : 1) - 1
    if (!polygons[index]) throw invalid()
    // Without repeated points, such as the contour's closing point: rotated
    // to the middle, a zero-length segment would break the curve's normals.
    let points = polygons[index].filter((p, i, all) => {
      const q = all[(i + 1) % all.length]
      return Math.abs(p[0] - q[0]) > 1e-3 || Math.abs(p[1] - q[1]) > 1e-3
    })
    if (points.length < 3) throw invalid()
    let area = 0
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i]
      const [x1, y1] = points[(i + 1) % points.length]
      area += x0 * y1 - x1 * y0
    }
    // Clockwise on screen, where y points down, has a positive area.
    if (area < 0) points = [...points].reverse()
    let top = 0
    for (let i = 1; i < points.length; i++) {
      if (points[i][1] < points[top][1]) top = i
    }
    points = [...points.slice(top), ...points.slice(0, top)]
    return `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`
  }
  if (name === 'inset' || name === 'rect') {
    // `inset(<top> <right> <bottom> <left> round <radius>)` is inset from the
    // edges, `rect()` has the offsets of its edges from the top and left
    // edges, like with `clip-path`. Both start at the middle of the top edge
    // and run clockwise.
    const [offsets, round] = args.split(/\s+round\s+/i)
    const tokens = splitEffects(offsets || '', /\s/).filter(Boolean)
    if (!tokens.length || tokens.length > 4) throw invalid()
    const [t, r = t, b = t, l = r] = tokens
    let x0: number, y0: number, x1: number, y1: number
    if (name === 'inset') {
      x0 = box.left + length(l, box.width)
      y0 = box.top + length(t, box.height)
      x1 = box.left + box.width - length(r, box.width)
      y1 = box.top + box.height - length(b, box.height)
    } else {
      const edge = (token: string, basis: number, auto: number) =>
        token === 'auto' ? auto : length(token, basis)
      y0 = box.top + edge(t, box.height, 0)
      x1 = box.left + edge(r, box.width, box.width)
      y1 = box.top + edge(b, box.height, box.height)
      x0 = box.left + edge(l, box.width, 0)
    }
    if (!(x1 > x0) || !(y1 > y0)) throw invalid()
    const radius = Math.min(
      round ? length(round.trim().split(/\s+/)[0], box.width) : 0,
      (x1 - x0) / 2,
      (y1 - y0) / 2
    )
    const k = Math.max(radius, 0)
    const cx = (x0 + x1) / 2
    const arc = (x: number, y: number) =>
      k ? `A${k} ${k} 0 0 1 ${x} ${y}` : ''
    return (
      `M${cx} ${y0}H${x1 - k}${arc(x1, y0 + k)}V${y1 - k}${arc(x1 - k, y1)}` +
      `H${x0 + k}${arc(x0, y1 - k)}V${y0 + k}${arc(x0 + k, y0)}Z`
    )
  }
  throw new Error(`Unsupported \`${name}()\` in \`${TEXT_PATH}\`.`)
}

function curveOf(d: string, reverse: boolean): Curve | undefined {
  const segments = parsePath(d)
  // The first subpath; a closed one wraps around.
  const closed = segments.some((s) => s.type === 'Z')
  const polygons = flatten(segments, 0.05)
  let points = polygons[0]
  if (!points || points.length < 2) {
    // An open path with two points isn't a polygon to `flatten`; read it as lines.
    const open = segments
      .filter((s): s is Exclude<Segment, { type: 'Z' }> => s.type !== 'Z')
      .map((s) => s.to)
    if (open.length < 2) return
    points = open
  }
  if (closed) points = [...points, points[0]]
  if (reverse) points = [...points].reverse()
  const lengths = [0]
  for (let i = 1; i < points.length; i++) {
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1]
        )
    )
  }
  if (!lengths[lengths.length - 1]) return
  return { points, lengths, closed }
}

/**
 * The curve moved by `offset` along its normal, for a line below the first:
 * the lines keep their spacing instead of crowding on the inside of a bend.
 */
function parallel(curve: Curve, offset: number): Curve {
  if (!offset) return curve
  const { points, closed } = curve
  const n = points.length
  const moved = points.map((p, i): Point => {
    // The normal at a point, from the directions of the segments around it.
    const prev = points[i > 0 ? i - 1 : closed ? n - 2 : 0]
    const next = points[i < n - 1 ? i + 1 : closed ? 1 : n - 1]
    const dx = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const length = Math.hypot(dx, dy) || 1
    return [p[0] - (dy / length) * offset, p[1] + (dx / length) * offset]
  })
  const lengths = [0]
  for (let i = 1; i < n; i++) {
    lengths.push(
      lengths[i - 1] +
        Math.hypot(moved[i][0] - moved[i - 1][0], moved[i][1] - moved[i - 1][1])
    )
  }
  // Inside a bend tighter than the offset the curve folds; keep the original.
  return lengths[n - 1] > 0 ? { points: moved, lengths, closed } : curve
}

/** The point and unit tangent at a distance along the curve; past its ends, along the tangent there. */
function pointAt(curve: Curve, s: number): [Point, Point] {
  const { points, lengths, closed } = curve
  const total = lengths[lengths.length - 1]
  if (closed) s = ((s % total) + total) % total
  let i = 1
  if (s <= 0) i = 1
  else if (s >= total) i = points.length - 1
  else {
    let lo = 1
    let hi = points.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (lengths[mid] < s) lo = mid + 1
      else hi = mid
    }
    i = lo
  }
  const a = points[i - 1]
  const b = points[i]
  const segment = lengths[i] - lengths[i - 1] || 1
  const tangent: Point = [(b[0] - a[0]) / segment, (b[1] - a[1]) / segment]
  const t = (s - lengths[i - 1]) / segment
  return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], tangent]
}

/** Subpaths of path data, each with its bounds (control points included). */
function contours(d: string) {
  const result: {
    segments: Segment[]
    x0: number
    x1: number
    y0: number
    y1: number
  }[] = []
  for (const s of parsePath(d)) {
    if (s.type === 'M' || !result.length)
      result.push({
        segments: [],
        x0: Infinity,
        x1: -Infinity,
        y0: Infinity,
        y1: -Infinity,
      })
    const c = result[result.length - 1]
    c.segments.push(s)
    const points =
      s.type === 'Z'
        ? []
        : s.type === 'C'
        ? [s.c1, s.c2, s.to]
        : s.type === 'Q'
        ? [s.c, s.to]
        : [s.to]
    for (const [x, y] of points) {
      c.x0 = Math.min(c.x0, x)
      c.x1 = Math.max(c.x1, x)
      c.y0 = Math.min(c.y0, y)
      c.y1 = Math.max(c.y1, y)
    }
  }
  return result.filter((c) => c.x0 <= c.x1)
}

export interface TextPathOptions {
  /** Path data of the curve, in the coordinates of the image. */
  curve: string
  /** Where the text starts along the curve, as a length or a percentage of its length. */
  start: string
  /** `right` runs the curve backwards. */
  side: string
  /** `avoid` moves words that would turn a corner past it. */
  corners?: string
  /** Moves the curve along its normal, towards the side the glyphs stand
   * on: out of a clockwise shape. */
  offset?: number
  /** The outlines to find words in, if there are more than `outline`. */
  words?: string
  /** The point of each line placed at the start: its left edge, center or right edge. */
  anchorX: number
  /** The baselines of the lines, top to bottom. */
  baselines: number[]
  fontSize: number
  style: Record<string, string | number>
}

type Contour = ReturnType<typeof contours>[number]

/**
 * The glyphs of each line, by line index: contours of a line overlapping
 * horizontally by a third of the narrower one, or one inside the other, on
 * the line whose baseline is nearest to their middle.
 */
function glyphsByLine(outline: string, baselines: number[]) {
  const lineOf = (c: Contour) => {
    const middle = (c.y0 + c.y1) / 2
    let best = 0
    for (let i = 0; i < baselines.length; i++) {
      if (Math.abs(baselines[i] - middle) < Math.abs(baselines[best] - middle))
        best = i
    }
    return best
  }
  const lines = new Map<number, Contour[]>()
  for (const c of contours(outline)) {
    const line = lineOf(c)
    lines.set(line, [...(lines.get(line) || []), c])
  }
  const result = new Map<number, Contour[][]>()
  for (const [line, list] of lines) {
    list.sort((a, b) => a.x0 - b.x0)
    const glyphs: Contour[][] = []
    for (const c of list) {
      const glyph = glyphs[glyphs.length - 1]
      if (glyph) {
        const x0 = Math.min(...glyph.map((g) => g.x0))
        const x1 = Math.max(...glyph.map((g) => g.x1))
        const overlap = Math.min(x1, c.x1) - Math.max(x0, c.x0)
        if (overlap > Math.min(x1 - x0, c.x1 - c.x0) / 3) {
          glyph.push(c)
          continue
        }
      }
      glyphs.push([c])
    }
    result.set(line, glyphs)
  }
  return result
}

const extent = (glyph: Contour[]) => [
  Math.min(...glyph.map((g) => g.x0)),
  Math.max(...glyph.map((g) => g.x1)),
]

/**
 * Words of a line, as horizontal extents: glyphs split by gaps wider than a
 * fifth of the font size, and than twice the usual gap, for spaced letters.
 */
function wordsOf(glyphs: Contour[][], fontSize: number) {
  const extents = glyphs.map(extent).sort((a, b) => a[0] - b[0])
  const gaps = extents
    .slice(1)
    .map(([x0], i) => x0 - extents[i][1])
    .sort((a, b) => a - b)
  const usual = gaps.length ? gaps[gaps.length >> 1] : 0
  const threshold = Math.max(fontSize * 0.2, usual * 2)
  const words: [number, number][] = []
  for (const [x0, x1] of extents) {
    const word = words[words.length - 1]
    if (word && x0 - word[1] <= threshold) word[1] = Math.max(word[1], x1)
    else words.push([x0, x1])
  }
  return words
}

/**
 * The corners of a curve, as ranges of distance along it: where it turns by
 * more than 45° within `window`, e.g. a sharp corner or a tight round one.
 */
function cornersOf(curve: Curve, window: number) {
  const { points, lengths, closed } = curve
  const n = points.length
  const turns: { s: number; angle: number }[] = []
  for (let i = closed ? 0 : 1; i < n - 1; i++) {
    const prev = points[i > 0 ? i - 1 : n - 2]
    const next = points[i + 1]
    const a = Math.atan2(points[i][1] - prev[1], points[i][0] - prev[0])
    const b = Math.atan2(next[1] - points[i][1], next[0] - points[i][0])
    let angle = b - a
    while (angle > Math.PI) angle -= 2 * Math.PI
    while (angle < -Math.PI) angle += 2 * Math.PI
    if (Math.abs(angle) > 0.01) turns.push({ s: lengths[i], angle })
  }
  const corners: [number, number][] = []
  let i = 0
  while (i < turns.length) {
    let j = i
    let total = turns[i].angle
    while (j + 1 < turns.length && turns[j + 1].s - turns[i].s <= window) {
      j++
      total += turns[j].angle
    }
    if (Math.abs(total) > Math.PI / 4) {
      corners.push([turns[i].s, turns[j].s])
      i = j + 1
    } else {
      i++
    }
  }
  return corners
}

/**
 * How far each word of a line moves along the curve so that none turns a
 * corner: a word that would is moved past it, with the words after it.
 */
function cornerShifts(
  words: [number, number][],
  path: Curve,
  begin: number,
  anchorX: number,
  fontSize: number
) {
  const total = path.lengths[path.lengths.length - 1]
  // A round corner counts while its radius is under about 2.5em: a word set
  // around it would visibly bend.
  const corners = cornersOf(path, fontSize * 2)
  const pad = fontSize * 0.15
  const shifts: number[] = []
  let shift = 0
  for (const [x0, x1] of words) {
    for (let tries = 0; tries < corners.length + 1; tries++) {
      const s0 = begin + x0 - anchorX + shift
      const s1 = s0 + (x1 - x0)
      let moved = false
      for (const [c0, c1] of corners) {
        // Corners again on each turn around a closed curve.
        const turns = path.closed ? Math.floor((s0 - c1 - pad) / total) + 1 : 0
        const offset = turns * total
        if (s0 < c1 + offset + pad && s1 > c0 + offset - pad) {
          shift += c1 + offset + pad - s0
          moved = true
          break
        }
      }
      if (!moved) break
    }
    shifts.push(shift)
  }
  return shifts
}

/** Glyph outlines (path data) set along the curve. */
export function setOnPath(outline: string, options: TextPathOptions): string {
  if (!outline.trim()) return outline
  const base = curveOf(options.curve, options.side === 'right')
  if (!base || !options.baselines.length) return outline
  // The normal of `parallel()` points to the glyphs' feet.
  const curve = options.offset ? parallel(base, -options.offset) : base
  const total = curve.lengths[curve.lengths.length - 1]
  const start =
    lengthToNumber(
      options.start || '0',
      options.fontSize,
      total,
      options.style,
      true
    ) || 0
  const first = options.baselines[0]
  const avoidCorners = options.corners === 'avoid'
  const wordLines = avoidCorners
    ? glyphsByLine(options.words || outline, options.baselines)
    : undefined

  let result = ''
  for (const [line, glyphs] of glyphsByLine(outline, options.baselines)) {
    const baseline = options.baselines[line]
    // Each line on its own parallel curve, starting at the same fraction of it.
    const path = parallel(curve, baseline - first)
    const scale = path.lengths[path.lengths.length - 1] / total
    const begin = start * scale
    const words = wordLines?.get(line)
      ? wordsOf(wordLines.get(line)!, options.fontSize)
      : []
    const shifts = words.length
      ? cornerShifts(words, path, begin, options.anchorX, options.fontSize)
      : []
    for (const glyph of glyphs) {
      const [x0, x1] = extent(glyph)
      const center = (x0 + x1) / 2
      const word = words.findIndex(([a, b]) => center >= a && center <= b)
      const shift = word >= 0 ? shifts[word] : 0
      const [point, tangent] = pointAt(
        path,
        begin + (center - options.anchorX) + shift
      )
      const normal: Point = [-tangent[1], tangent[0]]
      const place = ([x, y]: Point): Point => {
        const along = x - center
        const across = y - baseline
        return [
          point[0] + tangent[0] * along + normal[0] * across,
          point[1] + tangent[1] * along + normal[1] * across,
        ]
      }
      for (const c of glyph)
        result += serializePath(mapPoints(c.segments, place))
    }
  }
  return result
}
