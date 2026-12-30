import { lengthToNumber, splitEffects } from '../utils.js'
import { default as buildBorderRadius } from '../builder/border-radius.js'
import { getStylesForProperty } from 'css-to-react-native'
import { parseShapeFunction } from './shape-function.js'

const regexMap = {
  circle: /circle\((.+)\)/,
  ellipse: /ellipse\((.+)\)/,
  path: /path\((.+)\)/,
  polygon: /polygon\((.+)\)/,
  inset: /inset\((.+)\)/,
  shape: /shape\((.+)\)/,
}

export function createShapeParser(
  {
    width,
    height,
  }: {
    width: number
    height: number
  },
  style: Record<string, string | number>,
  inheritedStyle: Record<string, string | number>
) {
  function parseCircle(str: string) {
    const res = str.match(regexMap['circle'])

    if (!res) return null

    const [, value] = res
    const [radius, pos = ''] = value.split('at').map((v) => v.trim())
    const { x, y } = resolvePosition(pos, width, height)

    return {
      type: 'circle',
      r: lengthToNumber(
        radius,
        inheritedStyle.fontSize as number,
        Math.sqrt(Math.pow(width, 2) + Math.pow(height, 2)) / Math.sqrt(2),
        inheritedStyle,
        true
      ),
      cx: lengthToNumber(
        x,
        inheritedStyle.fontSize as number,
        width,
        inheritedStyle,
        true
      ),
      cy: lengthToNumber(
        y,
        inheritedStyle.fontSize as number,
        height,
        inheritedStyle,
        true
      ),
    }
  }
  function parseEllipse(str: string) {
    const res = str.match(regexMap['ellipse'])

    if (!res) return null

    const [, value] = res
    const [radius, pos = ''] = value.split('at').map((v) => v.trim())
    const [rx, ry] = radius.split(' ')
    const { x, y } = resolvePosition(pos, width, height)

    return {
      type: 'ellipse',
      rx: lengthToNumber(
        rx || '50%',
        inheritedStyle.fontSize as number,
        width,
        inheritedStyle,
        true
      ),
      ry: lengthToNumber(
        ry || '50%',
        inheritedStyle.fontSize as number,
        height,
        inheritedStyle,
        true
      ),
      cx: lengthToNumber(
        x,
        inheritedStyle.fontSize as number,
        width,
        inheritedStyle,
        true
      ),
      cy: lengthToNumber(
        y,
        inheritedStyle.fontSize as number,
        height,
        inheritedStyle,
        true
      ),
    }
  }
  function parsePath(str: string) {
    const res = str.match(regexMap['path'])

    if (!res) return null

    const [fillRule, d] = resolveFillRule(res[1])

    return {
      type: 'path',
      d,
      'fill-rule': fillRule,
    }
  }
  function parsePolygon(str: string) {
    const res = str.match(regexMap['polygon'])

    if (!res) return null

    const [fillRule, points] = resolveFillRule(res[1])

    return {
      type: 'polygon',
      'fill-rule': fillRule,
      // Points are separated by commas, and their coordinates by spaces, but
      // not in math functions like `calc(100% - 10px)`.
      points: splitEffects(points)
        .map((v) =>
          splitEffects(v, /\s/)
            .filter(Boolean)
            .map((k, i) =>
              lengthToNumber(
                k,
                inheritedStyle.fontSize as number,
                i === 0 ? width : height,
                inheritedStyle,
                true
              )
            )
            .join(' ')
        )
        .join(','),
    }
  }
  function parseInset(str: string) {
    const res = str.match(regexMap['inset'])

    if (!res) return null

    const [inset, radius] = (
      res[1].includes('round') ? res[1] : `${res[1].trim()} round 0`
    ).split('round')
    const radiusMap = getStylesForProperty('borderRadius', radius, true)
    const r = Object.values(radiusMap)
      .map((s) => String(s))
      .map(
        (s, i) =>
          lengthToNumber(
            s,
            inheritedStyle.fontSize as number,
            i === 0 || i === 2 ? height : width,
            inheritedStyle,
            true
          ) || 0
      )
    const offsets = Object.values(getStylesForProperty('margin', inset, true))
      .map((s) => String(s))
      .map(
        (s, i) =>
          lengthToNumber(
            s,
            inheritedStyle.fontSize as number,
            i === 0 || i === 2 ? height : width,
            inheritedStyle,
            true
          ) || 0
      )
    const x = offsets[3]
    const y = offsets[0]
    const w = width - (offsets[1] + offsets[3])
    const h = height - (offsets[0] + offsets[2])

    if (r.some((v) => v > 0)) {
      const d = buildBorderRadius(
        { left: x, top: y, width: w, height: h },
        { ...style, ...radiusMap }
      )

      return { type: 'path', d }
    }

    return {
      type: 'rect',
      x,
      y,
      width: w,
      height: h,
    }
  }
  function parseShape(str: string) {
    if (!regexMap.shape.test(str)) return null
    return parseShapeFunction(str, width, height, inheritedStyle)
  }

  return {
    parseCircle,
    parseEllipse,
    parsePath,
    parsePolygon,
    parseInset,
    parseShape,
  }
}

function resolveFillRule(str: string) {
  const [, fillRule = 'nonzero', d] =
    str.replace(/('|")/g, '').match(/^(nonzero|evenodd)?,?(.+)/) || []

  return [fillRule, d]
}

function resolvePosition(position: string, xDelta: number, yDelta: number) {
  const pos = position.trim().split(/\s+/)
  if (pos.length === 1) pos.push('center')
  if (
    ['top', 'bottom'].includes(pos[0]) ||
    ['left', 'right'].includes(pos[1])
  ) {
    pos.reverse()
  }

  const resolveValue = (value: string, delta: number) => {
    if (value === 'left' || value === 'top') return 0
    if (value === 'right' || value === 'bottom') return delta
    if (value === 'center') return delta / 2
    return value || '50%'
  }

  return {
    x: resolveValue(pos[0], xDelta),
    y: resolveValue(pos[1], yDelta),
  }
}
