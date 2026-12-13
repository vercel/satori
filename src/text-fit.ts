/**
 * `--satori-text-fit` (spec/index.html): sets the font size of an element so
 * that its text fills the width of its content box, like the fit-text
 * proposal of CSS (`text-grow` and `text-shrink`).
 *
 * The first layout pass finds the content width of each fitted element and
 * the max-content width of its text, at its own font size. The second pass
 * scales the font size, and the lengths that go with it, by their ratio, so
 * the longest line fills the width exactly.
 */

import type { LayoutNode } from './layout-engine/index.js'

export const TEXT_FIT = '--satori-text-fit'

export interface TextFitValue {
  /** `fit` grows or shrinks the text, `grow` only grows it, `shrink` only
   * shrinks it. */
  mode: 'fit' | 'grow' | 'shrink'
  /** Whether the text also fits in the height of the content box. */
  contain: boolean
}

export interface TextFit {
  /** The fitted elements of the pass, by their id. */
  elements: Map<string, { node: LayoutNode } & TextFitValue>
  /** The scales of the font sizes, by element id, for the second pass. */
  scales?: Map<string, number>
}

export function parseTextFit(value: string): TextFitValue | undefined {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (!words.length || (words.length === 1 && words[0] === 'none')) return
  let mode: TextFitValue['mode'] | undefined
  let contain = false
  for (const word of words) {
    if (word === 'fit' || word === 'grow' || word === 'shrink') {
      if (mode) throw invalid(value)
      mode = word
    } else if (word === 'contain' && !contain) {
      contain = true
    } else {
      throw invalid(value)
    }
  }
  return { mode: mode || 'fit', contain }
}

function invalid(value: string) {
  return new Error(`Invalid \`${TEXT_FIT}\` value: "${value}".`)
}

/**
 * The scales of the font sizes of the fitted elements of a pass, or none if
 * nothing changes.
 */
export function getTextFitScales(textFit: TextFit) {
  const scales = new Map<string, number>()
  for (const [id, { node, mode, contain }] of textFit.elements) {
    const { width, height, padding, border } = node.layout
    if (!padding || !border) continue
    const contentWidth =
      width - padding.left - padding.right - border.left - border.right
    const contentHeight =
      height - padding.top - padding.bottom - border.top - border.bottom
    const text = measureText(node)
    if (!text || text.width <= 0 || contentWidth <= 0) continue

    // A little less than the exact ratio, so that rounding doesn't wrap the
    // longest line.
    let scale = (contentWidth - 0.05) / text.width
    if (contain && text.height > 0 && contentHeight > 0) {
      scale = Math.min(scale, contentHeight / text.height)
    }
    if (mode === 'grow') scale = Math.max(scale, 1)
    if (mode === 'shrink') scale = Math.min(scale, 1)
    if (Number.isFinite(scale) && scale > 0 && Math.abs(scale - 1) > 1e-4) {
      scales.set(id, scale)
    }
  }
  return scales.size ? scales : undefined
}

/**
 * The max-content size of the text in a node: the widest of its paragraphs,
 * without soft wraps, and their heights added up.
 */
function measureText(node: LayoutNode) {
  let width = 0
  let height = 0
  let found = false
  const visit = (current: LayoutNode) => {
    if (current.measure) {
      const size = current.measure(Infinity, NaN, [], false)
      width = Math.max(width, size.width)
      height += size.height
      found = true
      return
    }
    for (const child of current.children) visit(child)
  }
  visit(node)
  return found ? { width, height } : undefined
}
