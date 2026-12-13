/**
 * Vertical `writing-mode` (`vertical-rl`, `vertical-lr`, `sideways-rl` and
 * `sideways-lr`), for horizontal scripts: the content of the element is laid
 * out horizontally in a box of its own, turned by 90°, like glyphs set
 * sideways. Upright glyphs (`text-orientation: upright`) aren't supported, and
 * `vertical-lr` stacks lines like `vertical-rl`.
 *
 * The first layout pass finds the size of the content; the second gives it to
 * the element where its width or height is auto, and lays the content out in
 * the element's height where it isn't.
 */

import type { LayoutNode } from './layout-engine/index.js'

/** The prop of the box of the content, with the id of its element. */
export const VERTICAL_PROP = '__satoriVertical'

export interface VerticalWriting {
  /** The elements with a vertical writing mode of the pass, by id. */
  elements: Map<
    string,
    {
      node: LayoutNode
      inner?: LayoutNode
      autoWidth: boolean
      autoHeight: boolean
    }
  >
  /** The sizes from the first pass, by element id. */
  sizes?: Map<string, { width?: number; height?: number; inlineSize?: number }>
}

/** The sizes for the second pass, or none without vertical elements. */
export function getVerticalSizes(vertical: VerticalWriting) {
  const sizes: NonNullable<VerticalWriting['sizes']> = new Map()
  for (const [
    id,
    { node, inner, autoWidth, autoHeight },
  ] of vertical.elements) {
    if (!inner) continue
    const { padding, border, height } = node.layout
    if (!padding || !border) continue
    const isBorderBox = node.style.boxSizing === 'border-box'
    const paddingX = padding.left + padding.right + border.left + border.right
    const paddingY = padding.top + padding.bottom + border.top + border.bottom
    sizes.set(id, {
      // The turned content: its height across, its width along.
      width: autoWidth
        ? inner.layout.height + (isBorderBox ? paddingX : 0)
        : undefined,
      height: autoHeight
        ? inner.layout.width + (isBorderBox ? paddingY : 0)
        : undefined,
      inlineSize: autoHeight ? undefined : height - paddingY,
    })
  }
  return sizes.size ? sizes : undefined
}
