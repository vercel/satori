/**
 * `--satori-warp` (spec/index.html): deforms everything an element draws.
 * Satori draws text as glyph outlines and boxes as paths, so the geometry
 * itself is warped: every point of the element's paths (and shapes, turned
 * into paths) runs through the warp functions, after straight segments are cut
 * into short pieces so they bend. The result is plain vector paths, exact at
 * any resolution and the same in every renderer.
 *
 * The warp happens in the element's own coordinates, before its transform,
 * over its border box. Clip paths and masks bend with what they clip; fills
 * (gradients, patterns) and raster images aren't warped.
 */

import {
  buildXMLString,
  calcDegree,
  lengthToNumber,
  splitEffects,
} from '../utils.js'
import { svgTransformToCSS } from '../parser/svg-transform.js'
import {
  applyMatrix,
  mapPoints,
  multiply,
  parsePath,
  serializePath,
  subdivide,
  type Matrix,
  type Point,
} from './path.js'

export const WARP = '--satori-warp'

export type WarpFunction =
  | { type: 'arc' | 'arch' | 'twist'; angle: number }
  | { type: 'bulge'; amount: number }
  | { type: 'wave'; amplitude: number; wavelength: number; phase: number }
  | { type: 'perspective'; x: number; y: number }

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Parses `none | <warp-function>+`. */
export function parseWarp(
  value: string,
  fontSize: number,
  style: Record<string, string | number>
): WarpFunction[] {
  value = value.trim()
  if (!value || value === 'none') return []
  const invalid = () => new Error(`Invalid \`${WARP}\` value: "${value}".`)
  const angle = (part: string | undefined) => {
    if (part === undefined) throw invalid()
    const degrees = part === '0' ? 0 : calcDegree(part)
    if (degrees === undefined) throw invalid()
    return degrees
  }
  const length = (part: string | undefined) => {
    const n =
      part === undefined ? undefined : lengthToNumber(part, fontSize, 0, style)
    if (n === undefined || Number.isNaN(n)) throw invalid()
    return n
  }
  return splitEffects(value, /\s/)
    .filter(Boolean)
    .map((fn) => {
      const match = fn.match(/^([a-z]+)\((.*)\)$/i)
      if (!match) throw invalid()
      const args = splitEffects(match[2].trim(), /\s/).filter(Boolean)
      switch (match[1].toLowerCase()) {
        case 'arc':
        case 'arch':
        case 'twist':
          return {
            type: match[1].toLowerCase() as 'arc',
            angle: angle(args[0]),
          }
        case 'bulge': {
          const amount = Number(args[0])
          if (!Number.isFinite(amount)) throw invalid()
          return { type: 'bulge', amount }
        }
        case 'wave':
          return {
            type: 'wave',
            amplitude: length(args[0]),
            wavelength: Math.max(1, length(args[1])),
            phase: args[2] === undefined ? 0 : angle(args[2]),
          }
        case 'perspective':
          return {
            type: 'perspective',
            x: angle(args[0]),
            y: args[1] === undefined ? 0 : angle(args[1]),
          }
      }
      throw new Error(`Unsupported \`${match[1]}()\` in \`${WARP}\`.`)
    })
}

const RAD = Math.PI / 180

/** A warp function as a mapping of points of the box. */
function mapping(fn: WarpFunction, box: Box): (p: Point) => Point {
  const { left: x0, top: y0, width: w, height: h } = box
  const cx = x0 + w / 2
  const cy = y0 + h / 2
  const arc = (theta: number) => {
    // The box's horizontal middle line becomes an arc of the angle, of its
    // length; lines above and below become concentric arcs.
    if (Math.abs(theta) < 1e-6 || !w) return (p: Point) => p
    const radius = w / theta
    return ([x, y]: Point): Point => {
      const phi = (x - cx) / radius
      const r = radius + (cy - y)
      return [cx + r * Math.sin(phi), cy + radius - r * Math.cos(phi)]
    }
  }
  switch (fn.type) {
    case 'arc':
      return arc(fn.angle * RAD)
    case 'arch': {
      // The arc, eased out towards the bottom edge, which stays straight.
      const bend = arc(fn.angle * RAD)
      return (p) => {
        const t = h ? Math.min(1, Math.max(0, (y0 + h - p[1]) / h)) : 0
        const q = bend(p)
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
      }
    }
    case 'bulge':
      return ([x, y]) => {
        const s = w ? (x - cx) / (w / 2) : 0
        return [x, cy + (y - cy) * (1 + fn.amount * Math.max(0, 1 - s * s))]
      }
    case 'wave':
      return ([x, y]) => [
        x,
        y +
          fn.amplitude *
            Math.sin((2 * Math.PI * (x - x0)) / fn.wavelength + fn.phase * RAD),
      ]
    case 'twist': {
      const reach = Math.hypot(w, h) / 2 || 1
      return ([x, y]) => {
        const a = fn.angle * RAD * (Math.hypot(x - cx, y - cy) / reach)
        const [c, s] = [Math.cos(a), Math.sin(a)]
        return [
          cx + (x - cx) * c - (y - cy) * s,
          cy + (x - cx) * s + (y - cy) * c,
        ]
      }
    }
    case 'perspective': {
      // The box as a plane tilted around its middle lines, seen from a
      // distance of twice its larger side.
      const distance = 2 * Math.max(w, h) || 1
      const [cx1, sx1] = [Math.cos(fn.x * RAD), Math.sin(fn.x * RAD)]
      const [cy1, sy1] = [Math.cos(fn.y * RAD), Math.sin(fn.y * RAD)]
      return ([x, y]) => {
        const X = x - cx
        const Y = y - cy
        const Y1 = Y * cx1
        const Z1 = Y * sx1
        const X2 = X * cy1 + Z1 * sy1
        const Z2 = -X * sy1 + Z1 * cy1
        const scale = distance / Math.max(1, distance + Z2)
        return [cx + X2 * scale, cy + Y1 * scale]
      }
    }
  }
}

function invert([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c || 1
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ]
}

function parseMatrix(transform: string | undefined): Matrix {
  if (!transform) return [1, 0, 0, 1, 0, 0]
  const css = svgTransformToCSS(transform)
  const numbers = css?.match(/-?[\d.]+(?:e[-+]?\d+)?/g)?.map(Number)
  return numbers && numbers.length === 6
    ? (numbers as Matrix)
    : [1, 0, 0, 1, 0, 0]
}

// A minimal parser for the SVG Satori generates: elements with double-quoted
// attributes, and text.
type XMLNode =
  | { tag: string; attributes: Record<string, string>; children: XMLNode[] }
  | string

const unescape = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

function parseFragment(svg: string): XMLNode[] {
  const root: XMLNode[] = []
  const stack: { children: XMLNode[]; tag: string }[] = [
    { children: root, tag: '' },
  ]
  const pattern =
    /<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(svg))) {
    const [, closing, tag, attributeText, selfClosing, text] = match
    const parent = stack[stack.length - 1]
    if (text !== undefined) {
      parent.children.push(text)
    } else if (closing) {
      if (stack.length > 1) stack.pop()
    } else {
      const attributes: Record<string, string> = {}
      for (const [, name, val] of attributeText.matchAll(
        /([^\s=]+)(?:="([^"]*)")?/g
      )) {
        attributes[name] = unescape(val ?? '')
      }
      const node = { tag, attributes, children: [] as XMLNode[] }
      parent.children.push(node)
      if (!selfClosing) stack.push({ children: node.children, tag })
    }
  }
  return root
}

function serialize(nodes: XMLNode[]): string {
  return nodes
    .map((node) =>
      typeof node === 'string'
        ? node
        : buildXMLString(
            node.tag,
            node.attributes,
            node.children.length ? serialize(node.children) : undefined
          )
    )
    .join('')
}

const num = (value: string | undefined, fallback = 0) => {
  const n = parseFloat(value ?? '')
  return Number.isFinite(n) ? n : fallback
}

/** A shape element's outline as path data, or undefined for other elements. */
function shapePath(tag: string, a: Record<string, string>): string | undefined {
  switch (tag) {
    case 'path':
      return a.d
    case 'rect': {
      const [x, y, w, h] = [num(a.x), num(a.y), num(a.width), num(a.height)]
      if (w <= 0 || h <= 0) return ''
      let rx =
        a.rx !== undefined ? num(a.rx) : a.ry !== undefined ? num(a.ry) : 0
      let ry = a.ry !== undefined ? num(a.ry) : rx
      rx = Math.min(rx, w / 2)
      ry = Math.min(ry, h / 2)
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${
        y + ry
      }V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${
        x + rx
      }A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${
        x + rx
      } ${y}Z`
    }
    case 'circle':
    case 'ellipse': {
      const [cx, cy] = [num(a.cx), num(a.cy)]
      const rx = tag === 'circle' ? num(a.r) : num(a.rx)
      const ry = tag === 'circle' ? num(a.r) : num(a.ry)
      if (rx <= 0 || ry <= 0) return ''
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${
        cx + rx
      } ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`
    }
    case 'line':
      return `M${num(a.x1)} ${num(a.y1)}L${num(a.x2)} ${num(a.y2)}`
    case 'polyline':
    case 'polygon': {
      const values = (a.points || '')
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      let d = ''
      for (let i = 0; i + 1 < values.length; i += 2)
        d += `${i ? 'L' : 'M'}${values[i]} ${values[i + 1]}`
      return tag === 'polygon' ? d + 'Z' : d
    }
  }
}

const GEOMETRY = [
  'x',
  'y',
  'width',
  'height',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'd',
]
// Contents in their own coordinates, or not geometry: kept as they are.
const OPAQUE = new Set([
  'linearGradient',
  'radialGradient',
  'pattern',
  'filter',
  'style',
  'text',
  'image',
  'foreignObject',
])

/**
 * The element's SVG with its geometry warped. `elementMatrix` is the element's
 * own transform (from its border box to the image), so the warp happens in
 * the element's coordinates.
 */
export function warpSVG(
  svg: string,
  functions: WarpFunction[],
  box: Box,
  elementMatrix: Matrix
): string {
  if (!functions.length) return svg
  const maps = functions.map((fn) => mapping(fn, box))
  const inverse = invert(elementMatrix)
  const warp = (p: Point): Point => {
    let q = applyMatrix(inverse, p)
    for (const map of maps) q = map(q)
    return applyMatrix(elementMatrix, q)
  }
  // Pieces short enough to bend smoothly, relative to the box.
  const step = Math.min(8, Math.max(1.5, Math.min(box.width, box.height) / 48))
  // A budget of pieces for the whole element, so huge shapes get longer
  // pieces rather than taking unbounded time and memory.
  let budget = 500000

  const visit = (nodes: XMLNode[], matrix: Matrix) => {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      if (typeof node === 'string') continue
      const own = multiply(matrix, parseMatrix(node.attributes.transform))
      if (OPAQUE.has(node.tag) || node.tag === 'use' || node.tag === 'svg') {
        // Not warped (inline SVG has coordinates of its own). It keeps the
        // transforms of the groups around it, which are baked into the warped
        // shapes instead, by a group around it.
        const isIdentity = matrix.every(
          (v, k) => Math.abs(v - [1, 0, 0, 1, 0, 0][k]) < 1e-9
        )
        if (
          !isIdentity &&
          ![
            'linearGradient',
            'radialGradient',
            'pattern',
            'filter',
            'style',
          ].includes(node.tag)
        ) {
          nodes[i] = {
            tag: 'g',
            attributes: {
              transform: `matrix(${matrix
                .map((v) => +v.toFixed(6))
                .join(',')})`,
            },
            children: [node],
          }
        }
        continue
      }
      const d = shapePath(node.tag, node.attributes)
      if (d !== undefined) {
        // The transform is baked into the points, so strokes scale with it.
        const scale =
          Math.sqrt(Math.abs(own[0] * own[3] - own[1] * own[2])) || 1
        const segments = subdivide(
          mapPoints(parsePath(d), (p) => applyMatrix(own, p)),
          step * scale,
          Math.min(100000, Math.max(256, budget))
        )
        budget -= segments.length
        const attributes = { ...node.attributes }
        for (const key of GEOMETRY) delete attributes[key]
        delete attributes.transform
        if (attributes['stroke-width'] && scale !== 1) {
          attributes['stroke-width'] = String(
            num(attributes['stroke-width'], 1) * scale
          )
        }
        nodes[i] = {
          tag: 'path',
          attributes: {
            ...attributes,
            d: serializePath(mapPoints(segments, warp)),
          },
          children: [],
        }
        continue
      }
      if (node.tag === 'clipPath' || node.tag === 'mask') {
        // Their content is in the coordinates of the element that uses them,
        // whose transform is baked into its warped shapes: so it's baked into
        // theirs too.
        const user = referrers.get(node.attributes.id) ?? matrix
        const base = multiply(user, parseMatrix(node.attributes.transform))
        // A mask's region covers where its warped content can go.
        if (node.tag === 'mask' && node.attributes.width) {
          const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) =>
            num(node.attributes[k])
          )
          const edge: Point[] = []
          for (let t = 0; t <= 16; t++) {
            edge.push(
              [x + (w * t) / 16, y],
              [x + (w * t) / 16, y + h],
              [x, y + (h * t) / 16],
              [x + w, y + (h * t) / 16]
            )
          }
          const warped = edge.map((p) => warp(applyMatrix(base, p)))
          const xs = warped.map((p) => p[0])
          const ys = warped.map((p) => p[1])
          node.attributes.x = String(Math.min(...xs) - 1)
          node.attributes.y = String(Math.min(...ys) - 1)
          node.attributes.width = String(Math.max(...xs) - Math.min(...xs) + 2)
          node.attributes.height = String(Math.max(...ys) - Math.min(...ys) + 2)
        }
        delete node.attributes.transform
        visit(node.children, base)
        continue
      }
      // Containers (groups, defs and the rest): their transform is baked into
      // their children.
      delete node.attributes.transform
      visit(node.children, own)
    }
  }
  const nodes = parseFragment(svg)

  // The transform of each element that uses a clip path or mask, by its id.
  const referrers = new Map<string, Matrix>()
  const collect = (list: XMLNode[], matrix: Matrix) => {
    for (const node of list) {
      if (typeof node === 'string') continue
      const own = multiply(matrix, parseMatrix(node.attributes.transform))
      for (const key of ['clip-path', 'mask']) {
        const id = node.attributes[key]?.match(/^url\(#(.+)\)$/)?.[1]
        if (id && !referrers.has(id)) referrers.set(id, own)
      }
      if (!OPAQUE.has(node.tag)) collect(node.children, own)
    }
  }
  collect(nodes, [1, 0, 0, 1, 0, 0])

  visit(nodes, [1, 0, 0, 1, 0, 0])
  return serialize(nodes)
}
