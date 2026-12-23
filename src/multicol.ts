/**
 * CSS multi-column: resolve tracks, balance, and place column boxes.
 */

import type { LayoutNode } from './layout-engine/index.js'
import type { ComputeLayoutOptions } from './layout-engine/index.js'
import type { MulticolStyle } from './layout-engine/node.js'
import { flowChildren, fragmentFlow } from './pagination/fragment.js'

const autoHeightAfterBalance = new WeakSet<LayoutNode>()

export function resolveColumnTracks(
  available: number,
  mc: MulticolStyle
): { count: number; columnWidth: number } {
  const gap = mc.columnGap
  const nSpec = mc.columnCount
  const wSpec = mc.columnWidth
  if (nSpec !== 'auto' && wSpec === 'auto') {
    const n = Math.max(1, nSpec)
    return {
      count: n,
      columnWidth: Math.max(0, (available - (n - 1) * gap) / n),
    }
  }
  if (wSpec !== 'auto') {
    const n = Math.max(1, Math.floor((available + gap) / (wSpec + gap)))
    const count = nSpec !== 'auto' ? Math.max(1, Math.min(nSpec, n)) : n
    return {
      count,
      columnWidth: Math.max(0, (available + gap) / count - gap),
    }
  }
  return { count: 1, columnWidth: available }
}

function stackBottom(flow: LayoutNode[], origin: number) {
  return flow.reduce(
    (m, n) => Math.max(m, n.layout.top + n.layout.height),
    origin
  )
}

function columnsNeeded(flow: LayoutNode[], height: number) {
  if (height <= 0) return Infinity
  return fragmentFlow(flow, height, { kind: 'column' }).slices.length
}

/** Fill at maxHeight, then reduce to the shortest height that uses `count` columns. */
export function balanceColumnHeight(
  flow: LayoutNode[],
  count: number,
  maxHeight: number
) {
  if (!flow.length) return 0
  const origin = Math.min(...flow.map((n) => n.layout.top))
  const total = stackBottom(flow, origin) - origin
  if (count <= 1) return Math.min(total, maxHeight || total)
  const fill = maxHeight > 0 ? maxHeight : total
  let hi = Math.max(fill, 1)
  if (columnsNeeded(flow, hi) > count) return hi
  let lo = 0
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2
    if (columnsNeeded(flow, mid) <= count) hi = mid
    else lo = mid
  }
  return Math.max(hi, 0)
}

function placeRun(
  flow: LayoutNode[],
  columnHeight: number,
  columnWidth: number,
  gap: number,
  rtl: boolean,
  y0: number,
  paginated = false
) {
  const origin = flow.length ? Math.min(...flow.map((n) => n.layout.top)) : 0
  const { home } = fragmentFlow(flow, Math.max(columnHeight, 0.5), {
    kind: 'column',
    paginated,
  })
  const colOf = new Map<LayoutNode, number>()
  const colOrigin: number[] = []
  for (const child of flow) {
    const col = home.get(child) ?? 0
    colOf.set(child, col)
    const t = child.layout.top
    colOrigin[col] = colOrigin[col] == null ? t : Math.min(colOrigin[col], t)
  }
  const n = flow.reduce((m, c) => Math.max(m, colOf.get(c) ?? 0), 0) + 1
  for (const child of flow) {
    const index = colOf.get(child) ?? 0
    const visual = rtl ? n - 1 - index : index
    child.layout.left += visual * (columnWidth + gap)
    child.layout.top = y0 + (child.layout.top - (colOrigin[index] ?? origin))
  }
}

/**
 * Relayout each multi-column container at column width, then place columns.
 */
export function applyMulticol(
  node: LayoutNode,
  computeLayout: (root: LayoutNode, options?: ComputeLayoutOptions) => void,
  maxFragmentHeight?: number
) {
  const mc = node.multicol
  if (!mc) {
    for (const child of node.children)
      applyMulticol(child, computeLayout, maxFragmentHeight)
    return
  }

  const savedLeft = node.layout.left
  const savedTop = node.layout.top
  const savedWidth = node.layout.width
  const savedHeight = node.layout.height
  const pad = node.layout.padding
  const border = node.layout.border
  const chromeX = pad.left + pad.right + border.left + border.right
  const chromeY = pad.top + pad.bottom + border.top + border.bottom
  const contentW = Math.max(0, savedWidth - chromeX)
  const { count, columnWidth } = resolveColumnTracks(contentW, mc)
  const rtl = node.style.direction === 'rtl'

  const heightWasAuto =
    typeof node.style.height !== 'number' && node.style.height !== 'fill'
  if (heightWasAuto) autoHeightAfterBalance.add(node)
  if (autoHeightAfterBalance.has(node)) {
    node.style.height = 'auto'
  }

  computeLayout(node, { width: columnWidth + chromeX })

  const insetTop = pad.top + border.top
  const flow = flowChildren(node)
  const runs: LayoutNode[][] = [[]]
  for (const child of flow) {
    if (child.fragmentation?.columnSpan === 'all') {
      if (runs[runs.length - 1].length) runs.push([])
      runs.push([child])
      runs.push([])
    } else {
      runs[runs.length - 1].push(child)
    }
  }

  const definite = typeof node.style.height === 'number'
  const fillAuto = mc.columnFill === 'auto' && definite
  const balanceAll = mc.columnFill === 'balance-all'
  const contentBoxH = Math.max(0, savedHeight - chromeY)
  let y = insetTop

  for (const run of runs) {
    if (!run.length) continue
    const isSpan =
      run.length === 1 && run[0].fragmentation?.columnSpan === 'all'
    if (isSpan) {
      const spanner = run[0]
      computeLayout(spanner, { width: contentW })
      spanner.layout.left = pad.left + border.left
      spanner.layout.top = y
      y += spanner.layout.height
      continue
    }
    const origin = Math.min(...run.map((n) => n.layout.top))
    const total = stackBottom(run, origin) - origin
    let colH = fillAuto
      ? contentBoxH
      : balanceColumnHeight(
          run,
          count,
          balanceAll ? Math.max(total, contentBoxH) : total
        )
    if (maxFragmentHeight != null && maxFragmentHeight > 0) {
      const usedOnPage = y - insetTop
      const remain = maxFragmentHeight - (usedOnPage % maxFragmentHeight)
      colH = Math.min(colH, Math.max(remain, 0.5))
    }
    placeRun(
      run,
      colH,
      columnWidth,
      mc.columnGap,
      rtl,
      y,
      maxFragmentHeight != null && maxFragmentHeight > 0
    )
    y = stackBottom(run, y)
  }

  node.layout.left = savedLeft
  node.layout.top = savedTop
  node.layout.width = savedWidth
  const newH = heightWasAuto ? y + pad.bottom + border.bottom : savedHeight
  node.layout.height = newH
  if (autoHeightAfterBalance.has(node)) {
    node.style.height = 'auto'
  }
  const delta = newH - savedHeight
  const parent = node.parent
  if (!fillAuto && parent && Math.abs(delta) > 0.01) {
    const kids = parent.children
    const idx = kids.indexOf(node)
    for (let i = idx + 1; i < kids.length; i++) {
      const pos = kids[i].style.position
      if (pos === 'absolute' || pos === 'fixed') continue
      kids[i].layout.top += delta
    }
    if (
      typeof parent.style.height !== 'number' &&
      parent.style.height !== 'fill'
    ) {
      parent.layout.height = Math.max(0, parent.layout.height + delta)
    }
  }
  node.multicolLayout = {
    count,
    columnWidth,
    gap: mc.columnGap,
    height: Math.max(0, node.layout.height - chromeY),
    ruleWidth: mc.columnRuleWidth,
    ruleStyle: mc.columnRuleStyle,
    ruleColor: mc.columnRuleColor,
  }
  for (const child of node.children)
    applyMulticol(child, computeLayout, maxFragmentHeight)
}
