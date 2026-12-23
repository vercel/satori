/**
 * Turns a Satori SVG page into PDF content operators (y up, CSS px then * 72/96).
 * Walks a DOM. Does not scrape markup with regular expressions.
 */

import { parseHTML } from 'linkedom'
import { parseColor } from '../parser/color.js'
import { svgTransformToCSS } from '../parser/svg-transform.js'
import {
  parsePath,
  flatten,
  multiply,
  applyMatrix,
  type Matrix,
  type Point,
} from '../geometry/path.js'
import valueParser from 'postcss-value-parser'
import { decodePngRgb } from './png.js'
import { pdfInterpolate } from '../parser/image-rendering.js'

const PT = 72 / 96

/** UTF-16BE hex for Identity-H Tj. JS strings are UTF-16, so this keeps surrogates. */
function overlayHex(s: string) {
  let h = ''
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h += (c >> 8).toString(16).padStart(2, '0')
    h += (c & 255).toString(16).padStart(2, '0')
  }
  return h
}

export type PdfXObject = {
  name: string
  width: number
  height: number
  bytes: Uint8Array
  filter: 'DCTDecode' | undefined
  colorSpace: 'DeviceRGB' | 'DeviceGray'
  smask?: Uint8Array
  /** ISO 32000 `/Interpolate` — smooth scaled shadow and gradient rasters. */
  interpolate?: boolean
}

export type SvgContent = {
  content: string
  xobjects: PdfXObject[]
  fillAlphas: number[]
  blendModes: string[]
}

const PDF_BLEND: Record<string, string> = {
  multiply: 'Multiply',
  screen: 'Screen',
  overlay: 'Overlay',
  darken: 'Darken',
  lighten: 'Lighten',
  'color-dodge': 'ColorDodge',
  'color-burn': 'ColorBurn',
  'hard-light': 'HardLight',
  'soft-light': 'SoftLight',
  difference: 'Difference',
  exclusion: 'Exclusion',
  hue: 'Hue',
  saturation: 'Saturation',
  color: 'Color',
  luminosity: 'Luminosity',
}

function parseViewBox(
  value: string | null
): [number, number, number, number] | undefined {
  if (!value) return
  const nums: number[] = []
  let token = ''
  const push = () => {
    if (!token) return
    const v = Number(token)
    if (Number.isFinite(v)) nums.push(v)
    token = ''
  }
  for (const ch of value.trim()) {
    if (ch === ',' || ch === ' ' || ch === '\t') push()
    else token += ch
  }
  push()
  if (nums.length >= 4) return [nums[0], nums[1], nums[2], nums[3]]
}

/** Map a viewBox into an image viewport. Default SVG is `xMidYMid meet`. */
function viewBoxFit(
  vb: [number, number, number, number],
  box: { x: number; y: number; w: number; h: number },
  preserveAspectRatio: string | null
): { sx: number; sy: number; tx: number; ty: number } {
  const bw = vb[2] || 1
  const bh = vb[3] || 1
  const parts = (preserveAspectRatio || 'xMidYMid meet').trim().split(/\s+/)
  const align = parts[0] === 'defer' ? parts[1] : parts[0]
  const meetOrSlice = parts[0] === 'defer' ? parts[2] : parts[1]
  if (!align || align === 'none') {
    const sx = box.w / bw
    const sy = box.h / bh
    return {
      sx,
      sy,
      tx: box.x - vb[0] * sx,
      ty: box.y - vb[1] * sy,
    }
  }
  const sx0 = box.w / bw
  const sy0 = box.h / bh
  const s = meetOrSlice === 'slice' ? Math.max(sx0, sy0) : Math.min(sx0, sy0)
  const extraX = box.w - bw * s
  const extraY = box.h - bh * s
  const ax = align.includes('xMin') ? 0 : align.includes('xMax') ? 1 : 0.5
  const ay = align.includes('YMin') ? 0 : align.includes('YMax') ? 1 : 0.5
  return {
    sx: s,
    sy: s,
    tx: box.x + extraX * ax - vb[0] * s,
    ty: box.y + extraY * ay - vb[1] * s,
  }
}

function getAttr(el: Element, name: string) {
  return el.getAttribute(name) || el.getAttribute(name.toLowerCase()) || null
}

function n(el: Element, name: string, fallback = 0) {
  const v = getAttr(el, name)
  if (v == null || v === '') return fallback
  const x = Number(v)
  return Number.isFinite(x) ? x : fallback
}

function styleMap(el: Element) {
  const map = new Map<string, string>()
  const raw = el.getAttribute('style')
  if (!raw) return map
  for (const part of raw.split(';')) {
    const colon = part.indexOf(':')
    if (colon < 0) continue
    map.set(part.slice(0, colon).trim(), part.slice(colon + 1).trim())
  }
  return map
}

function attrOrStyle(el: Element, name: string) {
  return (
    getAttr(el, name) ||
    styleMap(el).get(name) ||
    (el as { style?: CSSStyleDeclaration }).style?.getPropertyValue?.(name) ||
    undefined
  )
}

function pdfRgb(
  fill: string | undefined,
  opacity = 1,
  back?: [number, number, number]
): string | undefined {
  if (!fill || fill === 'none' || fill === 'transparent') return
  if (fill.startsWith('url(')) return
  const rgba = parseColor(fill)
  if (!rgba) return
  const [r, g, b, a] = rgba
  const alpha = a * opacity
  if (alpha <= 0) return
  const br = back?.[0] ?? 255
  const bg = back?.[1] ?? 255
  const bb = back?.[2] ?? 255
  const R = r * alpha + br * (1 - alpha)
  const G = g * alpha + bg * (1 - alpha)
  const B = b * alpha + bb * (1 - alpha)
  return `${R / 255} ${G / 255} ${B / 255} rg`
}

function pdfStrokeRgb(
  stroke: string | undefined,
  opacity = 1,
  back?: [number, number, number]
): string | undefined {
  const fill = pdfRgb(stroke, opacity, back)
  return fill ? fill.slice(0, -2) + 'RG' : undefined
}

function parseSvgTransform(value: string | null): Matrix {
  let m: Matrix = [1, 0, 0, 1, 0, 0]
  if (!value || value === 'none') return m
  const css = svgTransformToCSS(value)
  if (css && css.startsWith('matrix(')) {
    const nums = css.slice(7, -1).split(',').map(Number)
    if (nums.length >= 6 && nums.every(Number.isFinite)) {
      return [nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]]
    }
  }
  const nodes = valueParser(value).nodes
  for (const node of nodes) {
    if (node.type !== 'function') continue
    const args: number[] = []
    for (const arg of (node as valueParser.FunctionNode).nodes) {
      if (arg.type === 'word') {
        const x = Number(arg.value)
        if (Number.isFinite(x)) args.push(x)
      }
    }
    const name = node.value.toLowerCase()
    let extra: Matrix = [1, 0, 0, 1, 0, 0]
    if (name === 'matrix' && args.length >= 6) {
      extra = [args[0], args[1], args[2], args[3], args[4], args[5]]
    } else if (name === 'translate') {
      extra = [1, 0, 0, 1, args[0] || 0, args[1] || 0]
    } else if (name === 'translatex') {
      extra = [1, 0, 0, 1, args[0] || 0, 0]
    } else if (name === 'translatey') {
      extra = [1, 0, 0, 1, 0, args[0] || 0]
    } else if (name === 'scale') {
      const sx = args[0] ?? 1
      extra = [sx, 0, 0, args[1] ?? sx, 0, 0]
    } else if (name === 'rotate' && args.length) {
      const rad = (args[0] * Math.PI) / 180
      const c = Math.cos(rad)
      const s = Math.sin(rad)
      const cx = args[1] || 0
      const cy = args[2] || 0
      extra = multiply(
        [1, 0, 0, 1, cx, cy],
        multiply([c, s, -s, c, 0, 0], [1, 0, 0, 1, -cx, -cy])
      )
    } else if (name === 'skewx' && args.length) {
      extra = [1, 0, Math.tan((args[0] * Math.PI) / 180), 1, 0, 0]
    } else if (name === 'skewy' && args.length) {
      extra = [1, Math.tan((args[0] * Math.PI) / 180), 0, 1, 0, 0]
    }
    m = multiply(m, extra)
  }
  return m
}

function invert(m: Matrix): Matrix {
  const [a, b, c, d, e, f] = m
  const det = a * d - b * c
  if (!det) return [1, 0, 0, 1, 0, 0]
  const id = 1 / det
  return [
    d * id,
    -b * id,
    -c * id,
    a * id,
    (c * f - d * e) * id,
    (b * e - a * f) * id,
  ]
}

function mixStops(
  stops: { t: number; c: [number, number, number, number] }[],
  t: number
): [number, number, number, number] {
  if (!stops.length) return [0, 0, 0, 0]
  if (t <= stops[0].t) return stops[0].c
  const last = stops[stops.length - 1]
  if (t >= last.t) return last.c
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]
    const b = stops[i]
    if (t <= b.t) {
      const u = (t - a.t) / (b.t - a.t || 1)
      return [
        a.c[0] + (b.c[0] - a.c[0]) * u,
        a.c[1] + (b.c[1] - a.c[1]) * u,
        a.c[2] + (b.c[2] - a.c[2]) * u,
        a.c[3] + (b.c[3] - a.c[3]) * u,
      ]
    }
  }
  return last.c
}

function jpegSize(bytes: Uint8Array): [number, number] | undefined {
  let i = 0
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i++
      continue
    }
    const marker = bytes[i + 1]
    if (marker === 0xc0 || marker === 0xc2) {
      return [
        bytes[i + 7] * 256 + bytes[i + 8],
        bytes[i + 5] * 256 + bytes[i + 6],
      ]
    }
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      i += 2
      continue
    }
    const len = bytes[i + 2] * 256 + bytes[i + 3]
    i += 2 + len
  }
}

function dataUrlBytes(
  href: string
): { mime: string; bytes: Uint8Array } | null {
  if (!href.startsWith('data:')) return null
  const comma = href.indexOf(',')
  if (comma < 0) return null
  const header = href.slice(5, comma)
  const payload = href.slice(comma + 1)
  const semi = header.indexOf(';')
  const mime = (semi < 0 ? header : header.slice(0, semi)).toLowerCase()
  const b64 = header.includes('base64')
  if (b64) {
    const bin =
      typeof Buffer !== 'undefined'
        ? Uint8Array.from(Buffer.from(payload, 'base64'))
        : Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
    return { mime, bytes: bin }
  }
  return {
    mime,
    bytes: new TextEncoder().encode(decodeURIComponent(payload)),
  }
}

function parseRoot(svg: string): Element | null {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    return doc.documentElement
  }
  const { document } = parseHTML(svg)
  return (
    document.querySelector('svg') ||
    (document.body?.firstElementChild as Element | null)
  )
}

function localName(el: Element) {
  return (el.localName || el.tagName || '').toLowerCase()
}

function parseDashList(raw: string | undefined): number[] {
  if (!raw || raw === 'none') return []
  const dash: number[] = []
  let tok = ''
  const push = () => {
    if (!tok) return
    const v = Number(tok)
    if (Number.isFinite(v)) dash.push(v)
    tok = ''
  }
  for (const ch of raw) {
    if (ch === ',' || ch === ' ' || ch === '\t') push()
    else tok += ch
  }
  push()
  return dash
}

/** Open polylines for stroking. `flatten` drops 2-point lines (closed fills). */
function strokePolylines(d: string): Point[][] {
  const segs = parsePath(d)
  const closed = flatten(segs, 0.35)
  if (closed.length) return closed
  const lines: Point[][] = []
  let line: Point[] = []
  const flush = () => {
    if (line.length >= 2) lines.push(line)
    line = []
  }
  for (const s of segs) {
    if (s.type === 'M') {
      flush()
      line = [s.to]
    } else if (s.type === 'Z') {
      if (line[0]) line.push(line[0])
      flush()
    } else if (s.type === 'L') line.push(s.to)
  }
  flush()
  return lines
}

/** Dash-on spans as open polylines. PDF `d` on cubics is unreliable. */
function dashOnPath(
  d: string,
  dash: number[],
  offset: number
): string | undefined {
  if (!dash.length || !dash.some((v) => v > 0)) return
  const lines = strokePolylines(d)
  if (!lines.length) return
  const segs = parsePath(d)
  const closed = segs.some((s) => s.type === 'Z')
  let out = ''
  for (const pts of lines) {
    const line = closed ? [...pts, pts[0]] : pts
    const edges: { a: Point; b: Point; len: number }[] = []
    let total = 0
    for (let i = 1; i < line.length; i++) {
      const len = Math.hypot(
        line[i][0] - line[i - 1][0],
        line[i][1] - line[i - 1][1]
      )
      edges.push({ a: line[i - 1], b: line[i], len })
      total += len
    }
    if (!(total > 0)) continue
    const even = dash.length % 2 === 1 ? dash.concat(dash) : dash
    const period = even.reduce((a, b) => a + b, 0)
    if (!(period > 0)) continue
    let o = ((offset % period) + period) % period
    let di = 0
    while (o >= even[di] - 1e-9) {
      o -= even[di]
      di++
      if (di >= even.length) di = 0
    }
    const spans: [number, number][] = []
    let t = 0
    let rest = even[di] - o
    while (t < total - 1e-6) {
      const end = Math.min(total, t + rest)
      if (di % 2 === 0 && end > t + 1e-6) spans.push([t, end])
      t = end
      di = (di + 1) % even.length
      rest = even[di]
    }
    const at = (dist: number): Point => {
      let u = dist
      for (const e of edges) {
        if (u <= e.len) {
          const s = u / (e.len || 1)
          return [
            e.a[0] + (e.b[0] - e.a[0]) * s,
            e.a[1] + (e.b[1] - e.a[1]) * s,
          ]
        }
        u -= e.len
      }
      return edges[edges.length - 1].b
    }
    for (const [a0, a1] of spans) {
      const p0 = at(a0)
      out += `M ${p0[0]} ${p0[1]}`
      let acc = 0
      for (const e of edges) {
        const e0 = acc
        const e1 = acc + e.len
        acc = e1
        if (e1 < a0 - 1e-6 || e0 > a1 + 1e-6) continue
        const t1 = Math.min(1, (a1 - e0) / (e.len || 1))
        const p = [
          e.a[0] + (e.b[0] - e.a[0]) * t1,
          e.a[1] + (e.b[1] - e.a[1]) * t1,
        ]
        out += ` L ${p[0]} ${p[1]}`
      }
    }
  }
  return out || undefined
}

export function svgToContent(
  svg: string,
  width: number,
  height: number
): SvgContent {
  const ops: string[] = []
  const xobjects: PdfXObject[] = []
  const alphaKeys = new Set<number>()
  const blendKeys = new Set<string>()
  const gsCa = (a: number) => {
    if (!(a < 0.999)) return false
    const k = Math.max(1, Math.min(99, Math.round(a * 100)))
    alphaKeys.add(k)
    ops.push('q', `/A${k} gs`)
    return true
  }
  type Inherited = {
    fill?: string
    stroke?: string
    opacity: number
    fillOpacity: number
    strokeOpacity: number
    strokeWidth: string
    mask?: string
    imageRendering?: string
    /** Nested svg viewBox; paint uses a half-open fragmentainer in Y. */
    frag?: { x0: number; y0: number; x1: number; y1: number }
  }

  const pt = (v: number) => {
    const x = v * PT
    if (!Number.isFinite(x) || Math.abs(x) < 1e-6) return 0
    return Math.round(x * 1e5) / 1e5
  }
  const Y = (y: number) => pt(height - y)
  const X = (x: number) => pt(x)
  const I: Matrix = [1, 0, 0, 1, 0, 0]

  const apply = (p: Point, m: Matrix): Point => applyMatrix(m, p)

  const overlapsFrag = (
    box: { x: number; y: number; w: number; h: number },
    frag?: Inherited['frag']
  ) => {
    if (!frag) return true
    return (
      box.x + box.w > frag.x0 &&
      box.x < frag.x1 &&
      box.y + box.h > frag.y0 + 0.5 &&
      box.y < frag.y1
    )
  }

  const imageCm = (
    box: { x: number; y: number; w: number; h: number },
    m: Matrix
  ) => {
    const p00 = apply([box.x, box.y + box.h], m)
    const p10 = apply([box.x + box.w, box.y + box.h], m)
    const p01 = apply([box.x, box.y], m)
    const x0 = X(p00[0])
    const y0 = Y(p00[1])
    return `${X(p10[0]) - x0} ${Y(p10[1]) - y0} ${X(p01[0]) - x0} ${
      Y(p01[1]) - y0
    } ${x0} ${y0} cm`
  }

  const parsedPaths = new Map<string, ReturnType<typeof parsePath>>()
  const pathOps = (d: string, m: Matrix) => {
    const segs = parsedPaths.get(d) || parsePath(d)
    if (!parsedPaths.has(d)) parsedPaths.set(d, segs)
    const bits: string[] = []
    let cur: Point = [0, 0]
    let start: Point = [0, 0]
    for (const s of segs) {
      if (s.type === 'M') {
        cur = start = apply(s.to, m)
        bits.push(`${X(cur[0])} ${Y(cur[1])} m`)
      } else if (s.type === 'L') {
        cur = apply(s.to, m)
        bits.push(`${X(cur[0])} ${Y(cur[1])} l`)
      } else if (s.type === 'C') {
        const c1 = apply(s.c1, m)
        const c2 = apply(s.c2, m)
        cur = apply(s.to, m)
        bits.push(
          `${X(c1[0])} ${Y(c1[1])} ${X(c2[0])} ${Y(c2[1])} ${X(cur[0])} ${Y(
            cur[1]
          )} c`
        )
      } else if (s.type === 'Q') {
        const c = apply(s.c, m)
        const to = apply(s.to, m)
        const c1: Point = [
          cur[0] + (2 / 3) * (c[0] - cur[0]),
          cur[1] + (2 / 3) * (c[1] - cur[1]),
        ]
        const c2: Point = [
          to[0] + (2 / 3) * (c[0] - to[0]),
          to[1] + (2 / 3) * (c[1] - to[1]),
        ]
        cur = to
        bits.push(
          `${X(c1[0])} ${Y(c1[1])} ${X(c2[0])} ${Y(c2[1])} ${X(cur[0])} ${Y(
            cur[1]
          )} c`
        )
      } else {
        bits.push('h')
        cur = start
      }
    }
    return bits.join(' ')
  }

  // SVG circle stroke starts at 3 o'clock and goes clockwise.
  const ellipsePath = (cx: number, cy: number, rx: number, ry: number) => {
    const k = 0.55228474983
    return [
      `M ${cx + rx} ${cy}`,
      `C ${cx + rx} ${cy + k * ry} ${cx + k * rx} ${cy + ry} ${cx} ${cy + ry}`,
      `C ${cx - k * rx} ${cy + ry} ${cx - rx} ${cy + k * ry} ${cx - rx} ${cy}`,
      `C ${cx - rx} ${cy - k * ry} ${cx - k * rx} ${cy - ry} ${cx} ${cy - ry}`,
      `C ${cx + k * rx} ${cy - ry} ${cx + rx} ${cy - k * ry} ${cx + rx} ${cy}`,
      'Z',
    ].join(' ')
  }

  const clipChildOps = (c: Element, parent: Matrix) => {
    const m = multiply(parent, parseSvgTransform(getAttr(c, 'transform')))
    const name = localName(c)
    if (name === 'path') {
      const d = getAttr(c, 'd')
      return d ? pathOps(d, m) : ''
    }
    if (name === 'rect') {
      const x = n(c, 'x')
      const y = n(c, 'y')
      const w = n(c, 'width')
      const h = n(c, 'height')
      if (w <= 0 || h <= 0) return ''
      const p0 = apply([x, y], m)
      const p1 = apply([x + w, y + h], m)
      return `${X(Math.min(p0[0], p1[0]))} ${Y(Math.max(p0[1], p1[1]))} ${X(
        Math.abs(p1[0] - p0[0])
      )} ${pt(Math.abs(p1[1] - p0[1]))} re`
    }
    if (name === 'circle' || name === 'ellipse') {
      const cx = n(c, 'cx')
      const cy = n(c, 'cy')
      const rx = name === 'circle' ? n(c, 'r') : n(c, 'rx')
      const ry = name === 'circle' ? n(c, 'r') : n(c, 'ry')
      if (!(rx > 0) || !(ry > 0)) return ''
      return pathOps(ellipsePath(cx, cy, rx, ry), m)
    }
    if (name === 'polygon' || name === 'polyline') {
      const pts: number[] = []
      let token = ''
      const pushTok = () => {
        if (!token) return
        const v = Number(token)
        if (Number.isFinite(v)) pts.push(v)
        token = ''
      }
      for (const ch of getAttr(c, 'points') || '') {
        if (ch === ',' || ch === ' ' || ch === '\t' || ch === '\n') pushTok()
        else token += ch
      }
      pushTok()
      const bits: string[] = []
      for (let i = 0; i + 1 < pts.length; i += 2) {
        const p = apply([pts[i], pts[i + 1]], m)
        bits.push(`${X(p[0])} ${Y(p[1])} ${i === 0 ? 'm' : 'l'}`)
      }
      if (name === 'polygon') bits.push('h')
      return bits.join(' ')
    }
    return ''
  }

  const paintFillStroke = (
    el: Element,
    path: string,
    inh?: Inherited,
    box?: { x: number; y: number; w: number; h: number },
    space?: Matrix
  ) => {
    if (!path) return
    const opacity =
      (inh?.opacity ?? 1) * Number(attrOrStyle(el, 'opacity') || 1)
    const fillOp =
      Number(attrOrStyle(el, 'fill-opacity') || inh?.fillOpacity || 1) * opacity
    const strokeOp =
      Number(attrOrStyle(el, 'stroke-opacity') || inh?.strokeOpacity || 1) *
      opacity
    const rawFill = attrOrStyle(el, 'fill') ?? inh?.fill ?? '#000'
    if (box && !overlapsFrag(box, inh?.frag)) {
      return
    } else if (
      box &&
      paintPatternFill(
        rawFill,
        box,
        path,
        space || I,
        attrOrStyle(el, 'image-rendering') || inh?.imageRendering
      )
    ) {
      // painted
    } else if (
      box &&
      paintGradientFill(
        rawFill,
        box,
        path,
        space,
        attrOrStyle(el, 'image-rendering') || inh?.imageRendering,
        inh?.frag
      )
    ) {
      // painted
    } else {
      const painted = resolvePaint(rawFill)
      const col = parseColor(painted || '')
      const alpha = col ? col[3] * fillOp : 0
      const usedCa = col && alpha > 0 && gsCa(alpha)
      const fill = usedCa
        ? `${col[0] / 255} ${col[1] / 255} ${col[2] / 255} rg`
        : pdfRgb(
            painted,
            fillOp,
            (() => {
              const back = parseColor(fadeFill)
              return back ? [back[0], back[1], back[2]] : undefined
            })()
          )
      const rule = (attrOrStyle(el, 'fill-rule') || '').toLowerCase()
      if (fill) {
        rememberFill(painted, fillOp)
        ops.push(fill, path, rule === 'evenodd' ? 'f*' : 'f')
      }
      if (usedCa) ops.push('Q')
    }
    const stroke = pdfStrokeRgb(
      attrOrStyle(el, 'stroke') ?? inh?.stroke,
      strokeOp,
      lastFill
    )
    const sw = Number(
      attrOrStyle(el, 'stroke-width') ||
        getAttr(el, 'strokeWidth') ||
        inh?.strokeWidth ||
        1
    )
    if (stroke) {
      const cap = (
        attrOrStyle(el, 'stroke-linecap') ||
        getAttr(el, 'strokeLinecap') ||
        'butt'
      ).toLowerCase()
      const join = (
        attrOrStyle(el, 'stroke-linejoin') ||
        getAttr(el, 'strokeLinejoin') ||
        'miter'
      ).toLowerCase()
      ops.push(stroke, `${pt(sw)} w`)
      ops.push(cap === 'round' ? '1 J' : cap === 'square' ? '2 J' : '0 J')
      ops.push(join === 'round' ? '1 j' : join === 'bevel' ? '2 j' : '0 j')
      ops.push(path, 'S')
      ops.push('0 J', '0 j')
    }
  }

  const clipIds = new Map<string, Element>()
  const paintIds = new Map<string, Element>()
  const useStack = new Set<string>()
  const fadedMaskIds = new Set<string>()
  const usedMaskIds = new Set<string>()
  const lastMaskM = new Map<string, Matrix>()
  const pendingFades: FadeBox[] = []
  let fadeFill = '#ffffff'
  let lastFill: [number, number, number] | undefined
  const rememberFill = (painted: string | undefined, op: number) => {
    const c = parseColor(painted || '')
    if (c && op * c[3] > 0.99) lastFill = [c[0], c[1], c[2]]
  }

  const walkDefs = (el: Element) => {
    const id = getAttr(el, 'id')
    const name = localName(el)
    if (name === 'clippath' && id) clipIds.set(id, el)
    if (id) paintIds.set(id, el)
    for (const child of Array.from(el.children)) walkDefs(child as Element)
  }

  function gradientColor(el: Element): string | undefined {
    const stops = Array.from(el.children).filter(
      (c) => localName(c as Element) === 'stop'
    ) as Element[]
    if (!stops.length) return
    const last = stops[stops.length - 1]
    return (
      getAttr(last, 'stop-color') ||
      styleMap(last).get('stop-color') ||
      undefined
    )
  }

  function resolvePaint(fill: string | undefined): string | undefined {
    if (!fill) return
    if (!fill.startsWith('url(')) return fill
    const id = clipUrlId(fill)
    if (!id) return
    const el = paintIds.get(id)
    if (!el) return
    const name = localName(el)
    if (name === 'lineargradient' || name === 'radialgradient') {
      return gradientColor(el)
    }
    if (name === 'pattern') {
      for (const child of Array.from(el.children)) {
        const c = child as Element
        const nested = attrOrStyle(c, 'fill')
        const resolved = resolvePaint(nested)
        if (resolved && resolved !== nested) return resolved
        if (nested && !nested.startsWith('url(')) return nested
      }
    }
  }

  function clipUrlId(value: string | undefined) {
    if (!value || !value.startsWith('url(')) return
    let inner = value.slice(4).trim()
    if (inner.endsWith(')')) inner = inner.slice(0, -1).trim()
    if (
      (inner.startsWith('"') && inner.endsWith('"')) ||
      (inner.startsWith("'") && inner.endsWith("'"))
    ) {
      inner = inner.slice(1, -1)
    }
    if (inner.startsWith('#')) return inner.slice(1)
  }

  function stopsOf(el: Element) {
    const out: { t: number; c: [number, number, number, number] }[] = []
    for (const child of Array.from(el.children)) {
      const s = child as Element
      if (localName(s) !== 'stop') continue
      const raw = getAttr(s, 'offset') || '0'
      let t = Number(String(raw).replace('%', ''))
      if (String(raw).includes('%') || t > 1) t /= 100
      const col = parseColor(
        getAttr(s, 'stop-color') ||
          getAttr(s, 'stopColor') ||
          styleMap(s).get('stop-color') ||
          '#000'
      )
      if (!col) continue
      const op = Number(
        getAttr(s, 'stop-opacity') ||
          getAttr(s, 'stopOpacity') ||
          styleMap(s).get('stop-opacity') ||
          '1'
      )
      out.push({
        t,
        c: [col[0], col[1], col[2], col[3] * (Number.isFinite(op) ? op : 1)],
      })
    }
    out.sort((a, b) => a.t - b.t)
    return out
  }

  function findGradient(fill: string | undefined): Element | undefined {
    if (!fill?.startsWith('url(')) return
    const id = clipUrlId(fill)
    if (!id) return
    const el = paintIds.get(id)
    if (!el) return
    const name = localName(el)
    if (name === 'lineargradient' || name === 'radialgradient') return el
    if (name === 'pattern') {
      for (const child of Array.from(el.children)) {
        const c = child as Element
        const cn = localName(c)
        if (cn === 'lineargradient' || cn === 'radialgradient') return c
        const nested = findGradient(attrOrStyle(c, 'fill'))
        if (nested) return nested
      }
    }
  }

  function expandPath(d: string, amount: number) {
    const segs = parsePath(d)
    const pts: Point[] = []
    for (const s of segs) {
      if (s.type === 'M' || s.type === 'L') pts.push(s.to)
      else if (s.type === 'C') pts.push(s.to)
    }
    if (pts.length < 3) return d
    let cx = 0
    let cy = 0
    for (const p of pts) {
      cx += p[0]
      cy += p[1]
    }
    cx /= pts.length
    cy /= pts.length
    const grow = (p: Point): Point => {
      const dx = p[0] - cx
      const dy = p[1] - cy
      const len = Math.hypot(dx, dy) || 1
      return [p[0] + (dx / len) * amount, p[1] + (dy / len) * amount]
    }
    let out = ''
    for (const s of segs) {
      if (s.type === 'M') {
        const p = grow(s.to)
        out += `M${p[0]} ${p[1]}`
      } else if (s.type === 'L') {
        const p = grow(s.to)
        out += `L${p[0]} ${p[1]}`
      } else if (s.type === 'C') {
        const c1 = grow(s.c1)
        const c2 = grow(s.c2)
        const p = grow(s.to)
        out += `C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p[0]} ${p[1]}`
      } else out += 'Z'
    }
    return out
  }

  function isRectClipMask(el: Element): boolean {
    const name = localName(el)
    if (name === 'rect') return true
    if (name === 'g' || name === 'mask') {
      const kids = Array.from(el.children) as Element[]
      return kids.length > 0 && kids.every((c) => isRectClipMask(c))
    }
    return false
  }

  let maskPolys: Point[][] | undefined
  let maskLight = 0
  let maskDark = 0

  function noteMaskFill(fill: string) {
    const c = parseColor(fill)
    if (!c || c[3] < 0.02) return
    const y = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255
    if (y * c[3] > 0.5) maskLight++
    else maskDark++
  }

  function visitMaskImage(el: Element, m: Matrix, bits: string[]) {
    const href = getAttr(el, 'href') || getAttr(el, 'xlink:href') || ''
    const data = dataUrlBytes(href)
    if (!data || !data.mime.includes('svg')) return
    const innerRoot = parseRoot(new TextDecoder().decode(data.bytes))
    if (!innerRoot) return
    walkDefs(innerRoot)
    const x = n(el, 'x')
    const y = n(el, 'y')
    const w = n(el, 'width')
    const h = n(el, 'height')
    const vb =
      parseViewBox(getAttr(innerRoot, 'viewBox')) ||
      ([0, 0, n(innerRoot, 'width', w), n(innerRoot, 'height', h)] as [
        number,
        number,
        number,
        number
      ])
    const par =
      getAttr(el, 'preserveAspectRatio') ||
      getAttr(innerRoot, 'preserveAspectRatio')
    const fit = viewBoxFit(vb, { x, y, w, h }, par)
    const placed: Matrix = multiply(m, [fit.sx, 0, 0, fit.sy, fit.tx, fit.ty])
    for (const child of Array.from(innerRoot.children)) {
      visitMaskPaths(child as Element, placed, bits)
    }
  }

  function visitMaskPaths(el: Element, m: Matrix, bits: string[]) {
    const name = localName(el)
    if (
      name === 'defs' ||
      name === 'filter' ||
      name === 'lineargradient' ||
      name === 'radialgradient'
    )
      return
    m = multiply(m, parseSvgTransform(getAttr(el, 'transform')))
    const nested = clipUrlId(attrOrStyle(el, 'mask'))
    if (nested) {
      const maskEl = paintIds.get(nested)
      if (maskEl && localName(maskEl) === 'mask') {
        visitMaskPaths(maskEl, m, bits)
      }
    }
    if (name === 'use') {
      const href = (
        getAttr(el, 'href') ||
        getAttr(el, 'xlink:href') ||
        ''
      ).trim()
      const id = href.startsWith('#') ? href.slice(1) : undefined
      const ref = id ? paintIds.get(id) : undefined
      if (ref) visitMaskPaths(ref, m, bits)
      return
    }
    if (name === 'image') {
      visitMaskImage(el, m, bits)
      return
    }
    const fill = (attrOrStyle(el, 'fill') || '#000').toLowerCase()
    if (fill.startsWith('url(')) {
      const id = clipUrlId(fill)
      const ref = id ? paintIds.get(id) : undefined
      if (ref) visitMaskPaths(ref, m, bits)
    } else if (fill !== 'none' && fill !== 'transparent') {
      if (name === 'path') {
        let d = getAttr(el, 'd')
        if (d && getAttr(el, 'shape-rendering') === 'crispEdges') {
          d = expandPath(d, 2)
        }
        if (d) {
          bits.push(pathOps(d, m))
          noteMaskFill(fill)
          if (maskPolys) {
            for (const poly of flatten(parsePath(d))) {
              if (poly.length > 2) maskPolys.push(poly.map((p) => apply(p, m)))
            }
          }
        }
        return
      }
      if (name === 'rect' || name === 'circle' || name === 'ellipse') {
        const bit = clipChildOps(el, m)
        if (bit) {
          bits.push(bit)
          noteMaskFill(fill)
        }
        return
      }
    }
    if (name === 'pattern') {
      m = multiply(m, [1, 0, 0, 1, n(el, 'x'), n(el, 'y')])
      for (const child of Array.from(el.children)) {
        visitMaskPaths(child as Element, m, bits)
      }
      return
    }
    if (name === 'g' || name === 'svg' || name === 'mask') {
      for (const child of Array.from(el.children)) {
        const tag = localName(child as Element)
        if (tag === 'pattern' || tag === 'filter' || tag === 'defs') continue
        visitMaskPaths(child as Element, m, bits)
      }
    }
  }

  type FadeBox = {
    x: number
    y: number
    w: number
    h: number
    width: number
    height: number
    gray: Uint8Array
  }

  function maskGradientFade(maskEl: Element): FadeBox | undefined {
    let grad: Element | undefined
    let box: { x: number; y: number; w: number; h: number } | undefined
    const hunt = (el: Element) => {
      const nested = clipUrlId(attrOrStyle(el, 'mask'))
      if (nested) {
        const mEl = paintIds.get(nested)
        if (mEl && localName(mEl) === 'mask') hunt(mEl)
      }
      if (localName(el) === 'rect') {
        const g = findGradient(attrOrStyle(el, 'fill'))
        if (g) {
          const cand = {
            x: n(el, 'x'),
            y: n(el, 'y'),
            w: n(el, 'width'),
            h: n(el, 'height'),
          }
          if (cand.w > 0 && cand.h > 0 && cand.h < height * 0.95) {
            const stops = stopsOf(g)
            const faded = stops.some((s) => s.c[3] < 0.999)
            if (faded && (!box || cand.y >= box.y)) {
              grad = g
              box = cand
            }
          }
        }
      }
      for (const child of Array.from(el.children)) hunt(child as Element)
    }
    hunt(maskEl)
    if (!grad || !box || !(box.w > 0) || !(box.h > 0)) return
    const stops = stopsOf(grad)
    if (!stops.length) return
    const W = Math.max(1, Math.min(800, Math.round(box.w)))
    const H = Math.max(1, Math.min(400, Math.round(box.h)))
    const gray = new Uint8Array(W * H)
    const bbox =
      (getAttr(grad, 'gradientUnits') || 'objectBoundingBox').toLowerCase() !==
      'userspaceonuse'
    const y1 = gcoord(grad, 'y1', 0, box.y, box.h, bbox)
    const y2 = gcoord(grad, 'y2', 1, box.y, box.h, bbox)
    const x1 = gcoord(grad, 'x1', 0, box.x, box.w, bbox)
    const x2 = gcoord(grad, 'x2', 0, box.x, box.w, bbox)
    const ldx = x2 - x1
    const ldy = y2 - y1
    const llen = ldx * ldx + ldy * ldy || 1
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const gx = box.x + ((px + 0.5) / W) * box.w
        const gy = box.y + ((py + 0.5) / H) * box.h
        const t = ((gx - x1) * ldx + (gy - y1) * ldy) / llen
        const c = mixStops(stops, t)
        gray[py * W + px] = Math.max(0, Math.min(255, Math.round(c[3] * 255)))
      }
    }
    return {
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      width: W,
      height: H,
      gray,
    }
  }

  function paintFadeOverlay(fade: FadeBox) {
    const back = parseColor(fadeFill) || [255, 255, 255, 1]
    const count = fade.width * fade.height
    const rgb = new Uint8Array(count * 3)
    const smask = new Uint8Array(count)
    let any = false
    for (let i = 0; i < count; i++) {
      const a = 255 - fade.gray[i]
      smask[i] = a
      if (a) any = true
      rgb[i * 3] = back[0]
      rgb[i * 3 + 1] = back[1]
      rgb[i * 3 + 2] = back[2]
    }
    if (!any) return
    const nameIm = `Im${xobjects.length}`
    xobjects.push({
      name: nameIm,
      width: fade.width,
      height: fade.height,
      bytes: rgb,
      filter: undefined,
      colorSpace: 'DeviceRGB',
      smask,
    })
    ops.push(
      'q',
      imageCm({ x: fade.x, y: fade.y, w: fade.w, h: fade.h }, I),
      `/${nameIm} Do`,
      'Q'
    )
  }

  function maskRectBox(maskEl: Element) {
    let box: { x: number; y: number; w: number; h: number } | undefined
    const hunt = (el: Element) => {
      if (localName(el) === 'rect') {
        const cand = {
          x: n(el, 'x'),
          y: n(el, 'y'),
          w: n(el, 'width'),
          h: n(el, 'height'),
        }
        if (
          cand.w > 1 &&
          cand.h > 1 &&
          (!box || cand.w * cand.h > box.w * box.h)
        )
          box = cand
      }
      for (const child of Array.from(el.children)) hunt(child as Element)
    }
    hunt(maskEl)
    return box
  }

  function rasterPolys(
    polys: Point[][],
    box: { x: number; y: number; w: number; h: number }
  ): Uint8Array {
    const W = Math.max(1, Math.min(800, Math.round(box.w)))
    const H = Math.max(1, Math.min(400, Math.round(box.h)))
    const gray = new Uint8Array(W * H)
    const hit = (x: number, y: number, pts: Point[]) => {
      let inside = false
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const yi = pts[i][1]
        const yj = pts[j][1]
        if (yi > y !== yj > y) {
          const xi = pts[i][0]
          const xj = pts[j][0]
          if (x < ((xj - xi) * (y - yi)) / (yj - yi || 1) + xi) inside = !inside
        }
      }
      return inside
    }
    for (let py = 0; py < H; py++) {
      const gy = box.y + ((py + 0.5) / H) * box.h
      for (let px = 0; px < W; px++) {
        const gx = box.x + ((px + 0.5) / W) * box.w
        for (const poly of polys) {
          if (hit(gx, gy, poly)) {
            gray[py * W + px] = 255
            break
          }
        }
      }
    }
    return gray
  }

  function collectShadowPolys(el: Element, m: Matrix, polys: Point[][]) {
    const name = localName(el)
    if (
      name === 'defs' ||
      name === 'clippath' ||
      name === 'filter' ||
      name === 'mask'
    )
      return
    m = multiply(m, parseSvgTransform(getAttr(el, 'transform')))
    if (name === 'path') {
      const d = getAttr(el, 'd')
      if (d) {
        for (const poly of flatten(parsePath(d))) {
          if (poly.length > 2) polys.push(poly.map((p) => apply(p, m)))
        }
      }
      return
    }
    if (name === 'rect') {
      const x = n(el, 'x')
      const y = n(el, 'y')
      const w = n(el, 'width')
      const h = n(el, 'height')
      if (w > 0 && h > 0) {
        const pts: Point[] = [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ]
        polys.push(pts.map((p) => apply(p, m)))
      }
      return
    }
    if (name === 'g' || name === 'svg') {
      for (const child of Array.from(el.children))
        collectShadowPolys(child as Element, m, polys)
    }
  }

  function blurGray(gray: Uint8Array, W: number, H: number, radius: number) {
    const r = Math.max(1, Math.round(radius))
    const kernel = 2 * r + 1
    const tmp = new Uint8Array(W * H)
    const pass = (
      src: Uint8Array,
      dst: Uint8Array,
      len: number,
      stride: number,
      lines: number,
      step: number
    ) => {
      for (let i = 0; i < lines; i++) {
        const base = i * step
        let acc = 0
        for (let k = -r; k <= r; k++) {
          const j = k < 0 ? 0 : k >= len ? len - 1 : k
          acc += src[base + j * stride]
        }
        for (let x = 0; x < len; x++) {
          dst[base + x * stride] = (acc / kernel) | 0
          const leave = x - r < 0 ? 0 : x - r >= len ? len - 1 : x - r
          const add = x + r + 1 < 0 ? 0 : x + r + 1 >= len ? len - 1 : x + r + 1
          acc += src[base + add * stride] - src[base + leave * stride]
        }
      }
    }
    for (let p = 0; p < 3; p++) {
      pass(gray, tmp, W, 1, H, W)
      pass(tmp, gray, H, W, W, 1)
    }
  }

  function shiftPolys(polys: Point[][], dx: number, dy: number) {
    if (!dx && !dy) return polys
    return polys.map((poly) => poly.map((p) => [p[0] + dx, p[1] + dy] as Point))
  }

  function paintShadowPaths(
    el: Element,
    m: Matrix,
    dx: number,
    dy: number,
    flood: string
  ) {
    const col = parseColor(flood)
    if (!col) return
    const tm = multiply(m, [1, 0, 0, 1, dx, dy])
    const usedCa = gsCa(col[3])
    const fill = `${col[0] / 255} ${col[1] / 255} ${col[2] / 255} rg`
    const walkPaths = (node: Element, mm: Matrix) => {
      const name = localName(node)
      if (
        name === 'defs' ||
        name === 'clippath' ||
        name === 'filter' ||
        name === 'mask'
      )
        return
      mm = multiply(mm, parseSvgTransform(getAttr(node, 'transform')))
      if (name === 'path') {
        const d = getAttr(node, 'd')
        if (d) ops.push(fill, pathOps(d, mm), 'f')
        return
      }
      if (name === 'g' || name === 'svg') {
        for (const child of Array.from(node.children))
          walkPaths(child as Element, mm)
      }
    }
    walkPaths(el, tm)
    if (usedCa) ops.push('Q')
  }

  function rasterShadowLayer(
    polys: Point[][],
    std: number,
    flood: string,
    op: string
  ) {
    const col = parseColor(flood)
    if (!col) return
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const poly of polys) {
      for (const p of poly) {
        minX = Math.min(minX, p[0])
        minY = Math.min(minY, p[1])
        maxX = Math.max(maxX, p[0])
        maxY = Math.max(maxY, p[1])
      }
    }
    const pad = std * 4
    const box = {
      x: minX - pad,
      y: minY - pad,
      w: maxX - minX + pad * 2,
      h: maxY - minY + pad * 2,
    }
    if (!(box.w > 0) || !(box.h > 0)) return
    const orig = rasterPolys(polys, box)
    const W = Math.max(1, Math.min(800, Math.round(box.w)))
    const H = Math.max(1, Math.min(400, Math.round(box.h)))
    const gray = orig.slice()
    const px = (std * W) / box.w
    if (px >= 0.5) blurGray(gray, W, H, px)
    const nPix = W * H
    const rgb = new Uint8Array(nPix * 3)
    const smask = new Uint8Array(nPix)
    const fa = col[3]
    for (let i = 0; i < nPix; i++) {
      let a = gray[i]
      if (op === 'out') a = (orig[i] * (255 - a)) / 255
      smask[i] = Math.max(0, Math.min(255, a * fa))
      rgb[i * 3] = col[0]
      rgb[i * 3 + 1] = col[1]
      rgb[i * 3 + 2] = col[2]
    }
    const nameIm = `Im${xobjects.length}`
    xobjects.push({
      name: nameIm,
      width: W,
      height: H,
      bytes: rgb,
      filter: undefined,
      colorSpace: 'DeviceRGB',
      smask,
      interpolate: true,
    })
    ops.push('q', imageCm(box, I), `/${nameIm} Do`, 'Q')
  }

  /** `source` = also paint the filtered group; `done` = shadow copy only. */
  function paintFilterShadow(
    el: Element,
    filterId: string,
    m: Matrix
  ): 'source' | 'done' | false {
    const filterEl = paintIds.get(filterId)
    if (!filterEl || localName(filterEl) !== 'filter') return false
    let std = 0
    let dx = 0
    let dy = 0
    let flood = '#000000'
    let op = 'in'
    const layers: {
      std: number
      dx: number
      dy: number
      flood: string
      op: string
    }[] = []
    let keepSource = false
    for (const child of Array.from(filterEl.children)) {
      const c = child as Element
      const cn = localName(c)
      if (cn === 'fegaussianblur') std = Number(getAttr(c, 'stdDeviation') || 0)
      if (cn === 'feoffset') {
        dx = Number(getAttr(c, 'dx') || 0)
        dy = Number(getAttr(c, 'dy') || 0)
      }
      if (cn === 'feflood')
        flood =
          getAttr(c, 'flood-color') ||
          getAttr(c, 'floodColor') ||
          styleMap(c).get('flood-color') ||
          flood
      if (cn === 'fecomposite') {
        op = (getAttr(c, 'operator') || 'in').toLowerCase()
        layers.push({ std, dx, dy, flood, op })
      }
      if (cn === 'femerge') {
        for (const node of Array.from(c.children)) {
          const inn = (getAttr(node as Element, 'in') || '').toLowerCase()
          if (inn === 'sourcegraphic') keepSource = true
        }
      }
    }
    if (!layers.length) return keepSource ? 'source' : false
    const polys: Point[][] = []
    collectShadowPolys(el, m, polys)
    if (!polys.length) return keepSource ? 'source' : false
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i]
      const shifted = shiftPolys(polys, layer.dx, layer.dy)
      if (layer.std < 0.5 && layer.op !== 'out')
        paintShadowPaths(el, m, layer.dx, layer.dy, layer.flood)
      else rasterShadowLayer(shifted, layer.std, layer.flood, layer.op)
    }
    return keepSource ? 'source' : 'done'
  }

  function applyMask(
    id: string | undefined,
    m: Matrix
  ): FadeBox | true | false {
    if (!id) return false
    const maskEl = paintIds.get(id)
    if (!maskEl || localName(maskEl) !== 'mask') return false
    const bits: string[] = []
    maskPolys = []
    maskLight = 0
    maskDark = 0
    visitMaskPaths(maskEl, m, bits)
    const polys = maskPolys
    maskPolys = undefined
    const evenodd = maskLight > 0 && maskDark > 0
    usedMaskIds.add(id)
    lastMaskM.set(id, m)
    const maskHasShape = Array.from(maskEl.children).some((c) => {
      const tag = localName(c as Element)
      return tag === 'path' || tag === 'circle' || tag === 'ellipse'
    })
    if (isRectClipMask(maskEl) && !evenodd) {
      if (!bits.length) return false
      ops.push('q', bits.join(' '), 'W n')
      return true
    }
    // Content masks are a white padding rect plus a black border stroke.
    // The stroke is fill:none, so a clip of only the rect makes a square
    // window that covers a rounded border. Overflow clip-path has the radius.
    if (maskHasShape) return false
    const fade = maskGradientFade(maskEl)
    if (fade && !fadedMaskIds.has(id)) {
      pendingFades.push(fade)
      fadedMaskIds.add(id)
      return false
    }
    const box = maskRectBox(maskEl)
    if (polys.length && box) {
      if (fadedMaskIds.has(id)) return false
      const gray = rasterPolys(polys, box)
      const grad = maskGradientFade(maskEl)
      if (grad && grad.width === box.w && grad.height === box.h) {
        for (let i = 0; i < gray.length; i++)
          gray[i] = (gray[i] * grad.gray[i]) / 255
      } else if (grad) {
        pendingFades.push(grad)
      }
      pendingFades.push({
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        width: Math.max(1, Math.min(800, Math.round(box.w))),
        height: Math.max(1, Math.min(400, Math.round(box.h))),
        gray,
      })
      fadedMaskIds.add(id)
      return false
    }
    if (!bits.length) return false
    ops.push('q', bits.join(' '), evenodd ? 'W* n' : 'W n')
    return true
  }

  function emitMaskFade(id: string | undefined) {
    if (!id || fadedMaskIds.has(id) || !usedMaskIds.has(id)) return
    const maskEl = paintIds.get(id)
    if (!maskEl || localName(maskEl) !== 'mask') return
    const fade = maskGradientFade(maskEl)
    if (!fade) return
    fadedMaskIds.add(id)
    pendingFades.push(fade)
  }

  function pathBox(d: string, m: Matrix) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    const add = (p: Point) => {
      const q = apply(p, m)
      minX = Math.min(minX, q[0])
      minY = Math.min(minY, q[1])
      maxX = Math.max(maxX, q[0])
      maxY = Math.max(maxY, q[1])
    }
    for (const s of parsePath(d)) {
      if (s.type === 'M' || s.type === 'L') add(s.to)
      else if (s.type === 'C') {
        add(s.c1)
        add(s.c2)
        add(s.to)
      } else if (s.type === 'Q') {
        add(s.c)
        add(s.to)
      }
    }
    if (!Number.isFinite(minX)) return
    return {
      x: minX,
      y: minY,
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
    }
  }

  function gcoord(
    el: Element,
    name: string,
    fallbackFrac: number,
    origin: number,
    size: number,
    bbox: boolean
  ) {
    const raw = getAttr(el, name)
    if (raw == null || raw === '') return origin + fallbackFrac * size
    if (raw.endsWith('%')) {
      return origin + (Number(raw.slice(0, -1)) / 100) * size
    }
    const v = Number(raw)
    if (!Number.isFinite(v)) return origin + fallbackFrac * size
    return bbox ? origin + v * size : origin + v
  }

  function patternTile(
    fill: string | undefined,
    box: { w: number; h: number }
  ) {
    const id = clipUrlId(fill)
    const el = id ? paintIds.get(id) : undefined
    if (!el || localName(el) !== 'pattern') return
    const units = (
      getAttr(el, 'patternUnits') || 'objectBoundingBox'
    ).toLowerCase()
    const bbox = units === 'objectboundingbox'
    const wr = n(el, 'width', bbox ? 1 : box.w)
    const hr = n(el, 'height', bbox ? 1 : box.h)
    const tw = bbox ? wr * box.w : wr
    const th = bbox ? hr * box.h : hr
    if (!(tw > 0.5) || !(th > 0.5)) return
    const ox = bbox ? n(el, 'x') * box.w : n(el, 'x')
    const oy = bbox ? n(el, 'y') * box.h : n(el, 'y')
    if (
      tw >= box.w - 0.5 &&
      th >= box.h - 0.5 &&
      Math.abs(ox) < 0.5 &&
      Math.abs(oy) < 0.5
    )
      return
    return { tw, th, ox, oy }
  }

  function hasPatternArt(el: Element): boolean {
    for (const child of Array.from(el.children)) {
      const tag = localName(child as Element)
      if (
        tag === 'svg' ||
        tag === 'g' ||
        tag === 'path' ||
        tag === 'rect' ||
        tag === 'circle' ||
        tag === 'ellipse' ||
        tag === 'polygon' ||
        tag === 'polyline' ||
        tag === 'image'
      )
        return true
    }
    return false
  }

  function paintPatternFill(
    fill: string | undefined,
    box: { x: number; y: number; w: number; h: number },
    clipPath: string,
    space: Matrix = I,
    imageRendering?: string
  ) {
    const id = clipUrlId(fill)
    const el = id ? paintIds.get(id) : undefined
    if (!el || localName(el) !== 'pattern') return false
    if (!hasPatternArt(el)) return false
    if (findGradient(fill) && patternTile(fill, box)) return false
    const units = (
      getAttr(el, 'patternUnits') || 'objectBoundingBox'
    ).toLowerCase()
    const wr = n(el, 'width', units === 'objectboundingbox' ? 1 : box.w)
    const hr = n(el, 'height', units === 'objectboundingbox' ? 1 : box.h)
    const tw = units === 'objectboundingbox' ? wr * box.w : wr
    const th = units === 'objectboundingbox' ? hr * box.h : hr
    if (!(tw > 0.5) || !(th > 0.5)) return false
    const ox = units === 'objectboundingbox' ? n(el, 'x') * box.w : n(el, 'x')
    const oy = units === 'objectboundingbox' ? n(el, 'y') * box.h : n(el, 'y')
    let cw = tw
    let ch = th
    for (const child of Array.from(el.children)) {
      const c = child as Element
      if (localName(c) === 'svg') {
        const sw = n(c, 'width', tw)
        const sh = n(c, 'height', th)
        if (sw > 0 && sh > 0) {
          cw = sw
          ch = sh
        }
        break
      }
    }
    const none: Inherited = {
      fill: '#000',
      stroke: undefined,
      opacity: 1,
      fillOpacity: 1,
      strokeOpacity: 1,
      strokeWidth: '1',
      imageRendering: imageRendering || 'auto',
      frag: undefined,
    }
    ops.push('q')
    if (clipPath) ops.push(clipPath, 'W n')
    const x1 = box.x + box.w
    const y1 = box.y + box.h
    let y0 = box.y + oy
    let x0 = box.x + ox
    while (y0 > box.y + 0.25) y0 -= th
    while (x0 > box.x + 0.25) x0 -= tw
    for (let ty = y0; ty < y1 - 0.25; ty += th) {
      for (let tx = x0; tx < x1 - 0.25; tx += tw) {
        const m: Matrix = multiply(space, [tw / cw, 0, 0, th / ch, tx, ty])
        for (const child of Array.from(el.children)) {
          walk(child as Element, m, none)
        }
      }
    }
    ops.push('Q')
    return true
  }

  function paintGradientFill(
    fill: string | undefined,
    box: { x: number; y: number; w: number; h: number },
    clipPath: string,
    space: Matrix = I,
    imageRendering?: string,
    frag?: Inherited['frag']
  ) {
    const grad = findGradient(fill)
    if (!grad || !(box.w > 0) || !(box.h > 0)) return false
    if (!overlapsFrag(box, frag)) return true
    const stops = stopsOf(grad)
    if (!stops.length) return false
    const bbox =
      (getAttr(grad, 'gradientUnits') || 'objectBoundingBox').toLowerCase() !==
      'userspaceonuse'
    const tile = patternTile(fill, box)
    const bw = tile ? tile.tw : box.w
    const bh = tile ? tile.th : box.h
    const ox = tile ? 0 : box.x
    const oy = tile ? 0 : box.y
    const W = Math.max(1, Math.min(1200, Math.round(box.w)))
    const H = Math.max(1, Math.min(1200, Math.round(box.h)))
    const rgb = new Uint8Array(W * H * 3)
    const mask = new Uint8Array(W * H)
    const gm = parseSvgTransform(getAttr(grad, 'gradientTransform'))
    const inv = invert(gm)
    const kind = localName(grad)
    const cx = gcoord(grad, 'cx', 0.5, ox, bw, bbox)
    const cy = gcoord(grad, 'cy', 0.5, oy, bh, bbox)
    const r = gcoord(grad, 'r', 0.5, 0, Math.max(bw, bh), bbox)
    const x1 = gcoord(grad, 'x1', 0, ox, bw, bbox)
    const y1 = gcoord(grad, 'y1', 0, oy, bh, bbox)
    const x2 = gcoord(grad, 'x2', 1, ox, bw, bbox)
    const y2 = gcoord(grad, 'y2', 0, oy, bh, bbox)
    const ldx = x2 - x1
    const ldy = y2 - y1
    const llen = ldx * ldx + ldy * ldy || 1
    const stripeT = (() => {
      if (kind !== 'lineargradient') return
      if ((getAttr(grad, 'spreadMethod') || 'pad').toLowerCase() === 'repeat')
        return
      let cut: number | undefined
      let stopRgb: [number, number, number] | undefined
      for (const s of stops) {
        if (s.c[3] < 0.02) {
          cut = s.t
          break
        }
        if (
          stopRgb &&
          (s.c[0] !== stopRgb[0] ||
            s.c[1] !== stopRgb[1] ||
            s.c[2] !== stopRgb[2])
        )
          return
        stopRgb = [s.c[0], s.c[1], s.c[2]]
      }
      if (cut == null || !stopRgb || !(cut > 0) || cut > 0.5) return
      return { cut, rgb: stopRgb }
    })()
    if (stripeT) {
      const horiz = Math.abs(ldy) <= Math.abs(ldx)
      const sw = horiz ? stripeT.cut * bw : bw
      const sh = horiz ? bh : stripeT.cut * bh
      if (sw > 0 && sh > 0) {
        ops.push('q')
        if (clipPath) ops.push(clipPath, 'W n')
        ops.push(
          `${stripeT.rgb[0] / 255} ${stripeT.rgb[1] / 255} ${
            stripeT.rgb[2] / 255
          } rg`
        )
        const tw = tile ? tile.tw : bw
        const th = tile ? tile.th : bh
        const x1b = box.x + box.w
        const y1b = box.y + box.h
        let y0 = box.y + (tile ? tile.oy : 0)
        let x0 = box.x + (tile ? tile.ox : 0)
        while (y0 > box.y + 0.25) y0 -= th
        while (x0 > box.x + 0.25) x0 -= tw
        for (let ty = y0; ty < y1b - 0.25; ty += th) {
          for (let tx = x0; tx < x1b - 0.25; tx += tw) {
            ops.push(`${X(tx)} ${Y(ty + sh)} ${X(sw)} ${pt(sh)} re f`)
          }
        }
        ops.push('Q')
        return true
      }
    }
    let needsMask = false
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const gx = box.x + ((px + 0.5) / W) * box.w
        const gy = box.y + ((py + 0.5) / H) * box.h
        let lx = gx
        let ly = gy
        if (tile) {
          lx = (((gx - box.x - tile.ox) % tile.tw) + tile.tw) % tile.tw
          ly = (((gy - box.y - tile.oy) % tile.th) + tile.th) % tile.th
        }
        const p = applyMatrix(inv, [lx, ly])
        let t = 0
        if (kind === 'radialgradient') {
          t = Math.hypot(p[0] - cx, p[1] - cy) / (r || 1)
        } else {
          t = ((p[0] - x1) * ldx + (p[1] - y1) * ldy) / llen
        }
        const spread = (getAttr(grad, 'spreadMethod') || 'pad').toLowerCase()
        if (spread === 'repeat') t -= Math.floor(t)
        else if (spread === 'reflect') {
          const f = Math.floor(t)
          t -= f
          if (f % 2) t = 1 - t
        }
        const c = mixStops(stops, t)
        const i = (py * W + px) * 3
        rgb[i] = c[0]
        rgb[i + 1] = c[1]
        rgb[i + 2] = c[2]
        const a = Math.max(0, Math.min(255, Math.round(c[3] * 255)))
        mask[py * W + px] = a
        if (a < 255) needsMask = true
      }
    }
    const nameIm = `Im${xobjects.length}`
    xobjects.push({
      name: nameIm,
      width: W,
      height: H,
      bytes: rgb,
      filter: undefined,
      colorSpace: 'DeviceRGB',
      smask: needsMask ? mask : undefined,
      interpolate: pdfInterpolate(imageRendering, 'generated'),
    })
    ops.push('q')
    if (clipPath) ops.push(clipPath, 'W n')
    ops.push(imageCm(box, space))
    ops.push(`/${nameIm} Do`, 'Q')
    return true
  }

  function walk(el: Element, parent: Matrix, inherited: Inherited) {
    const name = localName(el)
    if (
      name === 'defs' ||
      name === 'clippath' ||
      name === 'filter' ||
      name === 'lineargradient' ||
      name === 'radialgradient' ||
      name === 'pattern' ||
      name === 'mask'
    )
      return
    const filterId = clipUrlId(attrOrStyle(el, 'filter'))
    if (filterId) {
      const fm = multiply(
        parent,
        parseSvgTransform(
          getAttr(el, 'transform') || attrOrStyle(el, 'transform') || null
        )
      )
      if (paintFilterShadow(el, filterId, fm) !== 'source') return
    }
    const blendPdf =
      PDF_BLEND[(attrOrStyle(el, 'mix-blend-mode') || 'normal').toLowerCase()]
    if (blendPdf) {
      blendKeys.add(blendPdf)
      ops.push('q', `/BM${blendPdf} gs`)
    }
    const own = parseSvgTransform(
      getAttr(el, 'transform') || attrOrStyle(el, 'transform') || null
    )
    let m = multiply(parent, own)
    const nextInherited: Inherited = {
      fill: attrOrStyle(el, 'fill') ?? inherited.fill,
      stroke: attrOrStyle(el, 'stroke') ?? inherited.stroke,
      opacity: Number(attrOrStyle(el, 'opacity') || 1) * inherited.opacity,
      fillOpacity: Number(
        attrOrStyle(el, 'fill-opacity') || inherited.fillOpacity
      ),
      strokeOpacity: Number(
        attrOrStyle(el, 'stroke-opacity') || inherited.strokeOpacity
      ),
      strokeWidth: attrOrStyle(el, 'stroke-width') || inherited.strokeWidth,
      mask: clipUrlId(attrOrStyle(el, 'mask')) || inherited.mask,
      imageRendering:
        attrOrStyle(el, 'image-rendering') || inherited.imageRendering,
      frag: inherited.frag,
    }
    const ownMaskId = clipUrlId(attrOrStyle(el, 'mask'))
    const graphicKids = (node: Element): boolean => {
      for (const child of Array.from(node.children)) {
        const tag = localName(child as Element)
        if (
          tag === 'defs' ||
          tag === 'clippath' ||
          tag === 'mask' ||
          tag === 'filter' ||
          tag === 'lineargradient' ||
          tag === 'radialgradient' ||
          tag === 'pattern'
        )
          continue
        if (tag === 'g' || tag === 'svg') {
          if (graphicKids(child as Element)) return true
          continue
        }
        return true
      }
      return false
    }
    const clip = clipUrlId(attrOrStyle(el, 'clip-path'))
    const applyClip = clip && clipIds.get(clip)
    if (applyClip) {
      const clipEl = clipIds.get(clip)!
      ops.push('q')
      const clipBits: string[] = []
      let evenodd = false
      for (const child of Array.from(clipEl.children)) {
        const c = child as Element
        const bit = clipChildOps(c, m)
        if (bit) clipBits.push(bit)
        const rule = (
          getAttr(c, 'clip-rule') ||
          getAttr(c, 'fill-rule') ||
          ''
        ).toLowerCase()
        if (rule === 'evenodd') evenodd = true
      }
      if (clipBits.length)
        ops.push(clipBits.join(' '), evenodd ? 'W* n' : 'W n')
    }
    const masked =
      ownMaskId &&
      ownMaskId !== inherited.mask &&
      (name !== 'g' || graphicKids(el))
        ? applyMask(ownMaskId, name === 'use' ? parent : m)
        : name !== 'g' && name !== 'svg'
        ? applyMask(inherited.mask, name === 'use' ? parent : m)
        : false

    if (name === 'g' || name === 'svg') {
      let clipped = false
      if (name === 'svg') {
        const vb = parseViewBox(getAttr(el, 'viewBox'))
        const vx = n(el, 'x')
        const vy = n(el, 'y')
        const vw = n(el, 'width', vb ? vb[2] : width)
        const vh = n(el, 'height', vb ? vb[3] : height)
        m = multiply(m, [1, 0, 0, 1, vx, vy])
        const overflow = (attrOrStyle(el, 'overflow') || 'hidden').toLowerCase()
        // SVG: overflow clip is the viewport, then viewBox maps user space.
        if (overflow !== 'visible' && vw > 0 && vh > 0) {
          ops.push('q')
          const p0 = apply([0, 0], m)
          const p1 = apply([vw, vh], m)
          const rx = Math.min(p0[0], p1[0])
          const ry = Math.min(p0[1], p1[1])
          const rw = Math.abs(p1[0] - p0[0])
          const rh = Math.abs(p1[1] - p0[1])
          ops.push(`${X(rx)} ${Y(ry + rh)} ${X(rw)} ${pt(rh)} re W n`)
          clipped = true
        }
        if (vb) {
          const sx = vw / (vb[2] || 1)
          const sy = vh / (vb[3] || 1)
          m = multiply(
            m,
            multiply([sx, 0, 0, sy, 0, 0], [1, 0, 0, 1, -vb[0], -vb[1]])
          )
          if (overflow !== 'visible') {
            nextInherited.frag = {
              x0: vb[0],
              y0: vb[1],
              x1: vb[0] + vb[2],
              y1: vb[1] + vb[3],
            }
          }
        }
      }
      let prevChildMask: string | undefined
      for (const child of Array.from(el.children)) {
        const ch = child as Element
        const skip =
          localName(ch) === 'defs' ||
          localName(ch) === 'clippath' ||
          localName(ch) === 'mask' ||
          localName(ch) === 'filter' ||
          localName(ch) === 'lineargradient' ||
          localName(ch) === 'radialgradient' ||
          localName(ch) === 'pattern'
        if (skip) {
          walk(ch, m, nextInherited)
          continue
        }
        const chMask = clipUrlId(attrOrStyle(ch, 'mask')) || nextInherited.mask
        walk(ch, m, nextInherited)
        prevChildMask = chMask
      }
      if (ownMaskId) emitMaskFade(ownMaskId)
      else emitMaskFade(prevChildMask)
      if (clipped) ops.push('Q')
    } else if (name === 'use') {
      const href = (
        getAttr(el, 'href') ||
        getAttr(el, 'xlink:href') ||
        ''
      ).trim()
      const id = href.startsWith('#') ? href.slice(1) : href || undefined
      const ref = id ? paintIds.get(id) : undefined
      if (ref && id && !useStack.has(id)) {
        useStack.add(id)
        walk(ref, multiply(m, [1, 0, 0, 1, n(el, 'x'), n(el, 'y')]), {
          ...nextInherited,
          stroke: 'none',
        })
        useStack.delete(id)
      }
    } else if (name === 'rect') {
      const x = n(el, 'x')
      const y = n(el, 'y')
      const w = n(el, 'width')
      const h = n(el, 'height')
      const d = `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${
        y + h
      } Z`
      const rectPath = pathOps(d, m)
      const local = { x, y, w, h }
      if (!overlapsFrag(local, nextInherited.frag)) {
        // Half-open fragmentainer: a box that only meets the start edge
        // belongs to the previous page (css-break-3).
      } else if (
        paintPatternFill(
          nextInherited.fill,
          local,
          rectPath,
          m,
          nextInherited.imageRendering
        )
      ) {
        // painted
      } else if (
        !paintGradientFill(
          nextInherited.fill,
          local,
          rectPath,
          m,
          nextInherited.imageRendering,
          nextInherited.frag
        )
      ) {
        const painted = resolvePaint(nextInherited.fill || '#000')
        const fillOp = nextInherited.opacity * nextInherited.fillOpacity
        const col = parseColor(painted || '')
        const alpha = col ? col[3] * fillOp : 0
        const usedCa = col && alpha > 0 && gsCa(alpha)
        const fill = usedCa
          ? `${col[0] / 255} ${col[1] / 255} ${col[2] / 255} rg`
          : pdfRgb(
              painted,
              fillOp,
              (() => {
                const back = parseColor(fadeFill)
                return back ? [back[0], back[1], back[2]] : undefined
              })()
            )
        if (fill) {
          rememberFill(painted, fillOp)
          ops.push(fill, rectPath, 'f')
        }
        if (usedCa) ops.push('Q')
      }
      const stroke = pdfStrokeRgb(
        nextInherited.stroke,
        nextInherited.opacity * nextInherited.strokeOpacity,
        lastFill
      )
      if (stroke) {
        const dash = parseDashList(
          attrOrStyle(el, 'stroke-dasharray') || getAttr(el, 'strokeDasharray')
        )
        const off = Number(
          attrOrStyle(el, 'stroke-dashoffset') ||
            getAttr(el, 'strokeDashoffset') ||
            0
        )
        const cut = dashOnPath(d, dash, off)
        ops.push(
          stroke,
          `${pt(Number(attrOrStyle(el, 'stroke-width') || 1))} w`,
          pathOps(cut || d, m),
          'S'
        )
      }
    } else if (name === 'path') {
      let d = getAttr(el, 'd')
      if (d) {
        const dash = parseDashList(
          attrOrStyle(el, 'stroke-dasharray') || getAttr(el, 'strokeDasharray')
        )
        const off = Number(
          attrOrStyle(el, 'stroke-dashoffset') ||
            getAttr(el, 'strokeDashoffset') ||
            0
        )
        const cut = dashOnPath(d, dash, off)
        if (cut) d = cut
        paintFillStroke(el, pathOps(d, m), nextInherited, pathBox(d, I), m)
      }
    } else if (name === 'line') {
      let d = `M ${n(el, 'x1')} ${n(el, 'y1')} L ${n(el, 'x2')} ${n(el, 'y2')}`
      const dash = parseDashList(
        attrOrStyle(el, 'stroke-dasharray') || getAttr(el, 'strokeDasharray')
      )
      const off = Number(
        attrOrStyle(el, 'stroke-dashoffset') ||
          getAttr(el, 'strokeDashoffset') ||
          0
      )
      const cut = dashOnPath(d, dash, off)
      if (cut) d = cut
      paintFillStroke(el, pathOps(d, m), nextInherited)
    } else if (name === 'polyline' || name === 'polygon') {
      const pts: number[] = []
      let token = ''
      const pushTok = () => {
        if (!token) return
        const v = Number(token)
        if (Number.isFinite(v)) pts.push(v)
        token = ''
      }
      for (const ch of getAttr(el, 'points') || '') {
        if (ch === ',' || ch === ' ' || ch === '\t' || ch === '\n') pushTok()
        else token += ch
      }
      pushTok()
      const bits: string[] = []
      for (let i = 0; i + 1 < pts.length; i += 2) {
        const p = apply([pts[i], pts[i + 1]], m)
        bits.push(`${X(p[0])} ${Y(p[1])} ${i === 0 ? 'm' : 'l'}`)
      }
      if (name === 'polygon') bits.push('h')
      paintFillStroke(el, bits.join(' '), nextInherited)
    } else if (name === 'circle' || name === 'ellipse') {
      const cx = n(el, 'cx')
      const cy = n(el, 'cy')
      const rx = name === 'circle' ? n(el, 'r') : n(el, 'rx')
      const ry = name === 'circle' ? n(el, 'r') : n(el, 'ry')
      let d = ellipsePath(cx, cy, rx, ry)
      const dash = parseDashList(
        attrOrStyle(el, 'stroke-dasharray') || getAttr(el, 'strokeDasharray')
      )
      const off = Number(
        attrOrStyle(el, 'stroke-dashoffset') ||
          getAttr(el, 'strokeDashoffset') ||
          0
      )
      const cut = dashOnPath(d, dash, off)
      if (cut) d = cut
      paintFillStroke(
        el,
        pathOps(d, m),
        nextInherited,
        { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 },
        m
      )
    } else if (name === 'image') {
      const href = getAttr(el, 'href') || getAttr(el, 'xlink:href') || ''
      const data = dataUrlBytes(href)
      const x = n(el, 'x')
      const y = n(el, 'y')
      const w = n(el, 'width')
      const h = n(el, 'height')
      if (!overlapsFrag({ x, y, w, h }, nextInherited.frag)) {
        // previous fragmentainer
      } else if (data && data.mime.includes('svg')) {
        const inner = new TextDecoder().decode(data.bytes)
        const innerRoot = parseRoot(inner)
        if (innerRoot) {
          walkDefs(innerRoot)
          const vb =
            parseViewBox(getAttr(innerRoot, 'viewBox')) ||
            ([0, 0, n(innerRoot, 'width', w), n(innerRoot, 'height', h)] as [
              number,
              number,
              number,
              number
            ])
          ops.push('q')
          const p0 = apply([x, y], m)
          ops.push(`${X(p0[0])} ${Y(p0[1] + h)} ${X(w)} ${pt(h)} re W n`)
          const par =
            getAttr(el, 'preserveAspectRatio') ||
            getAttr(innerRoot, 'preserveAspectRatio')
          const fit = viewBoxFit(vb, { x, y, w, h }, par)
          const placed: Matrix = multiply(m, [
            fit.sx,
            0,
            0,
            fit.sy,
            fit.tx,
            fit.ty,
          ])
          // Masks on <image> are userSpaceOnUse of the outer SVG, not the
          // inner viewBox. Do not apply them again with `placed`.
          // Walk children (not the inner <svg>) so viewBox is not applied twice.
          const innerInh = {
            ...nextInherited,
            frag: undefined,
            mask: undefined,
            fill: attrOrStyle(innerRoot, 'fill') ?? nextInherited.fill,
            stroke: attrOrStyle(innerRoot, 'stroke') ?? nextInherited.stroke,
            fillOpacity: Number(
              attrOrStyle(innerRoot, 'fill-opacity') ||
                nextInherited.fillOpacity
            ),
            strokeOpacity: Number(
              attrOrStyle(innerRoot, 'stroke-opacity') ||
                nextInherited.strokeOpacity
            ),
            strokeWidth:
              attrOrStyle(innerRoot, 'stroke-width') ||
              nextInherited.strokeWidth,
            opacity:
              Number(attrOrStyle(innerRoot, 'opacity') || 1) *
              nextInherited.opacity,
          }
          for (const child of Array.from(innerRoot.children)) {
            // Inner SVG uses its own viewBox, not the page clip window.
            walk(child as Element, placed, innerInh)
          }
          ops.push('Q')
        }
      } else if (data) {
        const jpeg = data.mime.includes('jpeg') || data.mime.includes('jpg')
        const png = data.mime.includes('png')
          ? decodePngRgb(data.bytes)
          : undefined
        if (jpeg || png) {
          const id = xobjects.length
          const nameIm = `Im${id}`
          const size = jpeg ? jpegSize(data.bytes) : [png!.width, png!.height]
          xobjects.push({
            name: nameIm,
            width: size?.[0] || Math.max(1, Math.round(w)),
            height: size?.[1] || Math.max(1, Math.round(h)),
            bytes: jpeg ? data.bytes : png!.rgb,
            filter: jpeg ? 'DCTDecode' : undefined,
            colorSpace: 'DeviceRGB',
            interpolate: pdfInterpolate(
              getAttr(el, 'image-rendering') || nextInherited.imageRendering,
              'photo'
            ),
          })
          const par = getAttr(el, 'preserveAspectRatio')
          const nw = size?.[0] || Math.max(1, Math.round(w))
          const nh = size?.[1] || Math.max(1, Math.round(h))
          const fit = viewBoxFit([0, 0, nw, nh], { x, y, w, h }, par)
          ops.push('q')
          const p0 = apply([x, y], m)
          ops.push(`${X(p0[0])} ${Y(p0[1] + h)} ${X(w)} ${pt(h)} re W n`)
          ops.push(
            imageCm({ x: fit.tx, y: fit.ty, w: nw * fit.sx, h: nh * fit.sy }, m)
          )
          ops.push(`/${nameIm} Do`)
          ops.push('Q')
        }
      }
    } else if (name === 'text') {
      const fill =
        pdfRgb(resolvePaint(nextInherited.fill || '#000')) || '0 0 0 rg'
      const size = Number(attrOrStyle(el, 'font-size') || 16)
      const p = apply([n(el, 'x'), n(el, 'y')], m)
      const text = el.textContent || ''
      ops.push(
        'BT',
        fill,
        `/F1 ${pt(size)} Tf`,
        `1 0 0 1 ${X(p[0])} ${Y(p[1])} Tm`,
        `<${overlayHex(text)}> Tj`,
        'ET'
      )
    }

    if (applyClip) ops.push('Q')
    if (masked) ops.push('Q')
    if (blendPdf) ops.push('Q')
  }

  const root = parseRoot(svg)
  if (root) {
    walkDefs(root)
    ops.push(`${X(0)} ${Y(height)} ${X(width)} ${pt(height)} re W n`)
    walk(root, [1, 0, 0, 1, 0, 0], {
      opacity: 1,
      fillOpacity: 1,
      strokeOpacity: 1,
      strokeWidth: '1',
    })
    for (const fade of pendingFades) paintFadeOverlay(fade)
  }
  return {
    content: ops.join('\n'),
    xobjects,
    fillAlphas: [...alphaKeys],
    blendModes: [...blendKeys],
  }
}
