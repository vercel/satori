/**
 * Draws the `<text>` elements of inline SVGs as the paths of their glyphs,
 * with the fonts of Satori, because SVG renderers may not have them.
 */

import type { ReactElement } from 'react'
import type FontLoader from '../font.js'
import { getSyntheticBoldWidth, type FontWeight } from '../font.js'
import type { Locale } from '../language.js'
import {
  escapeXMLAttribute,
  isReactElement,
  lengthToNumber,
  normalizeChildren,
} from '../utils.js'

/** The inherited properties of SVG text. */
export interface SVGTextStyle {
  fontFamily: string[]
  fontSize: number
  fontWeight: number
  fontStyle: string
  letterSpacing: number
  textAnchor: string
  dominantBaseline: string
  /** The fill, for synthetic bold glyphs which are stroked with it. */
  fill: string
}

export interface SVGTextContext {
  font: FontLoader
  locale?: Locale
  style: SVGTextStyle
}

/** The properties of `SVGTextStyle` as attributes and in styles. */
const TEXT_PROPERTIES = {
  fontFamily: 'fontFamily',
  'font-family': 'fontFamily',
  fontSize: 'fontSize',
  'font-size': 'fontSize',
  fontWeight: 'fontWeight',
  'font-weight': 'fontWeight',
  fontStyle: 'fontStyle',
  'font-style': 'fontStyle',
  letterSpacing: 'letterSpacing',
  'letter-spacing': 'letterSpacing',
  textAnchor: 'textAnchor',
  'text-anchor': 'textAnchor',
  dominantBaseline: 'dominantBaseline',
  'dominant-baseline': 'dominantBaseline',
  fill: 'fill',
} as const

/** Attributes that position text, which aren't kept on the paths. */
const POSITION_ATTRIBUTES = new Set(['x', 'y', 'dx', 'dy', 'rotate'])

/** Whether an attribute is only about text, so it isn't kept on paths. */
export function isSVGTextProperty(name: string) {
  return (
    (name in TEXT_PROPERTIES && name !== 'fill') ||
    POSITION_ATTRIBUTES.has(name)
  )
}

function parseFontFamily(value: string) {
  return value
    .split(',')
    .map((name) =>
      name
        .trim()
        .replace(/(^['"])|(['"]$)/g, '')
        .toLowerCase()
    )
    .filter(Boolean)
}

export function parseFontWeight(value: unknown, inherited = 400) {
  if (typeof value === 'number') return value
  const weight = String(value).trim().toLowerCase()
  if (weight === 'normal') return 400
  if (weight === 'bold') return 700
  // https://drafts.csswg.org/css-fonts/#relative-weights
  if (weight === 'bolder') {
    return inherited < 350 ? 400 : inherited < 550 ? 700 : 900
  }
  if (weight === 'lighter') {
    return inherited < 550 ? 100 : inherited < 750 ? 400 : 700
  }
  const number = Number(weight)
  return Number.isFinite(number) && number >= 1 && number <= 1000
    ? number
    : inherited
}

/**
 * The text style of an element, from its attributes and then its style, which
 * takes precedence like in browsers. `resolve` resolves `var()` in values.
 */
export function getSVGTextStyle(
  props: Record<string, unknown>,
  style: Record<string, unknown> | undefined,
  inherited: SVGTextStyle,
  resolve: (value: unknown) => unknown
): SVGTextStyle {
  let result: SVGTextStyle | undefined
  for (const source of [props, style]) {
    if (!source) continue
    for (const key in source) {
      const name = TEXT_PROPERTIES[key as keyof typeof TEXT_PROPERTIES]
      if (!name) continue
      const value = resolve(source[key])
      if (value === undefined || value === null || value === '') continue
      if (String(value).trim() === 'inherit') continue
      result ||= { ...inherited }
      switch (name) {
        case 'fontFamily': {
          const families = parseFontFamily(String(value))
          if (families.length) result.fontFamily = families
          break
        }
        case 'fontSize': {
          const size = lengthToNumber(
            value as string | number,
            inherited.fontSize,
            inherited.fontSize,
            {},
            true
          )
          if (size !== undefined && size >= 0) result.fontSize = size
          break
        }
        case 'fontWeight':
          result.fontWeight = parseFontWeight(value, inherited.fontWeight)
          break
        case 'fontStyle':
          result.fontStyle = /^(italic|oblique)/i.test(String(value).trim())
            ? 'italic'
            : 'normal'
          break
        case 'letterSpacing': {
          const spacing =
            String(value).trim() === 'normal'
              ? 0
              : lengthToNumber(
                  value as string | number,
                  result.fontSize,
                  result.fontSize,
                  {}
                )
          if (spacing !== undefined) result.letterSpacing = spacing
          break
        }
        default:
          result[name] = String(value).trim()
      }
    }
  }
  return result || inherited
}

/** The first number of a list of lengths, like `x="10 20"`. */
function firstLength(value: unknown, fontSize: number) {
  if (value === undefined || value === null) return
  const first = String(value)
    .trim()
    .split(/[\s,]+/)[0]
  if (!first) return
  return lengthToNumber(first, fontSize, fontSize, {})
}

/**
 * The offset of the alphabetic baseline from the position of text, for its
 * `dominant-baseline`.
 */
function baselineOffset(
  baseline: string,
  engine: ReturnType<FontLoader['getEngine']>
) {
  switch (baseline) {
    case 'middle':
      return engine.xHeight() / 2
    case 'central':
      return (engine.ascent() - engine.descent()) / 2
    case 'hanging':
      return engine.ascent() * 0.8
    case 'text-before-edge':
    case 'text-top':
      return engine.ascent()
    case 'text-after-edge':
    case 'text-bottom':
    case 'ideographic':
      return -engine.descent()
    case 'mathematical':
      return engine.ascent() / 2
    default:
      return 0
  }
}

interface Piece {
  text: string
  style: SVGTextStyle
  x: number
  y: number
  width: number
  chunk: number
}

/**
 * Collapses white space like `xml:space="default"`: newlines are removed,
 * tabs become spaces and consecutive spaces are collapsed.
 */
function collapse(text: string) {
  return text.replace(/[\r\n]/g, '').replace(/[\t ]+/g, ' ')
}

/**
 * Converts a `<text>` element to a group of paths, with the attributes of the
 * element that aren't about text. `serialize` serializes the attributes and
 * children of an element that isn't text, `wrap` serializes a group with the
 * remaining attributes of an element (`<text>` or `<tspan>`) around content.
 */
export function renderSVGText(
  node: ReactElement,
  context: SVGTextContext,
  getStyle: (element: ReactElement, inherited: SVGTextStyle) => SVGTextStyle,
  wrap: (element: ReactElement, content: string) => string
): string {
  const pieces: Piece[] = []
  // The piece of each text child in order, if it has any text.
  const slots: (Piece | undefined)[] = []
  const anchors: string[] = []
  const pen = { x: 0, y: 0 }
  let chunk = -1

  // The first pass lays out the pieces of text, the second one draws them.
  const layoutElement = (element: ReactElement, inherited: SVGTextStyle) => {
    const props = (element.props || {}) as Record<string, unknown>
    const style = getStyle(element, inherited)
    const x = firstLength(props.x, style.fontSize)
    const y = firstLength(props.y, style.fontSize)
    const dx = firstLength(props.dx, style.fontSize) ?? 0
    const dy = firstLength(props.dy, style.fontSize) ?? 0
    if (x !== undefined || chunk < 0) {
      // An absolute position starts a new chunk, which is anchored as a whole.
      chunk++
      anchors[chunk] = style.textAnchor
      pen.x = x ?? pen.x
    }
    if (y !== undefined) pen.y = y
    pen.x += dx
    pen.y += dy

    for (const child of normalizeChildren(props.children)) {
      if (typeof child === 'string' || typeof child === 'number') {
        let text = collapse(String(child))
        // Spaces at the start of the text, and after other spaces, are
        // removed.
        const previous = pieces[pieces.length - 1]
        if (!previous || previous.text.endsWith(' ')) {
          text = text.replace(/^ /, '')
        }
        if (!text) {
          slots.push(undefined)
          continue
        }
        const piece = { text, style, x: pen.x, y: pen.y, width: 0, chunk }
        slots.push(piece)
        piece.width = measurePiece(piece, context)
        pieces.push(piece)
        pen.x += piece.width
      } else if (isReactElement(child) && child.type === 'tspan') {
        layoutElement(child as ReactElement, style)
      }
    }
  }
  layoutElement(node, context.style)

  // And so are spaces at the end.
  const last = pieces[pieces.length - 1]
  if (last?.text.endsWith(' ')) {
    last.text = last.text.slice(0, -1)
    last.width = measurePiece(last, context)
  }

  // The shift of each chunk for its `text-anchor`.
  const shifts = anchors.map((anchor, index) => {
    const inChunk = pieces.filter((piece) => piece.chunk === index)
    if (!inChunk.length) return 0
    const start = Math.min(...inChunk.map((piece) => piece.x))
    const end = Math.max(...inChunk.map((piece) => piece.x + piece.width))
    if (anchor === 'middle') return -(end - start) / 2
    if (anchor === 'end') return -(end - start)
    return 0
  })

  let slot = 0
  const drawElement = (element: ReactElement): string => {
    const props = (element.props || {}) as Record<string, unknown>
    let content = ''
    for (const child of normalizeChildren(props.children)) {
      if (typeof child === 'string' || typeof child === 'number') {
        const piece = slots[slot++]
        if (piece) content += drawPiece(piece, shifts[piece.chunk], context)
      } else if (isReactElement(child) && child.type === 'tspan') {
        content += drawElement(child as ReactElement)
      }
    }
    return wrap(element, content)
  }
  return drawElement(node)
}

function getEngine(style: SVGTextStyle, context: SVGTextContext) {
  return context.font.getEngine(
    style.fontSize,
    'normal',
    {
      fontFamily: style.fontFamily,
      fontWeight: style.fontWeight as FontWeight,
      fontStyle: style.fontStyle as 'normal' | 'italic',
    },
    context.locale
  )
}

function measurePiece(piece: Piece, context: SVGTextContext) {
  return getEngine(piece.style, context).measure(piece.text, {
    fontSize: piece.style.fontSize,
    letterSpacing: piece.style.letterSpacing,
  })
}

function drawPiece(piece: Piece, shift: number, context: SVGTextContext) {
  if (!piece.text || !piece.style.fontSize) return ''
  const engine = getEngine(piece.style, context)
  const { path, boldPath } = engine.getSVG(piece.text, {
    fontSize: piece.style.fontSize,
    left: piece.x + shift,
    top: piece.y + baselineOffset(piece.style.dominantBaseline, engine),
    letterSpacing: piece.style.letterSpacing,
  })
  let result = path ? `<path d="${path}"/>` : ''
  if (boldPath) {
    // Synthetic bold glyphs are stroked with their fill.
    result += `<path d="${boldPath}" stroke="${escapeXMLAttribute(
      piece.style.fill
    )}" stroke-width="${getSyntheticBoldWidth(piece.style.fontSize)}"/>`
  }
  return result
}
