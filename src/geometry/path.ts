/**
 * Path geometry for the Satori extensions that change shapes
 * (`--satori-long-shadow`, `--satori-warp`): SVG path data parsed into
 * absolute segments, transformed, subdivided, flattened and serialized.
 */

export type Point = [number, number]
export type Matrix = [number, number, number, number, number, number]

export type Segment =
  | { type: 'M'; to: Point }
  | { type: 'L'; to: Point }
  | { type: 'C'; c1: Point; c2: Point; to: Point }
  | { type: 'Q'; c: Point; to: Point }
  | { type: 'Z' }

const ARGUMENTS: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
}

/**
 * Parses path data into absolute segments: horizontal and vertical lines
 * become lines, smooth curves explicit curves, and elliptical arcs cubic
 * curves. Invalid data parses as far as it's valid, like in browsers.
 */
export function parsePath(data: string): Segment[] {
  const tokens =
    data.match(/[a-df-z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || []
  const segments: Segment[] = []
  let current: Point = [0, 0]
  let start: Point = [0, 0]
  let control: Point | undefined
  let previous = ''
  let command = ''
  let i = 0
  const n = () => Number(tokens[i++])

  while (i < tokens.length) {
    const from = i
    if (/[a-z]/i.test(tokens[i])) command = tokens[i++]
    // Numbers that follow no command, or a closepath, which takes none, are
    // an error, where browsers stop.
    else if (!command || command === 'z' || command === 'Z') break
    else if (command === 'm') command = 'l'
    else if (command === 'M') command = 'L'
    const lower = command.toLowerCase()
    const count = ARGUMENTS[lower]
    if (count === undefined || i + count > tokens.length) break
    const relative = command === lower
    const p = (x: number, y: number): Point =>
      relative ? [current[0] + x, current[1] + y] : [x, y]
    let nextControl: Point | undefined
    switch (lower) {
      case 'm':
        current = start = p(n(), n())
        segments.push({ type: 'M', to: current })
        break
      case 'l':
        current = p(n(), n())
        segments.push({ type: 'L', to: current })
        break
      case 'h': {
        const x = n()
        current = [relative ? current[0] + x : x, current[1]]
        segments.push({ type: 'L', to: current })
        break
      }
      case 'v': {
        const y = n()
        current = [current[0], relative ? current[1] + y : y]
        segments.push({ type: 'L', to: current })
        break
      }
      case 'c':
      case 's': {
        const c1: Point =
          lower === 'c'
            ? p(n(), n())
            : control && /[cs]/i.test(previous)
            ? [2 * current[0] - control[0], 2 * current[1] - control[1]]
            : current
        const c2 = p(n(), n())
        const to = p(n(), n())
        segments.push({ type: 'C', c1, c2, to })
        nextControl = c2
        current = to
        break
      }
      case 'q':
      case 't': {
        const c: Point =
          lower === 'q'
            ? p(n(), n())
            : control && /[qt]/i.test(previous)
            ? [2 * current[0] - control[0], 2 * current[1] - control[1]]
            : current
        const to = p(n(), n())
        segments.push({ type: 'Q', c, to })
        nextControl = c
        current = to
        break
      }
      case 'a': {
        const rx = n()
        const ry = n()
        const rotation = n()
        const large = n() !== 0
        const sweep = n() !== 0
        const to = p(n(), n())
        segments.push(
          ...arcToCubics(current, rx, ry, rotation, large, sweep, to)
        )
        current = to
        break
      }
      case 'z':
        segments.push({ type: 'Z' })
        current = start
        break
    }
    control = nextControl
    previous = command
    // Every step reads a token, so the loop ends.
    if (i === from) break
  }
  return segments
}

/** An elliptical arc as cubic curves, at most a quarter turn each (SVG 2, F.6.5). */
function arcToCubics(
  from: Point,
  rx: number,
  ry: number,
  rotation: number,
  large: boolean,
  sweep: boolean,
  to: Point
): Segment[] {
  if (from[0] === to[0] && from[1] === to[1]) return []
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  if (!rx || !ry) return [{ type: 'L', to }]
  const phi = (rotation * Math.PI) / 180
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const dx = (from[0] - to[0]) / 2
  const dy = (from[1] - to[1]) / 2
  const x1 = cos * dx + sin * dy
  const y1 = -sin * dx + cos * dy
  const scale = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
  if (scale > 1) {
    rx *= Math.sqrt(scale)
    ry *= Math.sqrt(scale)
  }
  const sign = large === sweep ? -1 : 1
  const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
  const coefficient =
    sign *
    Math.sqrt(Math.max(0, numerator / (rx * rx * y1 * y1 + ry * ry * x1 * x1)))
  const cx1 = (coefficient * rx * y1) / ry
  const cy1 = (-coefficient * ry * x1) / rx
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2
  const cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    return a
  }
  const theta = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry)
  let delta = angle(
    (x1 - cx1) / rx,
    (y1 - cy1) / ry,
    (-x1 - cx1) / rx,
    (-y1 - cy1) / ry
  )
  if (!sweep && delta > 0) delta -= 2 * Math.PI
  if (sweep && delta < 0) delta += 2 * Math.PI
  const parts = Math.ceil(Math.abs(delta) / (Math.PI / 2))
  const step = delta / parts
  const k = (4 / 3) * Math.tan(step / 4)
  const point = (t: number): Point => [
    cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  ]
  const derivative = (t: number): Point => [
    -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  ]
  const result: Segment[] = []
  for (let i = 0; i < parts; i++) {
    const t1 = theta + i * step
    const t2 = t1 + step
    const p1 = point(t1)
    const p2 = i === parts - 1 ? to : point(t2)
    const d1 = derivative(t1)
    const d2 = derivative(t2)
    result.push({
      type: 'C',
      c1: [p1[0] + k * d1[0], p1[1] + k * d1[1]],
      c2: [p2[0] - k * d2[0], p2[1] - k * d2[1]],
      to: p2,
    })
  }
  return result
}

const fmt = (n: number) => {
  const r = Math.round(n * 100) / 100
  return Object.is(r, -0) ? '0' : String(r)
}
const pt = (p: Point) => `${fmt(p[0])} ${fmt(p[1])}`

export function serializePath(segments: Segment[]): string {
  return segments
    .map((s) =>
      s.type === 'Z'
        ? 'Z'
        : s.type === 'C'
        ? `C${pt(s.c1)} ${pt(s.c2)} ${pt(s.to)}`
        : s.type === 'Q'
        ? `Q${pt(s.c)} ${pt(s.to)}`
        : `${s.type}${pt(s.to)}`
    )
    .join('')
}

/** Every point of the segments mapped by a function (control points included). */
export function mapPoints(
  segments: Segment[],
  f: (p: Point) => Point
): Segment[] {
  return segments.map((s) =>
    s.type === 'Z'
      ? s
      : s.type === 'C'
      ? { type: 'C', c1: f(s.c1), c2: f(s.c2), to: f(s.to) }
      : s.type === 'Q'
      ? { type: 'Q', c: f(s.c), to: f(s.to) }
      : { type: s.type, to: f(s.to) }
  )
}

export function applyMatrix([a, b, c, d, e, f]: Matrix, [x, y]: Point): Point {
  return [a * x + c * y + e, b * x + d * y + f]
}

export function multiply(
  [a1, b1, c1, d1, e1, f1]: Matrix,
  [a2, b2, c2, d2, e2, f2]: Matrix
): Matrix {
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

const lerp = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]
const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** A cubic curve's points at `t` (de Casteljau), and its two halves split there. */
function splitCubic(p0: Point, c1: Point, c2: Point, p3: Point, t: number) {
  const a = lerp(p0, c1, t),
    b = lerp(c1, c2, t),
    c = lerp(c2, p3, t)
  const d = lerp(a, b, t),
    e = lerp(b, c, t)
  const m = lerp(d, e, t)
  return [
    { c1: a, c2: d, to: m },
    { c1: e, c2: c, to: p3 },
  ]
}

const curveLength = (p0: Point, c1: Point, c2: Point, to: Point) =>
  dist(p0, c1) + dist(c1, c2) + dist(c2, to)

/**
 * The segments cut into pieces no longer than `step`, so that a nonlinear
 * mapping bends straight lines and keeps curves close: lines into lines,
 * curves into curves (quadratic curves are raised to cubic ones). At most
 * about `maxPieces` pieces are made: longer paths get longer pieces.
 */
export function subdivide(
  segments: Segment[],
  step: number,
  maxPieces = 100000
): Segment[] {
  // The length of each segment (its control polygon's, for curves), with
  // lengths that aren't finite left as one piece.
  const lengths: number[] = []
  {
    let current: Point = [0, 0]
    let start: Point = [0, 0]
    for (const s of segments) {
      if (s.type === 'M') {
        current = start = s.to
        lengths.push(0)
        continue
      }
      const to = s.type === 'Z' ? start : s.to
      const length =
        s.type === 'L' || s.type === 'Z'
          ? dist(current, to)
          : s.type === 'Q'
          ? curveLength(
              current,
              lerp(current, s.c, 2 / 3),
              lerp(to, s.c, 2 / 3),
              to
            )
          : curveLength(current, s.c1, s.c2, to)
      lengths.push(Number.isFinite(length) ? length : 0)
      current = to
    }
  }
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (total / step > maxPieces) step = total / maxPieces
  const result: Segment[] = []
  let current: Point = [0, 0]
  let start: Point = [0, 0]
  for (const [index, s] of segments.entries()) {
    if (s.type === 'M') {
      result.push(s)
      current = start = s.to
      continue
    }
    const to = s.type === 'Z' ? start : s.to
    if (s.type === 'L' || s.type === 'Z') {
      const pieces = Math.max(1, Math.ceil(lengths[index] / step))
      for (let i = 1; i < pieces; i++)
        result.push({ type: 'L', to: lerp(current, to, i / pieces) })
      result.push(s.type === 'Z' ? { type: 'L', to } : s)
      if (s.type === 'Z') result.push({ type: 'Z' })
    } else {
      let c1: Point, c2: Point
      if (s.type === 'Q') {
        c1 = lerp(current, s.c, 2 / 3)
        c2 = lerp(to, s.c, 2 / 3)
      } else {
        c1 = s.c1
        c2 = s.c2
      }
      const pieces = Math.max(1, Math.ceil(lengths[index] / step))
      let p0 = current
      let rest = { c1, c2, to }
      for (let i = 0; i < pieces - 1; i++) {
        const [first, second] = splitCubic(
          p0,
          rest.c1,
          rest.c2,
          rest.to,
          1 / (pieces - i)
        )
        result.push({ type: 'C', ...first })
        p0 = first.to
        rest = second
      }
      result.push({ type: 'C', ...rest })
    }
    current = to
  }
  return result
}

/**
 * The outlines of the segments as closed polygons, curves flattened to lines
 * no longer than `tolerance` away from them.
 */
export function flatten(segments: Segment[], tolerance = 0.25): Point[][] {
  const polygons: Point[][] = []
  let polygon: Point[] = []
  let current: Point = [0, 0]
  const close = () => {
    if (polygon.length > 2) polygons.push(polygon)
    polygon = []
  }
  for (const s of segments) {
    if (s.type === 'M') {
      close()
      polygon = [s.to]
      current = s.to
    } else if (s.type === 'Z') {
      close()
    } else if (s.type === 'L') {
      polygon.push(s.to)
      current = s.to
    } else {
      const c1 = s.type === 'Q' ? lerp(current, s.c, 2 / 3) : s.c1
      const c2 = s.type === 'Q' ? lerp(s.to, s.c, 2 / 3) : s.c2
      const length = dist(current, c1) + dist(c1, c2) + dist(c2, s.to)
      const pieces = Math.max(
        1,
        Math.min(64, Math.ceil(Math.sqrt(length / tolerance)))
      )
      for (let i = 1; i <= pieces; i++) {
        const t = i / pieces
        const u = 1 - t
        polygon.push([
          u * u * u * current[0] +
            3 * u * u * t * c1[0] +
            3 * u * t * t * c2[0] +
            t * t * t * s.to[0],
          u * u * u * current[1] +
            3 * u * u * t * c1[1] +
            3 * u * t * t * c2[1] +
            t * t * t * s.to[1],
        ])
      }
      current = s.to
    }
  }
  close()
  return polygons
}
