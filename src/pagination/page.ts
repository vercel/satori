/**
 * Page sizes, @page rules, and page-margin boxes.
 * @see https://www.w3.org/TR/css-page-3/
 */

import {
  formatPageNumber,
  pageRules,
  type PageRule,
} from '../handler/stylesheet.js'
import { spreadOf, type Spread } from './fragment.js'

const MM = 96 / 25.4
const IN = 96

const NAMED: Record<string, [number, number]> = {
  a3: [297 * MM, 420 * MM],
  a4: [210 * MM, 297 * MM],
  a5: [148 * MM, 210 * MM],
  b4: [250 * MM, 353 * MM],
  b5: [176 * MM, 250 * MM],
  letter: [8.5 * IN, 11 * IN],
  legal: [8.5 * IN, 14 * IN],
  ledger: [11 * IN, 17 * IN],
}

export interface PageMarginBox {
  name: string
  content: string
  style: Record<string, string>
}

export interface PageBox {
  width: number
  height: number
  margin: { top: number; right: number; bottom: number; left: number }
  landscape: boolean
  background?: string
  spread: Spread
  first: boolean
  blank: boolean
  marginBoxes: PageMarginBox[]
}

export interface PageOptions {
  size?: 'A3' | 'A4' | 'A5' | 'Letter' | 'Legal' | [number, number]
  margin?:
    | number
    | { top?: number; right?: number; bottom?: number; left?: number }
  landscape?: boolean
}

const PT = 96 / 72

export function pageCssSize(
  size?:
    | 'A3'
    | 'A4'
    | 'A5'
    | 'Letter'
    | 'Legal'
    | { width: number; height: number },
  orientation?: 'portrait' | 'landscape'
): { width: number; height: number } {
  let width: number
  let height: number
  if (size && typeof size === 'object') {
    width = size.width * PT
    height = size.height * PT
  } else {
    const named = NAMED[String(size || 'a4').toLowerCase()] || NAMED.a4
    width = named[0]
    height = named[1]
  }
  const land = orientation === 'landscape'
  if (land && width < height) return { width: height, height: width }
  if (!land && width > height) return { width: height, height: width }
  return { width, height }
}

function parseLength(
  value: string,
  fontSize = 16,
  percentOf?: number
): number | undefined {
  const v = value.trim().toLowerCase()
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return
  if (v.endsWith('mm')) return n * MM
  if (v.endsWith('cm')) return n * 10 * MM
  if (v.endsWith('in')) return n * IN
  if (v.endsWith('pt')) return n * (96 / 72)
  if (v.endsWith('px') || /^-?[\d.]+$/.test(v)) return n
  if (v.endsWith('em')) return n * fontSize
  if (v.endsWith('%') && percentOf != null) return (n / 100) * percentOf
  if (v.endsWith('%')) return
  return
}

function parseSize(
  value: string | undefined,
  fallback: PageBox
): [number, number] {
  if (!value) return [fallback.width, fallback.height]
  const parts = value.trim().toLowerCase().split(/\s+/)
  if (parts[0] === 'auto') return [fallback.width, fallback.height]
  const named = NAMED[parts[0]]
  if (named) {
    const landscape = parts.includes('landscape')
    return landscape ? [named[1], named[0]] : named
  }
  if (parts.length >= 2) {
    const w = parseLength(parts[0])
    const h = parseLength(parts[1])
    if (w && h) return [w, h]
  }
  const one = parseLength(parts[0])
  if (one) return [one, one]
  return [fallback.width, fallback.height]
}

function parseMargin(
  decls: [string, string | unknown[], number][],
  fallback: PageBox['margin'],
  page?: { width: number; height: number }
) {
  const margin = { ...fallback }
  const map: Record<string, keyof typeof margin> = {
    'margin-top': 'top',
    'margin-right': 'right',
    'margin-bottom': 'bottom',
    'margin-left': 'left',
  }
  const axis = (key: keyof typeof margin) =>
    key === 'left' || key === 'right' ? page?.width : page?.height
  for (const [name, value] of decls) {
    if (typeof value !== 'string') continue
    const key = map[name]
    if (key) {
      const n = parseLength(value, 16, axis(key))
      if (n !== undefined) margin[key] = n
    }
    if (name === 'margin') {
      const parts = value
        .trim()
        .split(/\s+/)
        .map((p) => parseLength(p, 16, page?.width) ?? 0)
      const [t, r, b, l] = parts
      if (parts.length === 1) {
        margin.top = margin.right = margin.bottom = margin.left = t
      } else if (parts.length === 2) {
        margin.top = margin.bottom = t
        margin.right = margin.left = r
      } else if (parts.length === 3) {
        margin.top = t
        margin.right = margin.left = r
        margin.bottom = b
      } else if (parts.length >= 4) {
        margin.top = t
        margin.right = r
        margin.bottom = b
        margin.left = l
      }
    }
  }
  return margin
}

function declText(value: string | unknown[]): string | undefined {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return
  const parts: string[] = []
  for (const part of value) {
    if (typeof part === 'string') parts.push(part)
    else if (Array.isArray(part) && typeof part[1] === 'string')
      parts.push(part[1])
  }
  return parts.join(' ') || undefined
}

function parsePageBackground(
  decls: [string, string | unknown[], number][]
): string | undefined {
  let color: string | undefined
  for (const [name, value] of decls) {
    const raw = declText(value)
    if (!raw) continue
    const v = raw.trim()
    if (name === 'background-color') {
      if (v) color = v
    } else if (name === 'background') {
      const tokens = v.split(/\s+/)
      for (let i = tokens.length - 1; i >= 0; i--) {
        const t = tokens[i]
        if (
          t &&
          t !== 'none' &&
          t !== 'transparent' &&
          !t.includes('url(') &&
          !/^(repeat|scroll|border-box|padding-box|content-box|left|right|center|top|bottom)/i.test(
            t
          )
        ) {
          color = t
          break
        }
      }
    }
  }
  return color
}

function contentFromDecl(value: string | unknown[]): string {
  const raw = declText(value)
  return raw ? raw.replace(/^["']|["']$/g, '') : ''
}

function marginBoxesFrom(
  rule: PageRule,
  page: number,
  pages: number
): PageMarginBox[] {
  const boxes: PageMarginBox[] = []
  for (const box of rule.marginBoxes || []) {
    const style: Record<string, string> = {}
    let content = ''
    for (const [name, value] of box.declarations) {
      const text = declText(value as string | unknown[])
      if (!text) continue
      if (name === 'content') {
        content = text
          .replace(/counter\(\s*page\s*(?:,\s*([^)]+))?\)/gi, (_, fmt) =>
            formatPageNumber(page, String(fmt || 'decimal').trim())
          )
          .replace(/counter\(\s*pages\s*(?:,\s*([^)]+))?\)/gi, (_, fmt) =>
            formatPageNumber(pages, String(fmt || 'decimal').trim())
          )
          .replace(/^["']|["']$/g, '')
      } else style[name] = text
    }
    if (content) boxes.push({ name: box.name, content, style })
  }
  return boxes
}

export function defaultPageBox(options?: PageOptions): PageBox {
  let width = NAMED.a4[0]
  let height = NAMED.a4[1]
  let landscape = !!options?.landscape
  if (Array.isArray(options?.size)) {
    width = options.size[0]
    height = options.size[1]
  } else if (options?.size) {
    const named = NAMED[options.size.toLowerCase()]
    if (named) [width, height] = named
  }
  if (landscape && width < height) [width, height] = [height, width]
  const m = options?.margin
  const margin =
    typeof m === 'number'
      ? { top: m, right: m, bottom: m, left: m }
      : {
          top: m?.top ?? 0,
          right: m?.right ?? 0,
          bottom: m?.bottom ?? 0,
          left: m?.left ?? 0,
        }
  return {
    width,
    height,
    margin,
    landscape,
    spread: 'right',
    first: true,
    blank: false,
    marginBoxes: [],
  }
}

function matchOneSelector(
  sel: string,
  index: number,
  total: number,
  blank: boolean,
  rtl: boolean,
  pageType: string
) {
  const s = sel.replace(/\s+/g, '')
  if (!s) return true
  const m = s.match(/^([A-Za-z_-][\w-]*)?(:[A-Za-z-]+)*$/)
  if (!m) return false
  const type = m[1]
  if (type) {
    if (type.toLowerCase() === 'auto') return false
    if (type !== pageType) return false
  }
  const spread = spreadOf(index, rtl)
  const pseudos = s.slice(type ? type.length : 0).toLowerCase()
  if (pseudos.includes(':blank') && !blank) return false
  if (pseudos.includes(':first') && index !== 0) return false
  if (pseudos.includes(':left') && spread !== 'left') return false
  if (pseudos.includes(':right') && spread !== 'right') return false
  if (pseudos.includes(':last')) return false
  return true
}

function ruleMatches(
  prelude: string,
  index: number,
  total: number,
  blank: boolean,
  rtl: boolean,
  pageType = ''
) {
  const p = prelude.trim()
  if (!p) return true
  return p
    .split(',')
    .some((sel) =>
      matchOneSelector(sel.trim(), index, total, blank, rtl, pageType)
    )
}

export function resolvePageBox(
  index: number,
  total: number,
  options?: PageOptions,
  rules: PageRule[] = pageRules,
  rtl = false,
  blank = false,
  pageType = ''
): PageBox {
  const base = defaultPageBox(options)
  base.spread = spreadOf(index, rtl)
  base.first = index === 0
  base.blank = blank
  const apply = (rule: PageRule) => {
    const decls = rule.declarations as [string, string | unknown[], number][]
    const sizeDecl = decls.find((d) => d[0] === 'size')
    if (sizeDecl && typeof sizeDecl[1] === 'string') {
      const [w, h] = parseSize(sizeDecl[1], base)
      base.width = w
      base.height = h
    }
    Object.assign(base.margin, parseMargin(decls, base.margin, base))
    const bg = parsePageBackground(decls)
    if (bg) base.background = bg
    const boxes = marginBoxesFrom(rule, index + 1, total)
    if (boxes.length) base.marginBoxes = boxes
  }
  for (const rule of rules) {
    if (ruleMatches(rule.prelude, index, total, blank, rtl, pageType))
      apply(rule)
  }
  return base
}

export function contentBox(page: PageBox) {
  return {
    width: Math.max(0, page.width - page.margin.left - page.margin.right),
    height: Math.max(0, page.height - page.margin.top - page.margin.bottom),
  }
}

/** css-page-3 §6.2 default text-align / vertical-align for margin boxes. */
const MARGIN_ALIGN: Record<
  string,
  { anchor: string; v: 'top' | 'middle' | 'bottom' }
> = {
  'top-left-corner': { anchor: 'end', v: 'middle' },
  'top-left': { anchor: 'start', v: 'middle' },
  'top-center': { anchor: 'middle', v: 'middle' },
  'top-right': { anchor: 'end', v: 'middle' },
  'top-right-corner': { anchor: 'start', v: 'middle' },
  'bottom-left-corner': { anchor: 'end', v: 'middle' },
  'bottom-left': { anchor: 'start', v: 'middle' },
  'bottom-center': { anchor: 'middle', v: 'middle' },
  'bottom-right': { anchor: 'end', v: 'middle' },
  'bottom-right-corner': { anchor: 'start', v: 'middle' },
  'left-top': { anchor: 'middle', v: 'top' },
  'left-middle': { anchor: 'middle', v: 'middle' },
  'left-bottom': { anchor: 'middle', v: 'bottom' },
  'right-top': { anchor: 'middle', v: 'top' },
  'right-middle': { anchor: 'middle', v: 'middle' },
  'right-bottom': { anchor: 'middle', v: 'bottom' },
}

/** css-page-3 §5.3.2: leftover inline size goes to generated boxes. */
function variableTrack(
  present: [boolean, boolean, boolean],
  available: number
): [number, number, number] {
  const n = present.filter(Boolean).length
  if (n === 0) return [0, 0, 0]
  if (n === 1) {
    const w = available
    return [present[0] ? w : 0, present[1] ? w : 0, present[2] ? w : 0]
  }
  if (n === 2) {
    const w = available / 2
    return [present[0] ? w : 0, present[1] ? w : 0, present[2] ? w : 0]
  }
  const t = available / 3
  return [t, t, t]
}

function marginBoxRect(
  name: string,
  page: PageBox,
  contentWidth: number,
  contentHeight: number,
  generated: Set<string>
) {
  const ml = page.margin.left
  const mr = page.margin.right
  const mt = page.margin.top
  const mb = page.margin.bottom
  const w = page.width
  const h = page.height
  const cx = ml + contentWidth / 2
  const cy = mt + contentHeight / 2
  const [topL, topC, topR] = variableTrack(
    [
      generated.has('top-left'),
      generated.has('top-center'),
      generated.has('top-right'),
    ],
    contentWidth
  )
  const [botL, botC, botR] = variableTrack(
    [
      generated.has('bottom-left'),
      generated.has('bottom-center'),
      generated.has('bottom-right'),
    ],
    contentWidth
  )
  const thirdH = contentHeight / 3
  switch (name) {
    case 'top-left-corner':
      return { x: 0, y: 0, w: ml, h: mt }
    case 'top-left':
      return { x: ml, y: 0, w: topL, h: mt }
    case 'top-center':
      return { x: ml + topL, y: 0, w: topC, h: mt }
    case 'top-right':
      return { x: ml + topL + topC, y: 0, w: topR, h: mt }
    case 'top-right-corner':
      return { x: w - mr, y: 0, w: mr, h: mt }
    case 'bottom-left-corner':
      return { x: 0, y: h - mb, w: ml, h: mb }
    case 'bottom-left':
      return { x: ml, y: h - mb, w: botL, h: mb }
    case 'bottom-center':
      return { x: ml + botL, y: h - mb, w: botC, h: mb }
    case 'bottom-right':
      return { x: ml + botL + botC, y: h - mb, w: botR, h: mb }
    case 'bottom-right-corner':
      return { x: w - mr, y: h - mb, w: mr, h: mb }
    case 'left-top':
      return { x: 0, y: mt, w: ml, h: thirdH }
    case 'left-middle':
      return { x: 0, y: mt + thirdH, w: ml, h: thirdH }
    case 'left-bottom':
      return { x: 0, y: mt + 2 * thirdH, w: ml, h: thirdH }
    case 'right-top':
      return { x: w - mr, y: mt, w: mr, h: thirdH }
    case 'right-middle':
      return { x: w - mr, y: mt + thirdH, w: mr, h: thirdH }
    case 'right-bottom':
      return { x: w - mr, y: mt + 2 * thirdH, w: mr, h: thirdH }
    default:
      return { x: cx, y: cy, w: 0, h: 0 }
  }
}

/** Paint @page margin-box content in the page margin area. */
export function marginBoxSvg(
  page: PageBox,
  contentWidth: number,
  contentHeight: number
): string {
  const parts: string[] = []
  const generated = new Set(page.marginBoxes.map((b) => b.name))
  for (const box of page.marginBoxes) {
    const fill = box.style.color || '#000'
    const size = parseLength(box.style['font-size'] || '12px') || 12
    const text = escapeXml(box.content)
    const rect = marginBoxRect(
      box.name,
      page,
      contentWidth,
      contentHeight,
      generated
    )
    const align = MARGIN_ALIGN[box.name] || { anchor: 'middle', v: 'middle' }
    const ta = (box.style['text-align'] || '').toLowerCase()
    const va = (box.style['vertical-align'] || '').toLowerCase()
    const anchor =
      ta === 'left' || ta === 'start'
        ? 'start'
        : ta === 'right' || ta === 'end'
        ? 'end'
        : ta === 'center'
        ? 'middle'
        : align.anchor
    const v =
      va === 'top'
        ? 'top'
        : va === 'bottom'
        ? 'bottom'
        : va === 'middle'
        ? 'middle'
        : align.v
    const x =
      anchor === 'start'
        ? rect.x
        : anchor === 'end'
        ? rect.x + rect.w
        : rect.x + rect.w / 2
    const y =
      v === 'top'
        ? rect.y + size
        : v === 'bottom'
        ? rect.y + rect.h - 2
        : rect.y + rect.h / 2 + size / 3
    parts.push(
      `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${fill}">${text}</text>`
    )
  }
  return parts.join('')
}

function escapeXml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
