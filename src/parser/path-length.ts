/**
 * The lengths of SVG shapes, for `pathLength`, which some renderers don't
 * support: their dashes are scaled to the actual lengths instead.
 */

type Point = [number, number]

const SEGMENTS = 32

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** The length of a curve, by sampling points on it. */
function curveLength(at: (t: number) => Point) {
  let length = 0
  let previous = at(0)
  for (let i = 1; i <= SEGMENTS; i++) {
    const point = at(i / SEGMENTS)
    length += distance(previous, point)
    previous = point
  }
  return length
}

function cubic(p0: Point, p1: Point, p2: Point, p3: Point) {
  return curveLength((t) => {
    const u = 1 - t
    const a = u * u * u
    const b = 3 * u * u * t
    const c = 3 * u * t * t
    const d = t * t * t
    return [
      a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
      a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    ]
  })
}

function quadratic(p0: Point, p1: Point, p2: Point) {
  return curveLength((t) => {
    const u = 1 - t
    return [
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]
  })
}

/**
 * The length of an elliptical arc, from its endpoint parameterization.
 * https://www.w3.org/TR/SVG2/implnote.html#ArcConversionEndpointToCenter
 */
function arc(
  from: Point,
  rx: number,
  ry: number,
  rotation: number,
  largeArc: boolean,
  sweep: boolean,
  to: Point
) {
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  if (!rx || !ry) return distance(from, to)
  const phi = (rotation * Math.PI) / 180
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const dx = (from[0] - to[0]) / 2
  const dy = (from[1] - to[1]) / 2
  const x1 = cos * dx + sin * dy
  const y1 = -sin * dx + cos * dy
  // Radii that are too small are scaled up.
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
  if (lambda > 1) {
    rx *= Math.sqrt(lambda)
    ry *= Math.sqrt(lambda)
  }
  const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
  const denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1
  let factor = Math.sqrt(Math.max(0, numerator / denominator))
  if (largeArc === sweep) factor = -factor
  const cx1 = (factor * rx * y1) / ry
  const cy1 = (-factor * ry * x1) / rx
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    return a
  }
  const start = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry)
  let delta = angle(
    (x1 - cx1) / rx,
    (y1 - cy1) / ry,
    (-x1 - cx1) / rx,
    (-y1 - cy1) / ry
  )
  if (!sweep && delta > 0) delta -= 2 * Math.PI
  if (sweep && delta < 0) delta += 2 * Math.PI
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2
  const cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2
  return curveLength((t) => {
    const theta = start + delta * t
    const x = rx * Math.cos(theta)
    const y = ry * Math.sin(theta)
    return [cx + cos * x - sin * y, cy + sin * x + cos * y]
  })
}

const ARGUMENT_COUNTS: Record<string, number> = {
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

/** The length of path data, or `undefined` if it's invalid. */
export function getPathDataLength(data: string): number | undefined {
  const tokens = data.match(/[a-df-z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)
  if (!tokens) return 0
  let length = 0
  let current: Point = [0, 0]
  let start: Point = [0, 0]
  // The control point of the previous curve, for smooth curves.
  let control: Point | undefined
  let previousCommand = ''
  let command = ''
  let i = 0
  const number = () => {
    const value = Number(tokens[i++])
    if (Number.isNaN(value)) throw new Error('Invalid path data')
    return value
  }
  try {
    while (i < tokens.length) {
      if (/[a-z]/i.test(tokens[i])) {
        command = tokens[i++]
      } else if (!command) {
        return
      } else if (command === 'm') {
        // Coordinates after a move are lines.
        command = 'l'
      } else if (command === 'M') {
        command = 'L'
      }
      const lower = command.toLowerCase()
      const relative = command === lower && lower !== 'z'
      const count = ARGUMENT_COUNTS[lower]
      if (count === undefined) return
      if (count && i + count > tokens.length) return
      const point = (x: number, y: number): Point =>
        relative ? [current[0] + x, current[1] + y] : [x, y]
      let next: Point = current
      let nextControl: Point | undefined
      switch (lower) {
        case 'm':
          next = point(number(), number())
          start = next
          break
        case 'l':
          next = point(number(), number())
          length += distance(current, next)
          break
        case 'h': {
          const x = number()
          next = [relative ? current[0] + x : x, current[1]]
          length += distance(current, next)
          break
        }
        case 'v': {
          const y = number()
          next = [current[0], relative ? current[1] + y : y]
          length += distance(current, next)
          break
        }
        case 'c': {
          const p1 = point(number(), number())
          const p2 = point(number(), number())
          next = point(number(), number())
          length += cubic(current, p1, p2, next)
          nextControl = p2
          break
        }
        case 's': {
          const p1: Point =
            control && /[cs]/i.test(previousCommand)
              ? [2 * current[0] - control[0], 2 * current[1] - control[1]]
              : current
          const p2 = point(number(), number())
          next = point(number(), number())
          length += cubic(current, p1, p2, next)
          nextControl = p2
          break
        }
        case 'q': {
          const p1 = point(number(), number())
          next = point(number(), number())
          length += quadratic(current, p1, next)
          nextControl = p1
          break
        }
        case 't': {
          const p1: Point =
            control && /[qt]/i.test(previousCommand)
              ? [2 * current[0] - control[0], 2 * current[1] - control[1]]
              : current
          next = point(number(), number())
          length += quadratic(current, p1, next)
          nextControl = p1
          break
        }
        case 'a': {
          const rx = number()
          const ry = number()
          const rotation = number()
          const largeArc = number() !== 0
          const sweep = number() !== 0
          next = point(number(), number())
          length += arc(current, rx, ry, rotation, largeArc, sweep, next)
          break
        }
        case 'z':
          next = start
          length += distance(current, next)
          break
      }
      current = next
      control = nextControl
      previousCommand = command
      if (lower === 'z' && i < tokens.length && !/[a-z]/i.test(tokens[i])) {
        return
      }
    }
  } catch {
    return
  }
  return length
}

/**
 * The length of an SVG shape element from its attributes, or `undefined` if
 * it's unknown.
 */
export function getShapeLength(
  type: string,
  attrs: Record<string, unknown>
): number | undefined {
  const n = (name: string) => {
    const value = parseFloat(String(attrs[name] ?? 0))
    return Number.isFinite(value) ? value : 0
  }
  switch (type) {
    case 'path':
      return typeof attrs.d === 'string'
        ? getPathDataLength(attrs.d)
        : undefined
    case 'line':
      return Math.hypot(n('x2') - n('x1'), n('y2') - n('y1'))
    case 'circle':
      return 2 * Math.PI * n('r')
    case 'ellipse': {
      // Ramanujan's approximation.
      const a = n('rx')
      const b = n('ry')
      return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))
    }
    case 'rect':
      // Without rounded corners.
      return 2 * (n('width') + n('height'))
    case 'polyline':
    case 'polygon': {
      const values = String(attrs.points ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      if (values.some(Number.isNaN)) return
      let length = 0
      for (let i = 2; i + 1 < values.length; i += 2) {
        length += Math.hypot(
          values[i] - values[i - 2],
          values[i + 1] - values[i - 1]
        )
      }
      if (type === 'polygon' && values.length >= 4) {
        length += Math.hypot(
          values[0] - values[values.length - 2],
          values[1] - values[values.length - 1]
        )
      }
      return length
    }
  }
}
