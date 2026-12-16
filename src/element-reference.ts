/**
 * `element(#id)` in `background-image` and `mask-image`, like CSS's
 * `element()` (Images 4): an element of the image, drawn again as an image,
 * e.g. a word repeated as a pattern, or a composition used as a mask.
 *
 * The element with the `id` is drawn where it is, in a group with an `id`,
 * and the backgrounds draw it again with `<use>`. Where it is is only known
 * once it's drawn, so `resolveElementReferences()` moves the copies to their
 * place in the end.
 */

import type { LayoutNode } from './layout-engine/index.js'

export interface ElementReferences {
  /** The nodes of the elements with an `id`, of the pass. */
  nodes: Map<string, LayoutNode>
  /** The ids that `element()` refers to. */
  referenced: Set<string>
  /** Where the referenced elements are drawn, by id. */
  positions: Map<string, [number, number]>
}

const ELEMENT = /^element\(\s*#([^\s)]+)\s*\)$/i

/** The id that an image refers to with `element(#id)`. */
export function getElementReference(image: string) {
  return ELEMENT.exec(image.trim())?.[1]
}

/**
 * The `id` of the group of a referenced element: the id with every character
 * other than letters, digits and `-` escaped as `_<hex>_`, so distinct ids
 * stay distinct and none can close the attribute.
 */
export function getElementGroupId(id: string) {
  return `satori_el-${id.replace(
    /[^a-zA-Z0-9-]/gu,
    (char) => `_${char.codePointAt(0).toString(16)}_`
  )}`
}

const PLACEHOLDER = 'data-satori-element'

/**
 * A copy of the element in the coordinates of a tile, scaled from its size to
 * the size of the image.
 */
export function buildElementUse(id: string, scaleX: number, scaleY: number) {
  // Only the escaped id is written, which has no quotes or brackets.
  const group = getElementGroupId(id)
  return `<use href="#${group}" ${PLACEHOLDER}="${group}" data-satori-scale="${Number(
    scaleX
  )} ${Number(scaleY)}"/>`
}

/** Moves the copies of elements to the origin of their tiles. */
export function resolveElementReferences(
  svg: string,
  references: ElementReferences
) {
  if (!svg.includes(PLACEHOLDER)) return svg
  const positions = new Map<string, [number, number]>()
  for (const [id, position] of references.positions) {
    positions.set(getElementGroupId(id), position)
  }
  return svg.replace(
    new RegExp(`${PLACEHOLDER}="([^"]*)" data-satori-scale="([^"]*)"`, 'g'),
    (_, group: string, scale: string) => {
      const [x, y] = positions.get(group) || [0, 0]
      const [sx, sy] = scale.split(' ').map(Number)
      return `transform="matrix(${sx},0,0,${sy},${-x * sx},${-y * sy})"`
    }
  )
}
