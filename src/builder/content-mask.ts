/**
 * When there is border radius, the content area should be clipped by the
 * inner path of border + padding. This applies to <img> element as well as any
 * child element inside a `overflow: hidden` container.
 */

import { buildXMLString } from '../utils.js'
import border from './border.js'

export default function contentMask(
  {
    id,
    left,
    top,
    width,
    height,
    matrix,
    borderOnly,
  }: {
    id: string
    left: number
    top: number
    width: number
    height: number
    matrix: string | undefined
    borderOnly?: boolean
  },
  style: Record<string, number | string>
) {
  const offsetLeft =
    ((style.borderLeftWidth as number) || 0) +
    (borderOnly ? 0 : (style.paddingLeft as number) || 0)
  const offsetTop =
    ((style.borderTopWidth as number) || 0) +
    (borderOnly ? 0 : (style.paddingTop as number) || 0)
  const offsetRight =
    ((style.borderRightWidth as number) || 0) +
    (borderOnly ? 0 : (style.paddingRight as number) || 0)
  const offsetBottom =
    ((style.borderBottomWidth as number) || 0) +
    (borderOnly ? 0 : (style.paddingBottom as number) || 0)

  const contentArea = {
    x: left + offsetLeft,
    y: top + offsetTop,
    width: width - offsetLeft - offsetRight,
    height: height - offsetTop - offsetBottom,
  }

  const contentRect = buildXMLString('rect', {
    ...contentArea,
    fill: '#fff',
    // add transformation matrix to mask if overflow is hidden AND a
    // transformation style is defined, otherwise children will be clipped
    // incorrectly
    transform:
      style.overflow === 'hidden' && style.transform && matrix
        ? matrix
        : undefined,
  })
  // The region of the mask is the box, transformed with it. Without one, it
  // depends on the bounding boxes of the masked elements, which renderers like
  // librsvg compute without their transforms.
  const region = transformedBounds({ left, top, width, height }, matrix)
  const _contentMask = buildXMLString(
    'mask',
    {
      id,
      maskUnits: 'userSpaceOnUse',
      x: region.left,
      y: region.top,
      width: region.width,
      height: region.height,
    },
    // The mask of the ancestors is in their coordinates, so it isn't
    // transformed with the element.
    (style._inheritedMaskId
      ? buildXMLString(
          'g',
          { mask: `url(#${style._inheritedMaskId})` },
          contentRect
        )
      : contentRect) +
      border(
        {
          left,
          top,
          width,
          height,
          props: {
            transform: matrix ? matrix : undefined,
          },
          asContentMask: true,
          maskBorderOnly: borderOnly,
        },
        style
      )
  )

  return _contentMask
}

/** The bounds of a box transformed by a `matrix(a, b, c, d, e, f)`. */
function transformedBounds(
  box: { left: number; top: number; width: number; height: number },
  matrix: string | undefined
) {
  const values = matrix?.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number)
  if (!values || values.length !== 6 || values.some(Number.isNaN)) return box
  const [a, b, c, d, e, f] = values
  const xs: number[] = []
  const ys: number[] = []
  for (const x of [box.left, box.left + box.width]) {
    for (const y of [box.top, box.top + box.height]) {
      xs.push(a * x + c * y + e)
      ys.push(b * x + d * y + f)
    }
  }
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return {
    left,
    top,
    width: Math.max(...xs) - left,
    height: Math.max(...ys) - top,
  }
}
