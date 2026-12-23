/**
 * WHATWG table forming + CSS Table sizing.
 * @see https://html.spec.whatwg.org/multipage/#forming-a-table
 * @see https://www.w3.org/TR/css-tables-3/#table-layout-algorithm
 */

import {
  isAbsolutelyPositioned,
  type LayoutNode,
} from '../layout-engine/index.js'
import type { ComputeLayoutOptions } from '../layout-engine/index.js'

interface Slot {
  node: LayoutNode
  row: number
  column: number
  rowSpan: number
  colSpan: number
  group: 'header' | 'body' | 'footer' | 'caption'
}

function kindOf(node: LayoutNode) {
  return node.table?.kind
}

function walkRows(
  nodes: LayoutNode[],
  group: Slot['group'],
  rows: { cells: LayoutNode[]; group: Slot['group'] }[]
) {
  for (const node of nodes) {
    const kind = kindOf(node)
    if (kind === 'header-group') walkRows(node.children, 'header', rows)
    else if (kind === 'footer-group') walkRows(node.children, 'footer', rows)
    else if (kind === 'row-group') walkRows(node.children, 'body', rows)
    else if (kind === 'row') {
      rows.push({
        cells: node.children.filter((c) => kindOf(c) === 'cell'),
        group,
      })
    } else if (kind === 'cell') {
      rows.push({ cells: [node], group })
    } else if (node.style.display === 'contents' || kind) {
      walkRows(node.children, group, rows)
    }
  }
}

function colSpanOf(node: LayoutNode) {
  const n = node.table?.colSpan || 1
  return Math.min(1000, Math.max(1, n))
}

function rowSpanOf(node: LayoutNode) {
  const n = node.table?.rowSpan || 1
  return Math.min(65534, Math.max(1, n))
}

/** Occupancy + slots. tfoot rows are appended (pending tfoot). */
export function formTable(table: LayoutNode): {
  columns: number
  placements: Slot[]
  captions: LayoutNode[]
} {
  const captions = table.children.filter((c) => kindOf(c) === 'caption')
  const body: { cells: LayoutNode[]; group: Slot['group'] }[] = []
  const foot: { cells: LayoutNode[]; group: Slot['group'] }[] = []
  const pending: LayoutNode[] = []
  for (const child of table.children) {
    if (kindOf(child) === 'caption') continue
    if (kindOf(child) === 'footer-group') pending.push(child)
    else walkRows([child], 'body', body)
  }
  for (const tfoot of pending) walkRows([tfoot], 'footer', foot)
  const rows = [...body, ...foot]

  let columns = 1
  const occupancy: boolean[][] = []
  const placements: Slot[] = []
  let y = 0

  for (const node of table.children) {
    const kind = kindOf(node)
    if (kind === 'column-group' || kind === 'column') {
      const span = colSpanOf(node)
      columns = Math.max(columns, span)
      if (kind === 'column-group') {
        let s = 0
        for (const col of node.children) {
          if (kindOf(col) === 'column') s += colSpanOf(col)
        }
        if (s) columns = Math.max(columns, s)
      }
    }
  }

  const growing: { column: number; colSpan: number; left: number }[] = []
  for (const row of rows) {
    occupancy[y] ||= []
    for (const g of growing) {
      for (let c = 0; c < g.colSpan; c++) occupancy[y][g.column + c] = true
      g.left--
    }
    for (let i = growing.length - 1; i >= 0; i--) {
      if (growing[i].left <= 0) growing.splice(i, 1)
    }
    let x = 0
    for (const cell of row.cells) {
      while (occupancy[y][x]) x++
      const cs = colSpanOf(cell)
      const rs = rowSpanOf(cell)
      for (let r = 0; r < rs; r++) {
        occupancy[y + r] ||= []
        for (let c = 0; c < cs; c++) occupancy[y + r][x + c] = true
      }
      if (rs > 1) growing.push({ column: x, colSpan: cs, left: rs - 1 })
      placements.push({
        node: cell,
        row: y,
        column: x,
        rowSpan: rs,
        colSpan: cs,
        group: row.group,
      })
      columns = Math.max(columns, x + cs)
      x += cs
    }
    y++
  }
  while (growing.length) {
    occupancy[y] ||= []
    for (const g of growing) {
      for (let c = 0; c < g.colSpan; c++) occupancy[y][g.column + c] = true
      g.left--
    }
    for (let i = growing.length - 1; i >= 0; i--) {
      if (growing[i].left <= 0) growing.splice(i, 1)
    }
    y++
  }

  return { columns, placements, captions }
}

function parentOrigin(node: LayoutNode, until: LayoutNode) {
  let l = 0
  let t = 0
  let p = node.parent
  while (p && p !== until) {
    l += p.layout.left
    t += p.layout.top
    p = p.parent
  }
  return { l, t }
}

function contentBoxWidth(node: LayoutNode) {
  const { padding: p, border: b } = node.layout
  return Math.max(0, node.layout.width - p.left - p.right - b.left - b.right)
}

/** css-sizing-3 stretch-fit: width:auto fills the containing block. */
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

/** Assigns used cell geometry after cell content is measured. */
export function layoutTable(
  table: LayoutNode,
  tableLayout?: string,
  computeLayout?: (root: LayoutNode, options?: ComputeLayoutOptions) => void
) {
  if (table.table?.kind !== 'table') return
  const { columns, placements, captions } = formTable(table)
  if (!placements.length && !captions.length) return

  const pad = table.layout.padding
  const border = table.layout.border
  const specW = typeof table.style.width === 'number' ? table.style.width : 0
  if (specW > table.layout.width) table.layout.width = specW
  const contentW = Math.max(
    0,
    table.layout.width - pad.left - pad.right - border.left - border.right
  )
  const specified: number[] = Array(columns).fill(0)
  for (const place of placements) {
    if (place.colSpan !== 1) continue
    const w = place.node.style.width
    if (typeof w === 'number' && w > 0)
      specified[place.column] = Math.max(specified[place.column], w)
    const lw = place.node.layout.width
    if (!(typeof w === 'number' && w > 0) && lw > 0) {
      specified[place.column] = Math.max(specified[place.column], 0)
    }
  }
  const widthAuto = table.style.width == null || table.style.width === 'auto'
  const fixed = tableLayout === 'fixed' && !widthAuto
  const colWidth: number[] = Array(columns).fill(0)
  if (fixed) {
    const known = specified.reduce((s, n) => s + n, 0)
    const unset = specified.filter((n) => n <= 0).length
    const rest = Math.max(0, contentW - known)
    const each = unset ? rest / unset : 0
    for (let i = 0; i < columns; i++) {
      colWidth[i] = specified[i] > 0 ? specified[i] : each
    }
  } else {
    for (const place of placements) {
      const share = place.node.layout.width / place.colSpan
      for (let c = 0; c < place.colSpan; c++) {
        colWidth[place.column + c] = Math.max(colWidth[place.column + c], share)
      }
    }
    const sum = colWidth.reduce((a, b) => a + b, 0)
    if (sum > 0 && contentW > sum) {
      const extra = (contentW - sum) / columns
      for (let i = 0; i < columns; i++) colWidth[i] += extra
    } else if (sum > contentW && contentW > 0) {
      const s = contentW / sum
      for (let i = 0; i < columns; i++) colWidth[i] *= s
    }
  }

  const colX: number[] = Array(columns).fill(0)
  for (let i = 1; i < columns; i++) colX[i] = colX[i - 1] + colWidth[i - 1]

  const rowCount =
    placements.reduce((m, p) => Math.max(m, p.row + p.rowSpan), 0) || 0
  const rowH: number[] = Array(rowCount).fill(0)
  let capH = 0
  for (const cap of captions) capH = Math.max(capH, cap.layout.height)
  for (const place of placements) {
    const h = place.node.layout.height / place.rowSpan
    for (let r = 0; r < place.rowSpan; r++) {
      rowH[place.row + r] = Math.max(rowH[place.row + r], h)
    }
  }
  const rowY: number[] = Array(rowCount).fill(0)
  for (let r = 1; r < rowCount; r++) rowY[r] = rowY[r - 1] + rowH[r - 1]

  const originX = pad.left + border.left
  const originY = pad.top + border.top
  const captionBottom = table.table?.captionSide === 'bottom'
  const capTop = captionBottom ? 0 : capH

  for (const cap of captions) {
    const off = parentOrigin(cap, table)
    cap.layout.left = originX - off.l
    cap.layout.top =
      (captionBottom
        ? originY + (rowY[rowCount - 1] || 0) + (rowH[rowCount - 1] || 0)
        : originY) - off.t
    cap.layout.width = contentW
  }

  for (const place of placements) {
    const x = originX + colX[place.column]
    const y = originY + capTop + rowY[place.row]
    let w = 0
    for (let c = 0; c < place.colSpan; c++) w += colWidth[place.column + c]
    let h = 0
    for (let r = 0; r < place.rowSpan; r++) h += rowH[place.row + r]
    const off = parentOrigin(place.node, table)
    if (computeLayout) computeLayout(place.node, { width: w })
    const prevW = place.node.layout.width
    place.node.layout.left = x - off.l
    place.node.layout.top = y - off.t
    place.node.layout.width = prevW
    growUsedWidth(place.node, w - prevW)
    place.node.layout.height = h
    const va = String(place.node.style.verticalAlign || '')
    if (va === 'middle' || va === 'bottom') {
      let used = 0
      for (const c of place.node.children) {
        if (isAbsolutelyPositioned(c.style.position)) continue
        used = Math.max(used, c.layout.top + c.layout.height)
      }
      const padB =
        place.node.layout.padding.bottom + place.node.layout.border.bottom
      const room = h - padB - used
      if (room > 0.01) {
        const dy = va === 'middle' ? room / 2 : room
        for (const c of place.node.children) {
          if (isAbsolutelyPositioned(c.style.position)) continue
          c.layout.top += dy
        }
      }
    }
  }

  let totalH =
    capH +
    (rowY[rowCount - 1] || 0) +
    (rowH[rowCount - 1] || 0) +
    pad.bottom +
    border.bottom
  const minH =
    typeof table.style.minHeight === 'number' ? table.style.minHeight : 0
  const specH = typeof table.style.height === 'number' ? table.style.height : 0
  const target = Math.max(minH, specH, totalH)
  const extra = target - totalH
  if (extra > 0.01 && rowCount > 0) {
    const bodyRows = [
      ...new Set(
        placements.filter((p) => p.group === 'body').map((p) => p.row)
      ),
    ]
    const candidates = bodyRows.length ? bodyRows : [...Array(rowCount).keys()]
    if (candidates.length) {
      const share = extra / candidates.length
      for (const r of candidates) rowH[r] += share
    }
    for (let r = 1; r < rowCount; r++) rowY[r] = rowY[r - 1] + rowH[r - 1]
    for (const place of placements) {
      const y = originY + capTop + rowY[place.row]
      let h = 0
      for (let r = 0; r < place.rowSpan; r++) h += rowH[place.row + r]
      const off = parentOrigin(place.node, table)
      place.node.layout.top = y - off.t
      place.node.layout.height = h
    }
    totalH = target
  }
  const oldH = table.layout.height
  table.layout.height = totalH
  const delta = totalH - oldH
  const parent = table.parent
  if (parent && Math.abs(delta) > 0.01) {
    const kids = parent.children
    const idx = kids.indexOf(table)
    for (let i = idx + 1; i < kids.length; i++) {
      if (isAbsolutelyPositioned(kids[i].style.position)) continue
      kids[i].layout.top += delta
    }
    if (
      typeof parent.style.height !== 'number' &&
      parent.style.height !== 'fill'
    ) {
      parent.layout.height = Math.max(0, parent.layout.height + delta)
    }
  }
}

export function applyTables(
  node: LayoutNode,
  computeLayout?: (root: LayoutNode, options?: ComputeLayoutOptions) => void
) {
  if (node.table?.kind === 'table')
    layoutTable(node, node.table.tableLayout, computeLayout)
  for (const child of node.children) applyTables(child, computeLayout)
}

/** Slot assignment only (no CSS grid). */
export function placeTable(table: LayoutNode, _tableLayout?: string) {
  if (table.table?.kind !== 'table') return
  formTable(table)
}
