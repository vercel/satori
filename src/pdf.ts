/**
 * Paged HTML/CSS to PDF.
 */

import { isValidElement, type ReactNode } from 'react'
import {
  render as satori,
  lastLayoutRoot,
  lastDisplayList,
  type SatoriOptions,
} from './satori.js'
import { projectPlane } from './experimental/perspective.js'
import type { SatoriNode } from './layout.js'
import {
  media,
  pageRules as collectedPageRules,
  pdfSlots,
} from './handler/stylesheet.js'
import {
  contentBox,
  defaultPageBox,
  marginBoxSvg,
  resolvePageBox,
  type PageOptions,
} from './pagination/page.js'
import {
  fragmentTree,
  applyFragmentationLayout,
  type WrapDiagnostic,
} from './pagination/fragment.js'
import {
  isAbsolutelyPositioned,
  type LayoutNode,
} from './layout-engine/index.js'
import { writePdf, type PdfDestination } from './pdf/write.js'
import svg from './builder/svg.js'
import { Document } from './pdf/components.js'

export type { WrapDiagnostic, PageOptions }
export { writePdf } from './pdf/write.js'
export type { PdfDestination, PdfWriteSink } from './pdf/write.js'
export {
  Document,
  Page,
  PageBreak,
  Keep,
  View,
  Text,
  Link,
  Image,
  PageNumber,
  TotalPages,
  PageReference,
} from './pdf/components.js'

export interface PdfOptions extends Omit<SatoriOptions, 'width' | 'height'> {
  width?: number
  height?: number
  page?: PageOptions
  meta?: { title?: string; author?: string; lang?: string; creationDate?: Date }
  ua?: boolean
  standard?: Array<'pdf-ua-1' | 'pdf-a-2u' | 'pdf-a-2a' | 'pdf-a-3a'>
  password?: {
    user?: string
    owner?: string
    permissions?: {
      print?: boolean
      modify?: boolean
      copy?: boolean
      annotate?: boolean
      fillForms?: boolean
      extractForAccessibility?: boolean
      assemble?: boolean
      printHighQuality?: boolean
    }
  }
  maxPages?: number
  /**
   * Skip blank sheets for `break-before: left|right|recto|verso`.
   * Default false (css-break-3 spread pages). Set true to omit blanks.
   */
  skipBlank?: boolean
  signal?: AbortSignal
  image?: { compress?: boolean; level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }
  outline?: boolean
  /** Stroke page/content/pad boxes and in-flow layout rects on each page SVG. */
  debugRects?: boolean
  /**
   * Write PDF objects as they are produced. Omit to get a `Uint8Array`.
   * Layout still holds the document SVG; this only avoids buffering the file.
   */
  destination?: PdfDestination
}

function wantDebug(options: PdfOptions) {
  return !!(options.debug || options.debugRects)
}

export interface PaginatedPage {
  svg: string
  width: number
  height: number
  blank?: boolean
  start?: number
  end?: number
  textRuns?: {
    x: number
    y: number
    size: number
    str: string
    width?: number
  }[]
}

export interface PaginateResult {
  pages: PaginatedPage[]
  diagnostics: WrapDiagnostic[]
  nodes: SatoriNode[]
}

function contentBottom(node: LayoutNode): number {
  if (isAbsolutelyPositioned(node.style.position)) return 0
  const oy = node.style.overflowY
  const clip =
    oy === 'hidden' || oy === 'clip' || oy === 'scroll' || oy === 'auto'
  let m = node.layout.top + node.layout.height
  if (clip) return m
  for (const child of node.children) m = Math.max(m, contentBottom(child))
  return m
}

function opaqueFill(color: unknown) {
  return typeof color === 'string' &&
    color !== 'transparent' &&
    color !== 'rgba(0, 0, 0, 0)'
    ? color
    : undefined
}

function pageFill(pageBackground: string | undefined): {
  color: string | undefined
  bottom: number
} {
  if (
    !pageBackground ||
    pageBackground === 'transparent' ||
    pageBackground === 'none'
  )
    return { color: undefined, bottom: Infinity }
  return { color: opaqueFill(pageBackground), bottom: Infinity }
}

function overlayRuns(
  runs: {
    x: number
    y: number
    size: number
    str: string
    width?: number
    select?: boolean
    matrix?: [number, number, number, number, number, number]
  }[],
  slice: {
    start: number
    end: number
    header?: { y: number; height: number }
    footer?: { y: number; height: number }
    topPad?: number
    bottomPad?: number
  },
  mx: number,
  my: number,
  contentHeight: number,
  contentWidth: number
) {
  const hh = slice.header && slice.header.height > 0.5 ? slice.header.height : 0
  const fh = slice.footer && slice.footer.height > 0.5 ? slice.footer.height : 0
  const viewH = Math.max(1, slice.end - slice.start)
  const out: typeof runs = []
  for (const r of runs) {
    const inHead =
      hh &&
      slice.header &&
      r.y >= slice.header.y &&
      r.y < slice.header.y + slice.header.height
    const inFoot =
      fh &&
      slice.footer &&
      r.y >= slice.footer.y &&
      r.y < slice.footer.y + slice.footer.height
    const inSlice = r.y >= slice.start - 0.01 && r.y < slice.start + viewH
    if (inHead) {
      out.push({ ...r, x: r.x + mx, y: my + (r.y - slice.header!.y) })
      continue
    }
    if (
      inFoot &&
      !(
        slice.footer!.y + 0.01 >= slice.start &&
        slice.footer!.y < slice.start + viewH
      )
    ) {
      out.push({
        ...r,
        x: r.x + mx,
        y: my + contentHeight - fh + (r.y - slice.footer!.y),
      })
      continue
    }
    if (inSlice) {
      out.push({
        ...r,
        x: r.x + mx,
        y: my + hh + (r.y - slice.start),
      })
    }
  }
  void contentWidth
  return out
}

function pageSvg(
  full: string,
  slice: {
    start: number
    end: number
    header?: { y: number; height: number }
    footer?: { y: number; height: number }
    topPad?: number
    bottomPad?: number
  },
  pageWidth: number,
  pageHeight: number,
  mx: number,
  my: number,
  contentWidth: number,
  contentHeight: number,
  _exclusiveEnd = false,
  fill: string | undefined = '#fff',
  fillBottom = Infinity,
  sheetFill = '#fff',
  debugRoot?: LayoutNode | null
) {
  const inner = full.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const innerW = Math.max(1, contentWidth)
  const hh = slice.header && slice.header.height > 0.5 ? slice.header.height : 0
  const fh = slice.footer && slice.footer.height > 0.5 ? slice.footer.height : 0
  const viewH = Math.max(1, slice.end - slice.start)
  let layoutMarks = ''
  if (debugRoot) {
    const marks: string[] = []
    const walk = (n: LayoutNode, absX: number, absY: number) => {
      const x = absX + n.layout.left
      const y = absY + n.layout.top
      const w = n.layout.width
      const hgt = n.layout.height
      const vis = y < slice.start + viewH && y + hgt > slice.start
      const m = n.layout.margin
      if (
        vis &&
        m &&
        (m.top > 0.5 || m.bottom > 0.5 || m.left > 0.5 || m.right > 0.5)
      ) {
        marks.push(
          `<rect x="${x - m.left}" y="${y - m.top}" width="${
            w + m.left + m.right
          }" height="${
            hgt + m.top + m.bottom
          }" fill="none" stroke="#ea580c" stroke-width="1" stroke-dasharray="4 2"/>`
        )
      }
      if (vis) {
        marks.push(
          `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" fill="none" stroke="#2563eb" stroke-width="0.7"/>`
        )
      }
      for (const c of n.children) walk(c, x, y)
    }
    walk(debugRoot, 0, 0)
    layoutMarks = marks.join('')
  }
  const paintStart = slice.start
  const bodyH = Math.max(1, contentHeight - hh - fh)
  const paintH = Math.max(1, viewH)
  const body = `<svg x="0" y="${hh}" width="${innerW}" height="${paintH}" viewBox="0 ${paintStart} ${innerW} ${paintH}" preserveAspectRatio="none" overflow="hidden">${inner}${layoutMarks}</svg>`
  const head =
    hh && slice.header
      ? `<svg x="0" y="0" width="${innerW}" height="${hh}" viewBox="0 ${slice.header.y} ${innerW} ${hh}" overflow="hidden">${inner}</svg>`
      : ''
  const inBody =
    slice.footer &&
    slice.footer.y + 0.01 >= slice.start &&
    slice.footer.y < slice.start + viewH
  const foot =
    fh && slice.footer && !inBody
      ? `<svg x="0" y="${
          contentHeight - fh
        }" width="${innerW}" height="${fh}" viewBox="0 ${
          slice.footer.y
        } ${innerW} ${fh}" overflow="hidden">${inner}</svg>`
      : ''
  const padFill = ''
  const remain = Number.isFinite(fillBottom)
    ? fillBottom - slice.start
    : contentHeight
  const fillH = Math.min(contentHeight, Math.max(0, remain))
  const boxFill =
    fill && fill !== 'none' && fillH > 0.5
      ? `<rect width="${innerW}" height="${fillH}" fill="${fill}"/>`
      : ''
  let debug = ''
  if (debugRoot) {
    debug = `<rect width="${innerW}" height="${contentHeight}" fill="none" stroke="#22c55e" stroke-width="2"/>`
  }
  const pageBand = debugRoot
    ? `<rect width="${pageWidth}" height="${pageHeight}" fill="none" stroke="#a855f7" stroke-width="2"/>` +
      (my > 0.5
        ? `<rect width="${pageWidth}" height="${my}" fill="rgba(168,85,247,0.25)"/>`
        : '') +
      (pageHeight - my - contentHeight > 0.5
        ? `<rect y="${
            my + contentHeight
          }" width="${pageWidth}" height="${Math.max(
            0,
            pageHeight - my - contentHeight
          )}" fill="rgba(168,85,247,0.25)"/>`
        : '') +
      (mx > 0.5
        ? `<rect width="${mx}" height="${pageHeight}" fill="rgba(168,85,247,0.25)"/>`
        : '') +
      (pageWidth - mx - contentWidth > 0.5
        ? `<rect x="${mx + contentWidth}" width="${Math.max(
            0,
            pageWidth - mx - contentWidth
          )}" height="${pageHeight}" fill="rgba(168,85,247,0.25)"/>`
        : '') +
      `<text x="${mx + 4}" y="${Math.max(
        12,
        my - 4
      )}" font-size="9" fill="#7e22ce">@page margin ${mx.toFixed(
        0
      )}/${my.toFixed(0)}</text>`
    : ''
  return svg({
    width: pageWidth,
    height: pageHeight,
    content:
      `<rect width="${pageWidth}" height="${pageHeight}" fill="${sheetFill}"/>${pageBand}` +
      `<g transform="translate(${mx} ${my})">${boxFill}${padFill}${head}${body}${foot}${debug}</g>`,
  })
}

function documentProps(
  element: ReactNode,
  depth = 0
): Record<string, any> | undefined {
  if (depth > 12 || element == null || typeof element !== 'object') return
  if (Array.isArray(element)) {
    for (const child of element) {
      const found = documentProps(child, depth + 1)
      if (found) return found
    }
    return
  }
  if (!isValidElement(element)) return
  const props = element.props as Record<string, any>
  if (
    element.type === Document ||
    props.password ||
    props['data-satori-document'] != null
  ) {
    return props
  }
  return documentProps(props.children, depth + 1)
}

function pageOwner(nodes: SatoriNode[], y: number) {
  const pages = nodes.filter((n) => n.props && 'data-satori-page' in n.props)
  const started = pages.filter((p) => p.top <= y + 0.01)
  return started.sort((a, b) => a.top - b.top).at(-1) ?? pages[0]
}

function withPageNode(
  box: ReturnType<typeof resolvePageBox>,
  node: SatoriNode | undefined
) {
  if (!node?.props) return box
  const width = Number(node.props['data-page-width'])
  const height = Number(node.props['data-page-height'])
  const style = node.props.style as { backgroundColor?: string } | undefined
  const fill = opaqueFill(style?.backgroundColor)
  let next = box
  if (width > 0 && height > 0) next = { ...next, width, height }
  if (fill) next = { ...next, background: fill }
  return next
}

export async function paginate(
  element: ReactNode,
  options: PdfOptions
): Promise<PaginateResult> {
  if (options.signal?.aborted)
    throw Object.assign(new Error('ABORTED'), { code: 'ABORTED' })
  media.type = 'print'
  pdfSlots.page = 1
  pdfSlots.pages = 1
  pdfSlots.sectionPages = 1
  pdfSlots.refs = {}
  const skipBlank = options.skipBlank === true
  const nodes: SatoriNode[] = []
  const page0 = defaultPageBox(options.page)
  const box0 = contentBox(page0)
  let width = options.width ?? box0.width
  const prev = options.onNodeDetected
  const detect = (n: SatoriNode) => {
    nodes.push(n)
    prev?.(n)
  }
  try {
    let pageH = contentBox(page0).height
    const run = (layoutWidth: number, height: number | undefined) =>
      satori(
        element,
        {
          ...options,
          width: layoutWidth,
          height,
          viewportWidth: layoutWidth,
          viewportHeight: pageH,
          fragmentHeight: pageH,
          fonts: options.fonts,
          onNodeDetected: detect,
          afterLayout: (layoutRoot) => {
            applyFragmentationLayout(
              layoutRoot,
              pageH || 1,
              'page',
              layoutRoot.style.direction === 'rtl',
              skipBlank
            )
            return false
          },
        } as SatoriOptions,
        { projectPlane }
      )
    // Probe @page, then layout with that content box as `vh` and fragmentainer.
    let full = await run(width, undefined)
    let root = lastLayoutRoot
    if (!root) throw new Error('Layout failed')
    let pageCss = collectedPageRules.slice()
    const rtl = root.style.direction === 'rtl'
    const first = resolvePageBox(0, 1, options.page, pageCss, rtl)
    const content = contentBox(first)
    if (content.height > 0) pageH = content.height
    if (content.width > 0) width = content.width
    nodes.length = 0
    full = await run(width, undefined)
    root = lastLayoutRoot
    if (!root) throw new Error('Layout failed')
    pageCss = collectedPageRules.slice()
    let needed = contentBottom(root)
    const minH = content.height || 0
    const layoutH = Math.max(needed, minH, 1)
    if (Math.abs(root.layout.height - layoutH) > 0.5) {
      nodes.length = 0
      full = await run(width, layoutH)
      root = lastLayoutRoot
      if (!root) throw new Error('Layout failed')
      pageCss = collectedPageRules.slice()
      needed = Math.max(contentBottom(root), layoutH)
    }
    const maxPages = options.maxPages ?? 100000
    const { slices, diagnostics } = fragmentTree(
      root,
      pageH || content.height || root.layout.height || 1,
      maxPages,
      'page',
      skipBlank
    )
    const textRunsOf = (start = 0, end = Infinity) =>
      (lastDisplayList?.opsIn(start, end) || [])
        .filter((o): o is Extract<typeof o, { t: 'text' }> => o.t === 'text')
        .map((o) => {
          const m = o.matrix
          return {
            x: m ? m[0] * o.x + m[2] * o.y + m[4] : o.x,
            y: m ? m[1] * o.x + m[3] * o.y + m[5] : o.y,
            size: o.size,
            str: o.str,
            width: o.width,
            select: o.select,
            matrix: m,
          }
        })
    type Packed = {
      full: string
      slices: typeof slices
      textRuns: ReturnType<typeof textRunsOf>
      root: LayoutNode
    }
    const packedAt = new Map<string, Packed>()
    packedAt.set(`${Math.round(width)}:${Math.round(content.height)}`, {
      full,
      slices,
      textRuns: textRunsOf(),
      root,
    })
    const docHeight = Math.max(needed, options.height ?? 0)
    const hasSlots = nodes.some((n) => n.props?.['data-satori-pdf'])
    if (hasSlots) packedAt.clear()
    pdfSlots.pages = slices.length
    pdfSlots.sectionPages = slices.length
    const pageOfY = (y: number) => {
      for (let i = 0; i < slices.length; i++) {
        if (y + 0.01 >= slices[i].start && y < slices[i].end - 0.01)
          return i + 1
      }
      return slices.length
    }
    for (const n of nodes) {
      const id = n.props?.id
      if (id) pdfSlots.refs[String(id)] = pageOfY(n.top)
    }
    const pages = []
    for (let i = 0; i < slices.length; i++) {
      const owner = pageOwner(nodes, slices[i].start)
      const page = withPageNode(
        resolvePageBox(
          i,
          slices.length,
          options.page,
          pageCss,
          rtl,
          !!slices[i].blank,
          slices[i].pageType || ''
        ),
        owner
      )
      const c = contentBox(page)
      pdfSlots.page = i + 1
      const pageNodes = nodes.filter(
        (n) => n.props && 'data-satori-page' in n.props
      )
      const slot = nodes.find(
        (n) => n.props?.['data-satori-pdf'] === 'total-pages'
      )
      if (
        slot &&
        slot.props?.['data-scope'] === 'section' &&
        pageNodes.length
      ) {
        const sectionOwner = pageNodes.find(
          (p) => slot.top >= p.top && slot.top < p.top + p.height
        )
        if (sectionOwner) {
          pdfSlots.sectionPages = slices.filter(
            (s) =>
              s.start < sectionOwner.top + sectionOwner.height &&
              s.end > sectionOwner.top
          ).length
        }
      }
      const layoutW = owner ? width : c.width
      const page1H = content.height
      const key = `${Math.round(layoutW)}:${Math.round(page1H)}${
        hasSlots ? `:${i}` : ''
      }`
      let packed = packedAt.get(key)
      if (!packed) {
        const keepNodes = nodes.slice()
        nodes.length = 0
        const next = await run(layoutW, docHeight)
        const nextRoot = lastLayoutRoot
        if (!nextRoot) throw new Error('Layout failed')
        pageCss = collectedPageRules.slice()
        if (!hasSlots) {
          keepNodes.length = 0
        } else {
          nodes.length = 0
          nodes.push(...keepNodes)
        }
        packed = {
          full: next,
          slices: fragmentTree(
            nextRoot,
            pageH || page1H || nextRoot.layout.height || 1,
            maxPages,
            'page',
            skipBlank
          ).slices,
          textRuns: textRunsOf(),
          root: nextRoot,
        }
        packedAt.set(key, packed)
      }
      const slice = packed.slices[i] ?? slices[i]
      const fill = pageFill(page.background)
      const marks = marginBoxSvg(page, c.width, c.height)
      pages.push({
        svg: slice.blank
          ? svg({
              width: page.width,
              height: page.height,
              content:
                `<rect width="${page.width}" height="${page.height}" fill="${
                  fill.color ?? 'none'
                }"/>` + marks,
            })
          : pageSvg(
              packed.full,
              slice,
              page.width,
              page.height,
              page.margin.left,
              page.margin.top,
              c.width,
              c.height,
              slice.exclusiveEnd,
              fill.color ?? 'none',
              fill.bottom,
              fill.color ?? 'none',
              wantDebug(options) ? packed.root : null
            ).replace(/<\/svg>\s*$/, `${marks}</svg>`),
        width: page.width,
        height: page.height,
        blank: slice.blank,
        start: slice.start,
        end: slice.end,
        originX: 0,
        originY: 0,
        textRuns: overlayRuns(
          packed.textRuns,
          slice,
          page.margin.left,
          page.margin.top,
          c.height,
          c.width
        ),
      })
    }
    return { pages, diagnostics, nodes }
  } finally {
    media.type = 'screen'
  }
}

export async function pdf(
  element: ReactNode,
  options: PdfOptions & { destination: PdfDestination }
): Promise<void>
export async function pdf(
  element: ReactNode,
  options: PdfOptions
): Promise<Uint8Array>
export async function pdf(
  element: ReactNode,
  options: PdfOptions
): Promise<Uint8Array | void> {
  const ua = options.ua !== false || !!options.standard?.includes('pdf-ua-1')
  const doc = documentProps(element)
  const creation =
    doc?.creationDate == null
      ? undefined
      : doc.creationDate instanceof Date
      ? doc.creationDate
      : new Date(doc.creationDate)
  const meta = {
    title: options.meta?.title ?? doc?.title,
    author: options.meta?.author ?? doc?.author,
    lang: options.meta?.lang ?? doc?.lang,
    creationDate: options.meta?.creationDate ?? creation,
  }
  const outline = options.outline !== false && doc?.outline !== false
  const { pages, diagnostics, nodes } = await paginate(element, options)
  return writePdf({
    pages,
    meta,
    ua,
    standard: options.standard,
    password: options.password ?? doc?.password,
    nodes,
    diagnostics,
    fonts: options.fonts,
    image: options.image,
    outline,
    destination: options.destination,
  })
}
