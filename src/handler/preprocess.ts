import type { ReactElement, ReactNode, Fragment } from 'react'
import { Fragment as FragmentSymbol } from '../jsx/jsx-runtime.js'
import { resolveImageData, cache } from './image.js'
import { convertColors as convertColorValues } from '../parser/color.js'
import {
  extractCustomProperties,
  mergeVariables,
  resolveVariables,
  type CSSVariables,
} from './variables.js'
import {
  buildXMLString,
  escapeXMLText,
  isReactElement,
  parseViewBox,
  midline,
} from '../utils.js'
import { getShapeLength } from '../parser/path-length.js'
import {
  getSVGTextStyle,
  isSVGTextProperty,
  renderSVGText,
  type SVGTextContext,
} from './svg-text.js'

// Based on
// https://raw.githubusercontent.com/facebook/react/master/packages/react-dom/src/shared/possibleStandardNames.js
const ATTRIBUTE_MAPPING = {
  accentHeight: 'accent-height',
  alignmentBaseline: 'alignment-baseline',
  arabicForm: 'arabic-form',
  baselineShift: 'baseline-shift',
  capHeight: 'cap-height',
  clipPath: 'clip-path',
  clipRule: 'clip-rule',
  colorInterpolation: 'color-interpolation',
  colorInterpolationFilters: 'color-interpolation-filters',
  colorProfile: 'color-profile',
  colorRendering: 'color-rendering',
  dominantBaseline: 'dominant-baseline',
  enableBackground: 'enable-background',
  fillOpacity: 'fill-opacity',
  fillRule: 'fill-rule',
  floodColor: 'flood-color',
  floodOpacity: 'flood-opacity',
  fontFamily: 'font-family',
  fontSize: 'font-size',
  fontSizeAdjust: 'font-size-adjust',
  fontStretch: 'font-stretch',
  fontStyle: 'font-style',
  fontVariant: 'font-variant',
  fontWeight: 'font-weight',
  glyphName: 'glyph-name',
  glyphOrientationHorizontal: 'glyph-orientation-horizontal',
  glyphOrientationVertical: 'glyph-orientation-vertical',
  horizAdvX: 'horiz-adv-x',
  horizOriginX: 'horiz-origin-x',
  href: 'href',
  imageRendering: 'image-rendering',
  letterSpacing: 'letter-spacing',
  lightingColor: 'lighting-color',
  markerEnd: 'marker-end',
  markerMid: 'marker-mid',
  markerStart: 'marker-start',
  overlinePosition: 'overline-position',
  overlineThickness: 'overline-thickness',
  paintOrder: 'paint-order',
  panose1: 'panose-1',
  pointerEvents: 'pointer-events',
  renderingIntent: 'rendering-intent',
  shapeRendering: 'shape-rendering',
  stopColor: 'stop-color',
  stopOpacity: 'stop-opacity',
  strikethroughPosition: 'strikethrough-position',
  strikethroughThickness: 'strikethrough-thickness',
  strokeDasharray: 'stroke-dasharray',
  strokeDashoffset: 'stroke-dashoffset',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
  strokeMiterlimit: 'stroke-miterlimit',
  strokeOpacity: 'stroke-opacity',
  strokeWidth: 'stroke-width',
  textAnchor: 'text-anchor',
  textDecoration: 'text-decoration',
  textRendering: 'text-rendering',
  underlinePosition: 'underline-position',
  underlineThickness: 'underline-thickness',
  unicodeBidi: 'unicode-bidi',
  unicodeRange: 'unicode-range',
  unitsPerEm: 'units-per-em',
  vAlphabetic: 'v-alphabetic',
  vHanging: 'v-hanging',
  vIdeographic: 'v-ideographic',
  vMathematical: 'v-mathematical',
  vectorEffect: 'vector-effect',
  vertAdvY: 'vert-adv-y',
  vertOriginX: 'vert-origin-x',
  vertOriginY: 'vert-origin-y',
  wordSpacing: 'word-spacing',
  writingMode: 'writing-mode',
  xHeight: 'x-height',
  xlinkActuate: 'xlink:actuate',
  xlinkArcrole: 'xlink:arcrole',
  xlinkHref: 'xlink:href',
  xlinkRole: 'xlink:role',
  xlinkShow: 'xlink:show',
  xlinkTitle: 'xlink:title',
  xlinkType: 'xlink:type',
  xmlBase: 'xml:base',
  xmlLang: 'xml:lang',
  xmlSpace: 'xml:space',
  xmlnsXlink: 'xmlns:xlink',
} as const

/**
 * Scales the lengths of `stroke-dasharray` or `stroke-dashoffset` without
 * units, which are in user units like `pathLength`.
 */
function scaleDashes(value: unknown, scale: number) {
  if (typeof value === 'number') return value * scale
  if (typeof value !== 'string') return value
  return value.replace(
    /(^|[\s,])([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px)?(?=$|[\s,])/gi,
    (_, separator: string, number: string) =>
      separator + Math.round(parseFloat(number) * scale * 1000) / 1000
  )
}

/** The properties of the style of an `<svg>` that its content inherits. */
const SVG_PAINT_PROPERTIES = [
  'fill',
  'fillOpacity',
  'fillRule',
  'stroke',
  'strokeWidth',
  'strokeOpacity',
  'strokeLinecap',
  'strokeLinejoin',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'paintOrder',
  'shapeRendering',
] as const

// The original characters make SVG suitable for a data URL. Ampersands are
// additionally encoded so inner XML entities survive the enclosing SVG parse.
const EMBEDDED_SVG_DATA_URL_SYMBOLS = /[\r\n%#()<>?[\\\]^`{|}"'&]/g

/**
 * Resolves `currentColor` in an attribute or style value, and converts colors
 * that SVG renderers may not support.
 */
function resolveSVGColors(
  value: unknown,
  currentColor: string,
  convertColors: boolean
) {
  if (typeof value !== 'string') return value
  if (value.toLowerCase() === 'currentcolor') return currentColor
  return convertColors ? convertColorValues(value, currentColor) : value
}

/**
 * After `z`, a command other than a move starts a subpath where the closed one
 * started, which resvg can't parse: it panics and ends the process. `m0 0`
 * moves to that point first, which doesn't change the path.
 */
function normalizePathData(data: string) {
  return data.replace(/[zZ](?=\s*[a-ln-yA-LN-Y])/g, '$&m0 0')
}

/**
 * Resolves `var()` in an attribute or style value, like browsers do for
 * presentation attributes. A value that is invalid then is `undefined`, and
 * left out.
 */
function resolveSVGVariables(value: unknown, variables: CSSVariables) {
  if (typeof value !== 'string' || !value.includes('var(')) return value
  const resolved = resolveVariables(value, variables)
  return typeof resolved === 'string' && !resolved.trim() ? undefined : resolved
}

/** The variables of an element of an SVG, with the inherited ones. */
function getSVGVariables(style: unknown, inherited: CSSVariables) {
  if (!style || typeof style !== 'object') return inherited
  const { variables } = extractCustomProperties(
    style as Record<string, string | number>
  )
  return Object.keys(variables).length
    ? mergeVariables(inherited, variables)
    : inherited
}

/** The data URIs of the images of an SVG, by the `href` of `<image>`. */
type SVGImages = Map<string, string | undefined>

/**
 * Loads the images of the `<image>` elements of an SVG, by their `href` with
 * its variables, as the SVG is then serialized synchronously. They're usually
 * in the cache already, as they're loaded before layout.
 */
async function resolveSVGImages(
  node: ReactNode,
  inheritedVariables: CSSVariables
): Promise<SVGImages> {
  const hrefs = new Set<string>()
  const walk = (element: ReactNode, inherited: CSSVariables) => {
    if (!element || typeof element !== 'object') return
    if (Array.isArray(element)) {
      for (const child of element) walk(child, inherited)
      return
    }
    const { children, style, href, xlinkHref } =
      (element as ReactElement).props || {}
    const variables = getSVGVariables(style, inherited)
    if ((element as ReactElement).type === 'image') {
      for (const value of [href, xlinkHref]) {
        const resolved = resolveSVGVariables(value, variables)
        if (resolved !== undefined && resolved !== null && resolved !== '') {
          hrefs.add(String(resolved))
        }
      }
    }
    walk(children, variables)
  }
  walk(node, inheritedVariables)

  const images: SVGImages = new Map()
  await Promise.all(
    Array.from(hrefs, async (href) => {
      // Loaded before layout, unless another render cleared the cache since.
      const data = cache.get(href) ?? (await resolveImageData(href))
      images.set(href, data[0])
    })
  )
  return images
}

function translateSVGNodeToSVGString(
  node:
    | ReactElement
    | string
    | typeof Fragment
    | (ReactElement | string | typeof Fragment)[],
  inheritedColor: string,
  convertColors: boolean,
  inheritedVariables: CSSVariables = {},
  text?: SVGTextContext,
  images?: SVGImages
): string {
  if (!node) return ''
  if (Array.isArray(node)) {
    return node
      .map((n) =>
        translateSVGNodeToSVGString(
          n,
          inheritedColor,
          convertColors,
          inheritedVariables,
          text,
          images
        )
      )
      .join('')
  }
  if (typeof node !== 'object') return escapeXMLText(node)

  const type = node.type
  const { children, style, ...restProps } = node.props || {}
  const variables = getSVGVariables(style, inheritedVariables)
  const color = resolveSVGVariables(style?.color, variables)
  const currentColor = color
    ? String(resolveSVGColors(color, inheritedColor, convertColors))
    : inheritedColor

  if (type === 'text') {
    if (!text) {
      throw new Error(
        '<text> nodes are not currently supported, please convert them to <path>'
      )
    }
    // Text is drawn as the paths of its glyphs, in groups with the other
    // attributes of the text and its spans.
    const colorOf = (element: ReactElement) => {
      if (element === node) return currentColor
      const value = resolveSVGVariables(element.props?.style?.color, variables)
      return value
        ? String(resolveSVGColors(value, currentColor, convertColors))
        : currentColor
    }
    return renderSVGText(
      node as ReactElement,
      text,
      (element, inherited) => {
        const elementColor = colorOf(element)
        return getSVGTextStyle(
          element.props || {},
          element.props?.style,
          inherited,
          (value) =>
            resolveSVGColors(
              resolveSVGVariables(value, variables),
              elementColor,
              convertColors
            )
        )
      },
      (element, content) => {
        const {
          children: _,
          style: elementStyle,
          ...props
        } = element.props || {}
        return serializeSVGElement(
          'g',
          props,
          elementStyle,
          variables,
          colorOf(element),
          convertColors,
          content,
          isSVGTextProperty
        )
      }
    )
  }

  if ((type as typeof node.type | typeof FragmentSymbol) === FragmentSymbol) {
    return translateSVGNodeToSVGString(
      children,
      currentColor,
      convertColors,
      variables,
      text,
      images
    )
  }

  if (typeof type !== 'string') {
    throw new Error('Only intrinsic elements are supported inside <svg>')
  }

  return serializeSVGElement(
    type,
    restProps,
    style,
    variables,
    currentColor,
    convertColors,
    translateSVGNodeToSVGString(
      children,
      currentColor,
      convertColors,
      variables,
      text && {
        ...text,
        style: getSVGTextStyle(restProps, style, text.style, (value) =>
          resolveSVGColors(
            resolveSVGVariables(value, variables),
            currentColor,
            convertColors
          )
        ),
      },
      images
    ),
    undefined,
    images
  )
}

/**
 * Serializes an element of an SVG with its attributes and style, without the
 * ones that `skip` returns `true` for. The `href` of `<image>` elements is
 * replaced with the data of the image in `images`.
 */
function serializeSVGElement(
  type: string,
  restProps: Record<string, unknown>,
  style: Record<string, unknown> | undefined,
  variables: CSSVariables,
  currentColor: string,
  convertColors: boolean,
  content: string,
  skip?: (name: string) => boolean,
  images?: SVGImages
) {
  const attrs: Record<string, unknown> = {}
  for (const [k, value] of Object.entries(restProps)) {
    if (skip?.(k)) continue
    const withVariables = resolveSVGVariables(value, variables)
    if (withVariables === undefined) continue
    let resolvedValue = resolveSVGColors(
      withVariables,
      currentColor,
      convertColors
    )

    if ((k === 'href' || k === 'xlinkHref') && type === 'image') {
      resolvedValue = images?.get(String(withVariables))
    }
    if (k === 'd' && typeof resolvedValue === 'string') {
      resolvedValue = normalizePathData(resolvedValue)
    }

    const name = ATTRIBUTE_MAPPING[k] || k
    attrs[name] = resolvedValue
  }

  // Dashes are scaled by the `pathLength` of the shape, which renderers like
  // resvg don't support, so they're scaled to its actual length instead.
  let dashScale = 1
  if (attrs.pathLength !== undefined) {
    const pathLength = parseFloat(String(attrs.pathLength))
    const length = getShapeLength(type, attrs)
    if (pathLength > 0 && length !== undefined && length > 0) {
      dashScale = length / pathLength
    }
    delete attrs.pathLength
  }
  if (dashScale !== 1) {
    for (const name of ['stroke-dasharray', 'stroke-dashoffset']) {
      if (attrs[name] !== undefined) {
        attrs[name] = scaleDashes(attrs[name], dashScale)
      }
    }
  }

  if (style) {
    const declarations: string[] = []
    for (const [k, value] of Object.entries(style)) {
      // Custom properties are resolved above.
      if (k.startsWith('--') || skip?.(k)) continue
      let resolved =
        k === 'color' ? currentColor : resolveSVGVariables(value, variables)
      if (resolved === undefined) continue
      if (
        dashScale !== 1 &&
        (k === 'strokeDasharray' || k === 'strokeDashoffset')
      ) {
        resolved = scaleDashes(resolved, dashScale)
      }
      declarations.push(
        `${midline(k)}:${
          k === 'color'
            ? currentColor
            : resolveSVGColors(resolved, currentColor, convertColors)
        }`
      )
    }
    if (declarations.length) attrs.style = declarations.join(';')
  }

  return buildXMLString(type, attrs, content)
}
/**
 * Serializes an SVG `<filter>` of the document with an `id`, for the
 * elements that reference it with `filter: url(#id)`.
 */
export function serializeSVGFilter(
  node: ReactElement,
  id: string,
  inheritedColor: string,
  convertColors: boolean
) {
  return translateSVGNodeToSVGString(
    { ...node, props: { ...node.props, id } } as ReactElement,
    inheritedColor,
    convertColors
  )
}

/**
 * pre process node and resolve absolute link to img data for image element.
 * The SVG `<filter>` elements with an `id` are added to `filters`, the first
 * one for each `id`, like `getElementById()`.
 * @param node ReactNode
 * @returns
 */
export async function preProcessNode(
  node: ReactNode,
  filters?: Map<string, ReactElement>
) {
  const set = new Set<string | Buffer | ArrayBuffer>()
  const walk = (_node: ReactNode) => {
    if (!_node) return
    if (!isReactElement(_node)) return

    if (Array.isArray(_node)) {
      _node.forEach((v) => walk(v))
      return
    } else if (typeof _node === 'object') {
      if (_node.type === 'image') {
        const imageSrc = _node.props.href || _node.props.xlinkHref
        // With variables, it's loaded when the SVG is drawn, see
        // `resolveSVGImages`.
        if (imageSrc && !String(imageSrc).includes('var(')) {
          if (set.has(imageSrc)) {
            // do nothing
          } else {
            set.add(imageSrc)
          }
        }
      } else if (_node.type === 'img') {
        if (set.has(_node.props.src)) {
          // do nothing
        } else {
          set.add(_node.props.src)
        }
      } else if (
        _node.type === 'filter' &&
        filters &&
        typeof _node.props?.id === 'string' &&
        !filters.has(_node.props.id)
      ) {
        filters.set(_node.props.id, _node as ReactElement)
      } else {
        // do nothing
      }
    }

    Array.isArray(_node.props.children)
      ? _node.props.children.map((c) => walk(c))
      : walk(_node.props.children)
  }

  walk(node)

  return Promise.all(Array.from(set).map((s) => resolveImageData(s)))
}

export async function SVGNodeToImage(
  node: ReactElement,
  inheritedColor: string,
  convertColors = true,
  inheritedVariables: CSSVariables = {},
  text?: SVGTextContext
): Promise<string> {
  let {
    viewBox,
    viewbox,
    width,
    height,
    className,
    style,
    children,
    // It transforms the element's box instead, see `layout()`.
    transform: _transform,
    ...restProps
  } = node.props || {}

  viewBox ||= viewbox

  // We directly assign the xmlns attribute here to deduplicate.
  restProps.xmlns = 'http://www.w3.org/2000/svg'

  const variables = getSVGVariables(style, inheritedVariables)
  const color = resolveSVGVariables(style?.color, variables)
  const currentColor = color
    ? String(resolveSVGColors(color, inheritedColor, convertColors))
    : inheritedColor
  const viewBoxSize = parseViewBox(viewBox)

  // ratio = height / width
  const ratio = viewBoxSize ? viewBoxSize[3] / viewBoxSize[2] : null
  // A missing size follows from the other one and the ratio of the viewBox.
  width = width || (ratio && height ? height / ratio : null)
  height = height || (ratio && width ? width * ratio : null)

  // Sizes that are still missing are left out.
  restProps.width = width ?? undefined
  restProps.height = height ?? undefined
  if (viewBox) restProps.viewBox = viewBox

  const attrs: Record<string, unknown> = {}
  for (const [k, value] of Object.entries(restProps)) {
    const resolved = resolveSVGVariables(value, variables)
    if (resolved === undefined) continue
    const name = ATTRIBUTE_MAPPING[k] || k
    attrs[name] = resolveSVGColors(resolved, currentColor, convertColors)
  }
  // Its style overrides its presentation attributes, and is inherited by its
  // content. Other properties, e.g. its size, are of its box.
  if (style && typeof style === 'object') {
    for (const k of SVG_PAINT_PROPERTIES) {
      const value = resolveSVGVariables(style[k], variables)
      if (value === undefined || value === null || value === '') continue
      attrs[ATTRIBUTE_MAPPING[k] || k] = resolveSVGColors(
        value,
        currentColor,
        convertColors
      )
    }
  }

  const images = await resolveSVGImages(children, variables)
  const serializedSVG = buildXMLString(
    'svg',
    attrs,
    translateSVGNodeToSVGString(
      children,
      currentColor,
      convertColors,
      variables,
      text && {
        ...text,
        style: getSVGTextStyle(restProps, style, text.style, (value) =>
          resolveSVGColors(
            resolveSVGVariables(value, variables),
            currentColor,
            convertColors
          )
        ),
      },
      images
    )
  )

  return `data:image/svg+xml;utf8,${serializedSVG.replace(
    EMBEDDED_SVG_DATA_URL_SYMBOLS,
    encodeURIComponent
  )}`
}
