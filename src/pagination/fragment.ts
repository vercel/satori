/**
 * CSS Fragmentation: pack in-flow boxes into page or column fragmentainers.
 * @see https://www.w3.org/TR/css-break-3/
 */

import {
  isAbsolutelyPositioned,
  type BreakValue,
  type LayoutNode,
} from '../layout-engine/index.js'

export type FragmentainerKind = 'page' | 'column'

export type WrapReason =
  | 'KEEP_WITH_NEXT'
  | 'KEEP_TOGETHER'
  | 'KEEP_TOGETHER_TOO_TALL'
  | 'WIDOWS_ORPHANS'
  | 'DOES_NOT_FIT'
  | 'FORCED_OVERSIZE'
  | 'BLANK_PAGE'

export interface WrapDiagnostic {
  pageIndex: number
  reason: WrapReason
  path: string
}

export interface PageSlice {
  start: number
  end: number
  width: number
  height: number
  blank?: boolean
  cloneDecoration?: boolean
  topPad?: number
  bottomPad?: number
  exclusiveEnd?: boolean
  pageType?: string
  header?: { y: number; height: number; until?: number }
  footer?: { y: number; height: number; until?: number }
}

export type Spread = 'left' | 'right'

/** LTR: first page is a right page. RTL: first page is a left page. */
export function spreadOf(index: number, rtl = false): Spread {
  const even = index % 2 === 0
  if (rtl) return even ? 'left' : 'right'
  return even ? 'right' : 'left'
}

function clipsBlockOverflow(node: LayoutNode) {
  const oy = node.style.overflowY
  return oy === 'hidden' || oy === 'clip' || oy === 'scroll' || oy === 'auto'
}

/** css-break-3: page values apply in a paginated context, including nested columns. */
function forced(
  value: BreakValue | undefined,
  kind: FragmentainerKind,
  paginated = kind === 'page'
) {
  if (value === 'always') return true
  if (value === 'column') return kind === 'column'
  if (
    value === 'page' ||
    value === 'left' ||
    value === 'right' ||
    value === 'recto' ||
    value === 'verso'
  )
    return paginated
  return false
}

function avoid(value: string | undefined, kind: FragmentainerKind) {
  if (value === 'avoid') return true
  if (kind === 'column') return value === 'avoid-column'
  return value === 'avoid-page'
}

/** css-break-3: left/right/recto/verso force the next page onto that spread. */
function wantSpread(
  value: BreakValue | undefined,
  rtl: boolean
): Spread | undefined {
  if (value === 'left') return 'left'
  if (value === 'right') return 'right'
  if (value === 'recto') return rtl ? 'left' : 'right'
  if (value === 'verso') return rtl ? 'right' : 'left'
}

function usedPageName(node: LayoutNode | null | undefined): string {
  let n = node
  while (n) {
    const p = n.fragmentation?.page
    if (p && p !== 'auto') return p
    n = n.parent
  }
  return ''
}

function startPageValue(node: LayoutNode): string {
  const kids = flowChildren(node)
  if (kids.length && isBlockContainer(kids[0])) return startPageValue(kids[0])
  return usedPageName(node)
}

function endPageValue(node: LayoutNode): string {
  const kids = flowChildren(node)
  const last = kids[kids.length - 1]
  if (last && isBlockContainer(last)) return endPageValue(last)
  return usedPageName(node)
}

/** Class B: block container that establishes an IFC (children are not block boxes). */
function isLineContainer(node: LayoutNode) {
  if (node.table?.kind) return false
  const d = node.style.display
  if (d === 'flex' || d === 'grid') return false
  return fragmentableKids(node).length === 0
}

function inheritedOrphans(node: LayoutNode) {
  let n: LayoutNode | null = node
  while (n) {
    const v = n.fragmentation?.orphans
    if (typeof v === 'number') return v
    n = n.parent
  }
  return 2
}

function inheritedWidows(node: LayoutNode) {
  let n: LayoutNode | null = node
  while (n) {
    const v = n.fragmentation?.widows
    if (typeof v === 'number') return v
    n = n.parent
  }
  return 2
}

function lineBoxesOf(node: LayoutNode): { top: number; height: number }[] {
  if (node.lineBoxes?.length) return node.lineBoxes
  const heights = node.fragmentation?.lineBoxHeights
  if (heights?.length) {
    const tops = node.fragmentation?.lineBoxTops
    let y = 0
    return heights.map((height, i) => {
      const top = tops?.[i] ?? y
      y = top + height
      return { top, height }
    })
  }
  const out: { top: number; height: number }[] = []
  for (const child of flowChildren(node)) {
    const origin = child.layout.top
    for (const box of lineBoxesOf(child)) {
      out.push({ top: origin + box.top, height: box.height })
    }
  }
  return out
}

function cannotBreakLines(
  node: LayoutNode,
  top: number,
  height: number,
  limit: number
) {
  const boxes = lineBoxesOf(node)
  const orphans = inheritedOrphans(node)
  const widows = inheritedWidows(node)
  const room = limit - top
  if (!boxes.length) return false
  let acc = 0
  let fit = 0
  for (const box of boxes) {
    if (acc + box.height <= room + 0.01) {
      fit++
      acc += box.height
    } else break
  }
  if (fit >= boxes.length) return false
  return fit < orphans || boxes.length - fit < widows
}

function snapLineY(
  node: LayoutNode,
  top: number,
  height: number,
  limit: number
) {
  const boxes = lineBoxesOf(node)
  const orphans = inheritedOrphans(node)
  const widows = inheritedWidows(node)
  if (!boxes.length) return undefined
  let n = 0
  let acc = 0
  const room = limit - top
  for (const box of boxes) {
    if (acc + box.height > room + 0.01) break
    acc += box.height
    n++
  }
  n = Math.min(n, boxes.length - widows)
  if (n < orphans) return undefined
  let cut = top
  for (let i = 0; i < n; i++) cut += boxes[i].height
  return cut
}

function inFlow(node: LayoutNode) {
  if (
    node.style.display === 'none' ||
    isAbsolutelyPositioned(node.style.position)
  )
    return false
  const f = node.style.float
  return !f || f === 'none'
}

export function flowChildren(node: LayoutNode): LayoutNode[] {
  const out: LayoutNode[] = []
  for (const child of node.children) {
    if (child.style.display === 'contents') out.push(...flowChildren(child))
    else if (inFlow(child)) out.push(child)
  }
  return out
}

function isBlockContainer(node: LayoutNode) {
  const d = String(
    (node.style as { __innerDisplay?: string }).__innerDisplay ||
      node.style.display ||
      'block'
  )
  if (d === 'inline' || d === 'contents' || d === 'none') return false
  return (
    d === 'block' ||
    d === 'flex' ||
    d === 'grid' ||
    d === 'flow-root' ||
    d === 'list-item' ||
    node.table?.kind === 'cell' ||
    node.table?.kind === 'table'
  )
}

function docTop(node: LayoutNode) {
  let t = 0
  let p: LayoutNode | null = node
  while (p) {
    t += p.layout.top
    p = p.parent
  }
  return t
}

function tableRowFragments(table: LayoutNode): LayoutNode[] {
  if (table.table?.kind !== 'table') return []
  const rows: LayoutNode[] = []
  const tableUntil = docTop(table) + table.layout.height
  let headerBand: { y: number; height: number; until?: number } | undefined
  let footerBand: { y: number; height: number; until?: number } | undefined
  const measure = (node: LayoutNode, group: 'header' | 'body' | 'footer') => {
    const kind = node.table?.kind
    if (kind === 'header-group') {
      for (const child of node.children) measure(child, 'header')
      return
    }
    if (kind === 'footer-group') {
      for (const child of node.children) measure(child, 'footer')
      return
    }
    if (kind === 'row-group') {
      for (const child of node.children) measure(child, 'body')
      return
    }
    if (kind === 'row') {
      const cells = node.children.filter((c) => c.table?.kind === 'cell')
      if (!cells.length) return
      const top = Math.min(...cells.map((c) => docTop(c)))
      const bot = Math.max(...cells.map((c) => docTop(c) + c.layout.height))
      const height = Math.max(0, bot - top)
      if (group === 'header')
        headerBand = {
          y: top,
          height,
          until: tableUntil,
        }
      if (group === 'footer') footerBand = { y: top, height, until: tableUntil }
      return
    }
    for (const child of node.children) measure(child, group)
  }
  measure(table, 'body')
  const walk = (node: LayoutNode, group: 'header' | 'body' | 'footer') => {
    const kind = node.table?.kind
    if (kind === 'header-group') {
      for (const child of node.children) walk(child, 'header')
      return
    }
    if (kind === 'footer-group') {
      for (const child of node.children) walk(child, 'footer')
      return
    }
    if (kind === 'row-group') {
      for (const child of node.children) walk(child, 'body')
      return
    }
    if (kind === 'row') {
      const cells = node.children.filter((c) => c.table?.kind === 'cell')
      if (!cells.length) return
      if (group !== 'body') return
      const extra = node as LayoutNode & {
        repeatHeader?: { y: number; height: number; until?: number }
        repeatFooter?: { y: number; height: number; until?: number }
      }
      extra.repeatHeader =
        headerBand && headerBand.height > 0.5 ? headerBand : undefined
      extra.repeatFooter =
        footerBand && footerBand.height > 0.5 ? footerBand : undefined
      rows.push(node)
      return
    }
    for (const child of node.children) walk(child, group)
  }
  walk(table, 'body')
  return rows
}

function fragmentableKids(node: LayoutNode) {
  if (node.table?.kind === 'table') return tableRowFragments(node)
  if (node.table?.kind === 'row' || node.table?.kind === 'cell') return []
  return flowChildren(node).filter(isBlockContainer)
}

function rowPaintBox(row: LayoutNode) {
  const cells = row.children.filter((c) => c.table?.kind === 'cell')
  if (!cells.length) {
    return { top: docTop(row), height: Math.max(row.layout.height, 0) }
  }
  const top = Math.min(...cells.map((c) => docTop(c)))
  const bot = Math.max(...cells.map((c) => docTop(c) + c.layout.height))
  return { top, height: Math.max(0, bot - top) }
}

function marginEdge(node: LayoutNode, edge: 'top' | 'bottom') {
  const fromLayout =
    edge === 'top' ? node.layout.margin.top : node.layout.margin.bottom
  const fromStyle =
    edge === 'top' ? node.style.marginTop : node.style.marginBottom
  const specified = typeof fromStyle === 'number' ? fromStyle : 0
  return Math.max(fromLayout || 0, specified)
}

function marginTopOf(node: LayoutNode) {
  return marginEdge(node, 'top')
}

function usedBottom(node: LayoutNode, parentAbsY: number) {
  const origin = parentAbsY + node.layout.top
  let bot = origin + Math.max(node.layout.height, 0)
  if (node.table?.kind === 'table') {
    for (const row of tableRowFragments(node)) {
      const box = rowPaintBox(row)
      bot = Math.max(bot, box.top + box.height)
    }
    return bot
  }
  for (const c of node.children) {
    if (isAbsolutelyPositioned(c.style.position)) continue
    const f = c.style.float
    if (f && f !== 'none') continue
    bot = Math.max(bot, usedBottom(c, origin))
  }
  return bot
}

function isMonolithic(node: LayoutNode) {
  const type = node.semantics?.type
  if (type === 'img' || type === 'svg' || type === 'video' || type === 'canvas')
    return true
  return clipsBlockOverflow(node)
}

function isRowWrapFlex(node: LayoutNode) {
  const d = node.style.display
  if (d !== 'flex') return false
  const dir = node.style.flexDirection
  if (dir === 'column' || dir === 'column-reverse') return false
  return (
    node.style.flexWrap === 'wrap' || node.style.flexWrap === 'wrap-reverse'
  )
}

/** Used flex lines after wrap (css-flexbox-1). Class A between lines. */
function flexLines(items: LayoutNode[]): LayoutNode[][] {
  const lines: LayoutNode[][] = []
  for (const item of items) {
    const y = item.layout.top
    const last = lines[lines.length - 1]
    if (!last || Math.abs(last[0].layout.top - y) > 1e-3) lines.push([item])
    else last.push(item)
  }
  return lines
}

function lineBox(line: LayoutNode[]) {
  const top = Math.min(...line.map((n) => n.layout.top))
  const bottom = Math.max(...line.map((n) => n.layout.top + n.layout.height))
  return { top, height: bottom - top, bottom }
}

function hasForcedBreak(
  node: LayoutNode,
  kind: FragmentainerKind,
  paginated = kind === 'page'
): boolean {
  const f = node.fragmentation
  if (
    forced(f?.breakBefore, kind, paginated) ||
    forced(f?.breakAfter, kind, paginated)
  )
    return true
  if (node.table?.kind === 'table')
    return tableRowFragments(node).some((r) =>
      hasForcedBreak(r, kind, paginated)
    )
  return node.children.some((c) => hasForcedBreak(c, kind, paginated))
}

function clonePadOf(node: LayoutNode, edge: 'top' | 'bottom'): number {
  if (isAbsolutelyPositioned(node.style.position)) return 0
  if (node.fragmentation?.boxDecorationBreak !== 'clone') {
    let t = 0
    for (const c of node.children) t = Math.max(t, clonePadOf(c, edge))
    return t
  }
  // css-break-3 §5.2: cloned margins on block-level boxes are zero.
  const pad =
    edge === 'top'
      ? (node.layout.padding.top || 0) + (node.layout.border.top || 0)
      : (node.layout.padding.bottom || 0) + (node.layout.border.bottom || 0)
  let t = pad
  for (const c of node.children) t = Math.max(t, clonePadOf(c, edge))
  return t
}

export function fragmentFlow(
  flow: LayoutNode[],
  fragmentHeight: number,
  options: {
    kind?: FragmentainerKind
    maxPages?: number
    width?: number
    docHeight?: number
    origin?: number
    container?: LayoutNode
    rtl?: boolean
    /** When true, do not insert blank sheets for left/right/recto/verso. Default false. */
    skipBlank?: boolean
    /** css-break-3: page break values apply when the flow is paginated. */
    paginated?: boolean
  } = {}
): {
  slices: PageSlice[]
  diagnostics: WrapDiagnostic[]
  home: Map<LayoutNode, number>
} {
  const kind = options.kind ?? 'page'
  const maxPages = options.maxPages ?? 100000
  const skipBlank = options.skipBlank === true
  const paginated = options.paginated ?? kind === 'page'
  const home = new Map<LayoutNode, number>()
  const origin =
    options.origin ??
    (kind === 'page' || !flow.length
      ? 0
      : Math.min(...flow.map((n) => n.layout.top)))
  const rtl = !!options.rtl
  const cloneTop =
    kind === 'page' && options.container
      ? clonePadOf(options.container, 'top')
      : 0
  const cloneBottom =
    kind === 'page' && options.container
      ? clonePadOf(options.container, 'bottom')
      : 0
  const diagnostics: WrapDiagnostic[] = []
  const starts: {
    y: number
    blank?: boolean
    forced?: boolean
    header?: { y: number; height: number; until?: number }
    footer?: { y: number; height: number; until?: number }
  }[] = [{ y: origin }]
  let pageIndex = 0
  let placed = false

  const pageEdge = () => starts[starts.length - 1].y + fragmentHeight
  /** Page content box. Header/footer inset applies only to table rows (css-tables-3 §6.2). */
  const contentLimit = (node?: LayoutNode) => {
    const s = starts[starts.length - 1]
    const row = node?.table?.kind === 'row'
    const inset = row ? (s.header?.height ?? 0) + (s.footer?.height ?? 0) : 0
    return s.y + fragmentHeight - inset
  }

  const pushStart = (
    y: number,
    reason?: WrapReason,
    path = '',
    blank = false,
    isForced = false,
    header?: { y: number; height: number; until?: number },
    footer?: { y: number; height: number; until?: number }
  ) => {
    const last = starts[starts.length - 1]
    if (!blank && y <= last.y + 0.01 && !last.blank) return
    if (starts.length >= maxPages) throw new Error('LIMIT_EXCEEDED: maxPages')
    const onOwner = (band?: { until?: number }) =>
      !band?.until || y + 0.01 < band.until
    const headBand = onOwner(header) ? header : undefined
    const footBand = onOwner(footer)
      ? footer
      : onOwner(last.footer)
      ? last.footer
      : undefined
    const fromHead =
      headBand || (onOwner(last.header) ? last.header : undefined)
    const band =
      fromHead && y + 0.01 >= fromHead.y + fromHead.height
        ? fromHead
        : undefined
    const foot = footBand && y + 0.01 < footBand.y ? footBand : undefined
    starts.push({
      y,
      blank,
      forced: isForced,
      header: band,
      footer: foot,
    })
    pageIndex++
    placed = false
    if (reason) diagnostics.push({ pageIndex: pageIndex - 1, reason, path })
  }

  const splitTo = (
    bottom: number,
    reason: WrapReason,
    path: string,
    node?: LayoutNode
  ) => {
    while (contentLimit(node) + 0.01 < bottom) {
      pushStart(pageEdge(), reason, path)
    }
  }

  const alignSpread = (
    value: BreakValue | undefined,
    y: number,
    path: string,
    header?: { y: number; height: number; until?: number },
    footer?: { y: number; height: number; until?: number }
  ) => {
    const want =
      kind === 'page' && !skipBlank ? wantSpread(value, rtl) : undefined
    let dest = y
    while (pageEdge() < dest - 0.01) {
      const edge = pageEdge()
      const blank = !!(want && spreadOf(starts.length, rtl) !== want)
      pushStart(
        edge,
        blank ? 'BLANK_PAGE' : undefined,
        path,
        blank,
        true,
        header,
        footer
      )
    }
    while (want && spreadOf(starts.length, rtl) !== want) {
      pushStart(pageEdge(), 'BLANK_PAGE', path, true, true, header, footer)
      dest = pageEdge()
    }
    return dest
  }

  const pack = (nodes: LayoutNode[], pathPrefix: string) => {
    for (const [i, node] of nodes.entries()) {
      const path = `${pathPrefix}children[${i}]`
      const frag = node.fragmentation
      const rowBox = node.table?.kind === 'row' ? rowPaintBox(node) : undefined
      const top = rowBox ? rowBox.top : node.layout.top
      const height = rowBox ? rowBox.height : Math.max(node.layout.height, 0)
      const bottom = top + height
      const extra = node as LayoutNode & {
        repeatHeader?: { y: number; height: number }
        repeatFooter?: { y: number; height: number }
      }
      const repeatHeader = extra.repeatHeader
      const repeatFooter = extra.repeatFooter
      if (repeatFooter && starts[starts.length - 1].y + 0.01 < repeatFooter.y) {
        starts[starts.length - 1].footer = repeatFooter
      }
      if (
        forced(frag?.breakBefore, kind, paginated) &&
        (placed || top > starts[starts.length - 1].y + 0.01)
      ) {
        let dest = pageEdge()
        dest = alignSpread(
          frag?.breakBefore,
          dest,
          path,
          repeatHeader,
          repeatFooter
        )
        pushStart(
          dest,
          undefined,
          path,
          false,
          true,
          repeatHeader,
          repeatFooter
        )
      }
      if (placed && top >= contentLimit(node) - 0.01) {
        pushStart(
          pageEdge(),
          'DOES_NOT_FIT',
          path,
          false,
          false,
          repeatHeader,
          repeatFooter
        )
      }
      const kidsHere = fragmentableKids(node)
      if (
        kidsHere.length &&
        hasForcedBreak(node, kind, paginated) &&
        !forced(frag?.breakBefore, kind, paginated)
      ) {
        pack(kidsHere, `${path}.`)
        placed = true
        if (forced(frag?.breakAfter, kind, paginated)) {
          let dest = top + height
          dest = alignSpread(
            frag?.breakAfter,
            dest,
            path,
            repeatHeader,
            repeatFooter
          )
          pushStart(
            dest,
            undefined,
            path,
            false,
            true,
            repeatHeader,
            repeatFooter
          )
        }
        home.set(node, starts.length - 1)
        continue
      }
      const sliceThrough = (reason: WrapReason) => {
        const kids = fragmentableKids(node)
        if (isRowWrapFlex(node) && kids.length) {
          for (const line of flexLines(kids)) {
            const box = lineBox(line)
            const absTop = top + box.top
            const absBot = top + box.bottom
            if (
              absBot > contentLimit(node) + 0.01 &&
              absTop < contentLimit(node)
            ) {
              if (absTop > starts[starts.length - 1].y + 0.01) {
                pushStart(pageEdge(), 'KEEP_TOGETHER', path)
              } else {
                pack(line, `${path}.`)
              }
            }
          }
        } else if (kids.length) pack(kids, `${path}.`)
        if (bottom > contentLimit(node) + 0.01)
          splitTo(bottom, reason, path, node)
      }
      if (bottom > contentLimit(node) + 0.5 && placed) {
        const linesOnly = isLineContainer(node)
        const lastY = starts[starts.length - 1].y
        if (isMonolithic(node)) {
          if (top > lastY + 0.01 && height <= fragmentHeight + 0.5) {
            pushStart(
              pageEdge(),
              'DOES_NOT_FIT',
              path,
              false,
              false,
              repeatHeader,
              repeatFooter
            )
          } else {
            sliceThrough('FORCED_OVERSIZE')
          }
        } else if (
          height <= fragmentHeight &&
          (avoid(frag?.breakInside, kind) ||
            (linesOnly &&
              cannotBreakLines(node, top, height, contentLimit(node))))
        ) {
          pushStart(
            pageEdge(),
            avoid(frag?.breakInside, kind)
              ? 'KEEP_TOGETHER'
              : linesOnly
              ? 'WIDOWS_ORPHANS'
              : 'DOES_NOT_FIT',
            path,
            false,
            false,
            repeatHeader,
            repeatFooter
          )
        } else if (linesOnly) {
          const cut = snapLineY(node, top, height, contentLimit(node))
          if (cut != null && cut > lastY + 0.01) {
            diagnostics.push({ pageIndex, reason: 'WIDOWS_ORPHANS', path })
            pushStart(
              cut,
              'WIDOWS_ORPHANS',
              path,
              false,
              false,
              repeatHeader,
              repeatFooter
            )
          } else {
            sliceThrough('FORCED_OVERSIZE')
          }
        } else {
          sliceThrough(
            avoid(frag?.breakInside, kind)
              ? 'KEEP_TOGETHER_TOO_TALL'
              : 'FORCED_OVERSIZE'
          )
        }
      } else if (height > fragmentHeight + 0.5) {
        diagnostics.push({ pageIndex, reason: 'FORCED_OVERSIZE', path })
        sliceThrough('FORCED_OVERSIZE')
      }
      placed = true
      home.set(node, starts.length - 1)
      if (avoid(frag?.breakAfter, kind)) {
        diagnostics.push({ pageIndex, reason: 'KEEP_WITH_NEXT', path })
      }
      if (forced(frag?.breakAfter, kind, paginated)) {
        let dest = top + height
        dest = alignSpread(
          frag?.breakAfter,
          dest,
          path,
          repeatHeader,
          repeatFooter
        )
        pushStart(
          dest,
          undefined,
          path,
          false,
          true,
          repeatHeader,
          repeatFooter
        )
      }
    }
  }

  pack(flow, '')

  const contentBottom = flow.reduce(
    (m, n) => Math.max(m, overflowPaintBottom(n)),
    origin
  )
  const barriers = flow
    .filter((n) => forced(n.fragmentation?.breakBefore, kind, paginated))
    .map(
      (n) => Math.floor((n.layout.top + 0.01) / fragmentHeight) * fragmentHeight
    )
  if (kind === 'page') {
    while (starts[starts.length - 1].y + fragmentHeight < contentBottom - 0.5) {
      if (starts.length >= maxPages) throw new Error('LIMIT_EXCEEDED: maxPages')
      const y = starts[starts.length - 1].y + fragmentHeight
      if (
        barriers.some(
          (b) => starts[starts.length - 1].y < b - 0.01 && y > b + 0.01
        )
      )
        break
      starts.push({ y })
    }
  }

  const slices: PageSlice[] = []
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i].y
    let next = starts[i + 1]?.y
    if (next != null && next <= start + 0.01) next = starts[i + 2]?.y
    const cap = barriers.find((b) => b > start + 0.01)
    const fragmentEnd = start + fragmentHeight
    const end = Math.min(fragmentEnd, next ?? fragmentEnd, cap ?? Infinity)
    const owner = flow.find(
      (n) =>
        n.layout.top + n.layout.height > start + 0.5 && n.layout.top < end - 0.5
    )
    const pageType = usedPageName(owner)
    slices.push({
      start,
      end,
      width: options.width ?? 0,
      height: fragmentHeight,
      blank: starts[i].blank,
      cloneDecoration: cloneTop > 0.01,
      pageType: pageType || undefined,
      topPad: start > origin + 0.01 ? cloneTop : 0,
      bottomPad: start > origin + 0.01 ? cloneBottom : 0,
      exclusiveEnd: true,
      header: starts[i].header,
      footer: starts[i].footer,
    })
  }
  while (slices.length > 1) {
    const last = slices[slices.length - 1]
    const occupied = flow.some(
      (n) =>
        overflowPaintBottom(n) > last.start + 0.5 &&
        n.layout.top < last.end - 0.5
    )
    if (occupied && !last.blank) break
    slices.pop()
  }
  if (!slices.length) {
    slices.push({
      start: origin,
      end: origin + fragmentHeight,
      width: options.width ?? 0,
      height: fragmentHeight,
    })
  }
  return { slices, diagnostics, home }
}

/** Ink of overflow:visible descendants, for page transfer (css-break-3 §5.5). */
export function overflowPaintBottom(node: LayoutNode, py = 0): number {
  const y = py + node.layout.top
  let bot = y + Math.max(node.layout.height, 0)
  if (clipsBlockOverflow(node)) return bot
  for (const c of node.children) {
    if (c.style.display === 'none') continue
    bot = Math.max(bot, overflowPaintBottom(c, y))
  }
  return bot
}

function documentFlow(root: LayoutNode): LayoutNode[] {
  const document = flowChildren(root)[0] ?? root
  const items = flowChildren(document).length
    ? flowChildren(document)
    : flowChildren(root)
  return items.length ? items : [document]
}

function contentBoxWidth(node: LayoutNode) {
  const { padding: p, border: b } = node.layout
  return Math.max(0, node.layout.width - p.left - p.right - b.left - b.right)
}

function growUsedWidth(node: LayoutNode, extra: number) {
  if (extra <= 0.01) return
  node.layout.width += extra
  const kids = node.children.filter((c) => c.style.position !== 'absolute')
  const flex = node.style.display === 'flex'
  const dir = node.style.flexDirection || 'row'
  const row = flex && dir !== 'column' && dir !== 'column-reverse'
  if (row && kids.length) {
    const growers = kids.filter((c) => (c.style.flexGrow || 0) > 0)
    const total = growers.reduce((s, c) => s + (c.style.flexGrow || 0), 0)
    if (total > 0) {
      let acc = 0
      const order = dir === 'row-reverse' ? [...kids].reverse() : kids
      for (const k of order) {
        k.layout.left += acc
        const g = k.style.flexGrow || 0
        if (g > 0) {
          const d = extra * (g / total)
          growUsedWidth(k, d)
          acc += d
        }
      }
      return
    }
    const j = node.style.justifyContent
    if (j === 'flex-end' || j === 'end' || j === 'right') {
      for (const k of kids) k.layout.left += extra
    } else if (j === 'space-between' && kids.length > 1) {
      kids[kids.length - 1].layout.left += extra
    } else if (j === 'center' || j === 'space-around' || j === 'space-evenly') {
      for (const k of kids) k.layout.left += extra / 2
    }
    return
  }
  const inner = contentBoxWidth(node)
  for (const k of kids) {
    if (typeof k.style.width === 'number') continue
    const used = k.layout.width + k.layout.margin.left + k.layout.margin.right
    if (Math.abs(used - (inner - extra)) <= 0.01) growUsedWidth(k, extra)
  }
}

/** width:auto boxes that no longer intersect a float fill the containing block. */
function expandClearOfFloats(root: LayoutNode) {
  const floats: { x: number; y: number; w: number; h: number }[] = []
  const collect = (node: LayoutNode, px: number, py: number) => {
    const x = px + node.layout.left
    const y = py + node.layout.top
    if (node.style.float && node.style.float !== 'none') {
      floats.push({ x, y, w: node.layout.width, h: node.layout.height })
    }
    for (const c of node.children) collect(c, x, y)
  }
  collect(root, 0, 0)
  if (!floats.length) return
  const hits = (_x: number, y: number, _w: number, h: number) =>
    floats.some((f) => y < f.y + f.h && y + h > f.y)
  const walk = (
    node: LayoutNode,
    px: number,
    py: number,
    parentInner: number,
    parentInnerX: number
  ) => {
    if (isAbsolutelyPositioned(node.style.position)) return
    const x = px + node.layout.left
    const y = py + node.layout.top
    const auto = node.style.width == null || node.style.width === 'auto'
    const flexItem =
      !!node.parent &&
      (node.parent.style.display === 'flex' ||
        node.parent.style.display === 'grid')
    if (
      auto &&
      !flexItem &&
      parentInner > 0 &&
      !hits(x, y, node.layout.width, node.layout.height)
    ) {
      const extra = parentInnerX + parentInner - x - node.layout.width
      if (extra > 0.5) growUsedWidth(node, extra)
    }
    const inner = contentBoxWidth(node)
    const innerX = x + node.layout.padding.left + node.layout.border.left
    for (const c of node.children) walk(c, x, y, inner, innerX)
  }
  walk(root, 0, 0, root.layout.width, 0)
}

/**
 * Place in-flow boxes into fragmentainers by used block-start (not author
 * margin). Truncates adjoining margin at an unforced break (css-break-3 §5.2).
 */
export function applyFragmentationLayout(
  root: LayoutNode,
  fragmentHeight: number,
  kind: FragmentainerKind = 'page',
  rtl = false,
  skipBlank = false
): boolean {
  if (!(fragmentHeight > 0)) return false
  const paginated = kind === 'page'
  let changed = false
  const shift = (node: LayoutNode, dy: number) => {
    if (Math.abs(dy) <= 0.01) return
    if (node.table?.kind === 'row') {
      for (const c of node.children) {
        if (c.table?.kind === 'cell') c.layout.top += dy
      }
    } else {
      node.layout.top += dy
    }
    changed = true
  }
  const shiftFollowing = (nodes: LayoutNode[], from: number, dy: number) => {
    for (let i = from; i < nodes.length; i++) shift(nodes[i], dy)
  }
  const pageStartOf = (y: number) =>
    Math.floor((y + 0.01) / fragmentHeight) * fragmentHeight
  const limitOf = (y: number, cloneTop = 0, cloneBottom = 0) => {
    const start = pageStartOf(y)
    return start + fragmentHeight - cloneBottom - (start > 0.01 ? cloneTop : 0)
  }

  const destForSpread = (y: number, value: BreakValue | undefined) => {
    let dest = y
    let index = Math.max(0, Math.round(dest / fragmentHeight))
    const want =
      kind === 'page' && !skipBlank ? wantSpread(value, rtl) : undefined
    while (want && spreadOf(index, rtl) !== want) {
      dest += fragmentHeight
      index++
    }
    return dest
  }

  const visit = (
    nodes: LayoutNode[],
    parentAbsY: number,
    cloneTop = 0,
    cloneBottom = 0
  ) => {
    let prevBottom = parentAbsY
    let placed = false
    for (const [i, node] of nodes.entries()) {
      if (isAbsolutelyPositioned(node.style.position)) continue
      const rowBox = node.table?.kind === 'row' ? rowPaintBox(node) : undefined
      let top = rowBox ? rowBox.top : parentAbsY + node.layout.top
      const height = rowBox ? rowBox.height : Math.max(node.layout.height, 0)
      let bottom = top + height
      const kids = fragmentableKids(node)
      const frag = node.fragmentation
      if (forced(frag?.breakBefore, kind, paginated) && placed) {
        let dest = pageStartOf(prevBottom)
        if (prevBottom > dest + 0.01) dest += fragmentHeight
        dest = destForSpread(dest, frag?.breakBefore)
        if (dest > 0.01 && cloneTop > 0.01) dest += cloneTop
        const from = height < 0.01 ? i + 1 : i
        const cur =
          from < nodes.length
            ? height < 0.01
              ? parentAbsY + nodes[from].layout.top
              : top
            : dest
        const d = dest - cur
        if (from < nodes.length && d > 0.01) {
          shiftFollowing(nodes, from, d)
          if (height >= 0.01) node.layout.margin.top = 0
        }
        prevBottom = dest + Math.max(height, 0)
        placed = true
        continue
      }
      let start = pageStartOf(Math.max(top, prevBottom - 0.01))
      if (prevBottom <= start + 0.01 && top > start + 0.01) {
        const dest = start + (start > 0.01 ? cloneTop : 0)
        const mt = marginTopOf(node)
        if (dest + 0.01 >= prevBottom && top - dest <= mt + 0.5) {
          const dy = dest - top
          if (Math.abs(dy) > 0.01) {
            shiftFollowing(nodes, i, dy)
            node.layout.margin.top = 0
            top = dest
            bottom = top + height
          }
        }
      }
      const limit = limitOf(
        Math.max(top, prevBottom - 0.01),
        cloneTop,
        cloneBottom
      )
      const linesOnly = isLineContainer(node)
      const atomic =
        height <= fragmentHeight &&
        (avoid(frag?.breakInside, kind) || isMonolithic(node))
      const keepLines =
        linesOnly &&
        height <= fragmentHeight &&
        cannotBreakLines(node, top, height, limit)
      if (
        (atomic || keepLines) &&
        bottom > limit + 0.01 &&
        top > start + 0.01
      ) {
        const nextStart =
          start +
          fragmentHeight +
          (start + fragmentHeight > 0.01 ? cloneTop : 0)
        const dest = Math.max(nextStart, prevBottom)
        const dy = dest - top
        if (dy > 0.01) {
          shiftFollowing(nodes, i, dy)
          node.layout.margin.top = 0
        }
        prevBottom = dest + height
        placed = true
        continue
      }
      if (placed && kind === 'page') {
        const prev = nodes[i - 1]
        if (prev && endPageValue(prev) !== startPageValue(node)) {
          let dest = pageStartOf(prevBottom)
          if (prevBottom > dest + 0.01) dest += fragmentHeight
          const dy = dest - top
          if (dy > 0.01) {
            shiftFollowing(nodes, i, dy)
            node.layout.margin.top = 0
            top = dest
            bottom = top + height
          }
        }
      }
      const straddles = top < limit + 0.01 && bottom > limit + 0.01
      if (isRowWrapFlex(node) && kids.length) {
        const lines = flexLines(kids)
        for (const line of lines) {
          const box = lineBox(line)
          const lineTop = Math.min(...line.map(docTop))
          const lineStart = pageStartOf(lineTop)
          const destY = lineStart + (lineStart > 0.01 ? cloneTop : 0)
          const lineLimit = limitOf(lineTop, cloneTop, cloneBottom)
          const pageEdge = lineStart + fragmentHeight
          let dest = lineTop
          if (lineStart > 0.01 && dest < destY - 0.01) dest = destY
          const overflow =
            dest + box.height > Math.min(lineLimit, pageEdge) + 0.01
          const room = Math.min(lineLimit, pageEdge) - destY
          if (overflow && box.height <= room + 0.01) {
            if (dest > destY + 0.01) {
              dest =
                lineStart +
                fragmentHeight +
                (lineStart + fragmentHeight > 0.01 ? cloneTop : 0)
            } else if (dest + box.height > pageEdge + 0.01) {
              dest =
                lineStart +
                fragmentHeight +
                (lineStart + fragmentHeight > 0.01 ? cloneTop : 0)
            }
          }
          const dy = dest - lineTop
          if (dy > 0.01) {
            const idx = kids.indexOf(line[0])
            if (idx >= 0) {
              for (let k = idx; k < kids.length; k++) shift(kids[k], dy)
            }
          }
        }
        placed = true
        prevBottom = Math.max(prevBottom, usedBottom(node, parentAbsY))
        continue
      }
      if (
        kids.length &&
        (straddles ||
          height > fragmentHeight ||
          hasForcedBreak(node, kind, paginated))
      ) {
        const rowParent = kids[0]?.parent
        visit(
          kids,
          node.table?.kind === 'table' && rowParent
            ? docTop(rowParent)
            : parentAbsY + node.layout.top,
          clonePadOf(node, 'top') || cloneTop,
          clonePadOf(node, 'bottom') || cloneBottom
        )
        const bot = usedBottom(node, parentAbsY)
        const usedH = bot - (parentAbsY + node.layout.top)
        if (usedH > node.layout.height + 0.01) {
          node.layout.height = usedH
          changed = true
        }
        placed = true
        prevBottom = Math.max(prevBottom, bot)
        const next = nodes[i + 1]
        if (next && next.style.position !== 'absolute') {
          const nextTop = parentAbsY + next.layout.top
          const have = nextTop - prevBottom
          if (have < -0.01) {
            const dy = marginEdge(next, 'top') - have
            if (dy > 0.01) shiftFollowing(nodes, i + 1, dy)
          }
        }
        continue
      }
      placed = true
      prevBottom = Math.max(prevBottom, bottom)
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      const node = nodes[i]
      if (isAbsolutelyPositioned(node.style.position)) continue
      if (!avoid(node.fragmentation?.breakAfter, kind)) continue
      const next = nodes[i + 1]
      const aTop = parentAbsY + node.layout.top
      const aH = Math.max(node.layout.height, 0)
      const bTop = parentAbsY + next.layout.top
      const bH = Math.max(next.layout.height, 0)
      const start = pageStartOf(aTop)
      const limit = start + fragmentHeight
      if (aTop + aH + bH <= limit + 0.01) continue
      if (aH + bH > fragmentHeight + 0.01) continue
      const dest =
        start + fragmentHeight + (start + fragmentHeight > 0.01 ? cloneTop : 0)
      const dy = dest - aTop
      if (dy > 0.01 && aTop > start + 0.01) {
        shiftFollowing(nodes, i, dy)
        node.layout.margin.top = 0
      }
      void bTop
    }
    let prevEnd = parentAbsY
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      if (isAbsolutelyPositioned(node.style.position)) continue
      const top = parentAbsY + node.layout.top
      const start = pageStartOf(top)
      if (start > 0.01 && cloneTop > 0.01 && prevEnd <= start + 0.01) {
        const dest = start + cloneTop
        if (Math.abs(top - dest) > 0.01) {
          shiftFollowing(nodes, i, dest - top)
        }
      }
      prevEnd = Math.max(
        prevEnd,
        parentAbsY + node.layout.top + Math.max(node.layout.height, 0)
      )
    }
  }

  const shell = flowChildren(root)[0] ?? root
  visit(
    documentFlow(root),
    0,
    clonePadOf(shell, 'top'),
    clonePadOf(shell, 'bottom')
  )
  expandClearOfFloats(root)
  const usedCap = (node: LayoutNode) => {
    const toBorderBox = (h: number) => {
      if (node.style.boxSizing === 'border-box') return h
      const p = node.layout.padding
      const b = node.layout.border
      return h + p.top + p.bottom + b.top + b.bottom
    }
    const hs = [node.style.height, node.style.maxHeight]
      .filter((x): x is number => typeof x === 'number')
      .map(toBorderBox)
    return hs.length ? Math.min(...hs) : undefined
  }
  const capUsed = (node: LayoutNode) => {
    const cap = usedCap(node)
    if (cap != null && node.layout.height > cap + 0.01) {
      node.layout.height = cap
      changed = true
    }
    for (const c of node.children) capUsed(c)
  }
  capUsed(root)
  const grow = (node: LayoutNode, origin: number) => {
    let bottom = node.layout.height
    let used = 0
    let flowed = false
    for (const c of node.children) {
      grow(c, origin + c.layout.top)
      if (isAbsolutelyPositioned(c.style.position)) continue
      flowed = true
      used = Math.max(used, c.layout.top + c.layout.height)
      bottom = Math.max(bottom, c.layout.top + c.layout.height)
    }
    const trail = node.layout.padding.bottom + node.layout.border.bottom
    if (flowed) bottom = Math.max(bottom, used + trail)
    const clip = clipsBlockOverflow(node)
    const maxH = node.style.maxHeight
    const definite =
      typeof node.style.height === 'number' || typeof maxH === 'number'
    if (node.table?.kind === 'table') {
      let last = origin
      for (const r of tableRowFragments(node)) {
        const box = rowPaintBox(r)
        last = Math.max(last, box.top + box.height)
      }
      bottom = Math.max(bottom, last - origin)
    }
    const rootBox = node === root
    if (
      (rootBox || node.table?.kind === 'table' || !(clip || definite)) &&
      bottom > node.layout.height + 0.01
    ) {
      node.layout.height = bottom
      changed = true
    }
  }
  grow(root, 0)
  return changed
}

export function fragmentTree(
  root: LayoutNode,
  pageHeight: number,
  maxPages = 100000,
  kind: FragmentainerKind = 'page',
  skipBlank = false
): { slices: PageSlice[]; diagnostics: WrapDiagnostic[] } {
  const flow = documentFlow(root)
  const result = fragmentFlow(flow, pageHeight, {
    kind,
    maxPages,
    width: root.layout.width,
    skipBlank,
    paginated: kind === 'page',
    container: flowChildren(root)[0] ?? root,
  })
  applyRepeatBands(root, result.slices, pageHeight)
  return result
}

function avoidsBreakInside(node: LayoutNode | null | undefined): boolean {
  let n = node
  while (n) {
    const v = n.fragmentation?.breakInside
    if (v === 'avoid' || v === 'avoid-page') return true
    n = n.parent
  }
  return false
}

function findTableKind(node: LayoutNode, kind: string): LayoutNode | undefined {
  if (node.table?.kind === kind) return node
  for (const c of node.children) {
    const f = findTableKind(c, kind)
    if (f) return f
  }
}

function applyRepeatBands(
  root: LayoutNode,
  slices: PageSlice[],
  pageHeight: number
) {
  const bands: {
    header?: { y: number; height: number; until?: number }
    footer?: { y: number; height: number; until?: number }
    top: number
    bot: number
  }[] = []
  const walk = (n: LayoutNode) => {
    if (n.table?.kind === 'table') {
      const rows = tableRowFragments(n)
      const headerRow = rows.find(
        (r) => (r as { repeatHeader?: unknown }).repeatHeader
      )
      const footerRow = rows.find(
        (r) => (r as { repeatFooter?: unknown }).repeatFooter
      )
      const headerBand = (
        headerRow as { repeatHeader?: PageSlice['header'] } | undefined
      )?.repeatHeader
      const footerBand = (
        footerRow as { repeatFooter?: PageSlice['footer'] } | undefined
      )?.repeatFooter
      const quarter = pageHeight / 4
      const headerGroup = findTableKind(n, 'header-group')
      const footerGroup = findTableKind(n, 'footer-group')
      bands.push({
        header:
          headerBand &&
          headerBand.height <= quarter + 0.5 &&
          avoidsBreakInside(headerGroup || headerRow)
            ? headerBand
            : undefined,
        footer:
          footerBand &&
          footerBand.height <= quarter + 0.5 &&
          avoidsBreakInside(footerGroup || footerRow)
            ? footerBand
            : undefined,
        top: docTop(n),
        bot: docTop(n) + n.layout.height,
      })
    }
    for (const c of n.children) walk(c)
  }
  walk(root)
  for (const s of slices) {
    s.header = undefined
    s.footer = undefined
    for (const b of bands) {
      if (s.start + 0.01 >= b.bot || s.end <= b.top + 0.01) continue
      if (b.header && s.start > b.top + 0.01) s.header = b.header
      if (b.footer && s.start + 0.01 < b.bot) s.footer = b.footer
    }
  }
}
