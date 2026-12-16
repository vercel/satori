import { isColor, parseColor, serializeColor } from './color.js'

import { calcDegree, lengthToNumber, splitEffects } from '../utils.js'
import { ASCII_RAMP, type AsciiGlyph } from '../builder/ascii-font.js'

export type BackdropFilter =
  /** `blur(x y)`, a Satori extension, blurs each axis by its own radius. */
  | { type: 'blur'; value: number; y?: number }
  | SatoriFilter
  | {
      type:
        | 'brightness'
        | 'contrast'
        | 'grayscale'
        | 'invert'
        | 'opacity'
        | 'saturate'
        | 'sepia'
      value: number
    }
  | { type: 'hue-rotate'; value: number }
  | {
      type: 'drop-shadow'
      offsetX: number
      offsetY: number
      blurRadius: number
      color: string
    }

/**
 * Filter functions that are Satori extensions, prefixed with `--satori-`: print
 * and photographic effects that SVG filters can draw but CSS has no function
 * for.
 */
export type SatoriFilter =
  /** Grain: fractal noise of `size`, blended onto the element by `amount`. */
  | { type: 'noise'; amount: number; size: number; seed: number }
  /** A blur along a line of `length` at `angle` (degrees, 0 is horizontal). */
  | { type: 'motion-blur'; length: number; angle: number }
  /** Lightness mapped to a gradient of colors, from dark to light. */
  | { type: 'gradient-map'; colors: [number, number, number][] }
  /**
   * A dot screen: dots of `color` on a grid of `cell` turned by `angle`, as
   * large as the element is dark there; transparent between the dots.
   */
  | {
      type: 'halftone'
      cell: number
      angle: number
      color: string
      shape: 'dot' | 'line'
    }
  /** The red and blue channels shifted apart by `spread`, along `angle`. */
  | { type: 'chromatic-aberration'; spread: number; angle: number }
  | { type: 'erode' | 'dilate'; radius: number }
  /** Each color channel reduced to `levels` steps. */
  | { type: 'posterize'; levels: number }
  /** Black where lightness is under `level`, white elsewhere. */
  | { type: 'threshold'; level: number }
  /**
   * A second printing plate: the element's shape in `color`, offset by
   * `offset` along `angle`, under it, the two multiplied where they overlap.
   */
  | { type: 'misregister'; offset: number; angle: number; color: string }
  /**
   * Edges pushed in and out by up to `amount`, with turbulence of `scale`:
   * the uneven edge of letterpress, cut paper or a worn stamp.
   */
  | { type: 'roughen'; amount: number; scale: number; seed: number }
  /** Blocks of `size` × `height`, each the average color of its area. */
  | { type: 'pixelate'; size: number; height: number }
  /**
   * Ordered (Bayer) dithering: pixels of `cell` in `color` wherever the
   * element is darker than the matrix's threshold there; transparent between.
   * With `levels` (the `color` keyword), each color channel is dithered
   * between that many levels instead, keeping the element's colors.
   */
  | { type: 'dither'; cell: number; color: string; levels?: number }
  /**
   * ASCII art: the element in cells `cell` wide (and 4/3 as tall), each drawn
   * as the character of `ramp`, from light to dark, matching its darkness,
   * in `color`, or in the cell's own color when `colored`. `glyphs` are the
   * characters in the element's font, added at layout.
   */
  | {
      type: 'ascii'
      cell: number
      ramp: string
      color: string
      colored: boolean
      glyphs?: Record<string, AsciiGlyph>
    }
  /** Edges darkened towards `color` by `amount`, like an old lens. */
  | { type: 'vignette'; amount: number; color: string }
  /** Horizontal bands of `band` height shifted sideways by up to `amount`. */
  | { type: 'glitch'; amount: number; band: number; seed: number }
  /** A blur growing from none to `radius` along `angle`, like a gradient. */
  | { type: 'progressive-blur'; radius: number; angle: number }
  /** Every color snapped to the nearest of a palette, optionally dithered
   * by a Bayer matrix of cells of `dither`. */
  | { type: 'palette'; colors: [number, number, number][]; dither: number }
  /** Horizontal lines `period` apart, darkening by `strength` between them. */
  | { type: 'scanlines'; period: number; strength: number }
  /** A blur of the element added onto it, tinted by `color` if set. */
  | { type: 'glow'; radius: number; amount: number; color?: string }
  /**
   * Refraction at the rim of the element's border box, like the edge of a
   * glass pane: within `edge` of each side, pixels sample up to `depth`
   * towards the inside (outside when negative). `edge` defaults to a quarter
   * of the shorter side.
   */
  | { type: 'lens'; depth: number; edge?: number }

/**
 * The Satori filter functions, without their `--satori-` prefix. Each is
 * specified in `spec/index.html` (a test keeps the two in sync).
 */
export const SATORI_FILTER_FUNCTIONS = [
  'noise',
  'motion-blur',
  'gradient-map',
  'halftone',
  'chromatic-aberration',
  'erode',
  'dilate',
  'posterize',
  'threshold',
  'misregister',
  'roughen',
  'pixelate',
  'dither',
  'ascii',
  'vignette',
  'glitch',
  'progressive-blur',
  'palette',
  'scanlines',
  'glow',
  'lens',
] as const

/**
 * The palettes of `--satori-palette()` by name, from the hardware's published
 * colors: the VIC-II colors as measured by Philip "Pepto" Timmermann, the
 * Game Boy's four greens as emulators show them, the CGA's palette 1 in high
 * intensity, the 16 EGA colors, the ZX Spectrum's colors (normal and bright),
 * the 8 teletext colors and the PICO-8's 16.
 */
/** The most levels of `--satori-posterize()`, those of 8-bit channels. */
export const MAX_POSTERIZE_LEVELS = 256
/** The most distinct colors of `--satori-palette()`. */
export const MAX_PALETTE_COLORS = 64
/** The most characters of the ramp of `--satori-ascii()`. */
export const MAX_ASCII_RAMP = 64

export const NAMED_PALETTES: Record<string, string[]> = {
  c64: [
    '#000000',
    '#ffffff',
    '#68372b',
    '#70a4b2',
    '#6f3d86',
    '#588d43',
    '#352879',
    '#b8c76f',
    '#6f4f25',
    '#433900',
    '#9a6759',
    '#444444',
    '#6c6c6c',
    '#9ad284',
    '#6c5eb5',
    '#959595',
  ],
  'game-boy': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  cga: ['#000000', '#55ffff', '#ff55ff', '#ffffff'],
  ega: [
    '#000000',
    '#0000aa',
    '#00aa00',
    '#00aaaa',
    '#aa0000',
    '#aa00aa',
    '#aa5500',
    '#aaaaaa',
    '#555555',
    '#5555ff',
    '#55ff55',
    '#55ffff',
    '#ff5555',
    '#ff55ff',
    '#ffff55',
    '#ffffff',
  ],
  'zx-spectrum': [
    '#000000',
    '#0000d7',
    '#d70000',
    '#d700d7',
    '#00d700',
    '#00d7d7',
    '#d7d700',
    '#d7d7d7',
    '#0000ff',
    '#ff0000',
    '#ff00ff',
    '#00ff00',
    '#00ffff',
    '#ffff00',
    '#ffffff',
  ],
  teletext: [
    '#000000',
    '#ff0000',
    '#00ff00',
    '#ffff00',
    '#0000ff',
    '#ff00ff',
    '#00ffff',
    '#ffffff',
  ],
  'pico-8': [
    '#000000',
    '#1d2b53',
    '#7e2553',
    '#008751',
    '#ab5236',
    '#5f574f',
    '#c2c3c7',
    '#fff1e8',
    '#ff004d',
    '#ffa300',
    '#ffec27',
    '#00e436',
    '#29adff',
    '#83769c',
    '#ff77a8',
    '#ffccaa',
  ],
  mono: ['#000000', '#ffffff'],
}

/** A reference to an SVG `<filter>` of the document, by its `id`. */
export type URLFilter = { type: 'url'; id: string }

const amountDefaults = {
  brightness: 1,
  contrast: 1,
  grayscale: 1,
  invert: 1,
  opacity: 1,
  saturate: 1,
  sepia: 1,
}

/**
 * Parses the filter functions of `filter` or `backdropFilter`.
 */
export function parseBackdropFilter(
  value: string | number,
  inheritedStyle: Record<string, string | number>,
  currentColor = 'black',
  property = 'backdropFilter'
): (BackdropFilter | URLFilter)[] {
  if (value === 'none') return []
  if (typeof value !== 'string') {
    throw new Error(`Invalid \`${property}\` value: "${value}".`)
  }

  const filters = splitEffects(value, /\s/).filter(Boolean)
  if (!filters.length) {
    throw new Error(`Invalid \`${property}\` value: "${value}".`)
  }

  return filters.map((filter) => {
    const match = filter.match(/^([a-z-]+)\((.*)\)$/i)
    if (!match) {
      throw new Error(`Invalid filter function in \`${property}\`.`)
    }

    const name = match[1].toLowerCase()
    const argument = match[2].trim()

    if (name === 'blur') {
      // Two radii (x and y) are a Satori extension, for directional blurs.
      const radii = argument
        ? splitEffects(argument, /\s/)
            .filter(Boolean)
            .map((part) =>
              resolveLength(part, inheritedStyle, 'blur()', property)
            )
        : [0]
      if (radii.length > 2 || radii.some((radius) => radius < 0)) {
        throw new Error(`Invalid \`blur()\` radius in \`${property}\`.`)
      }
      return radii.length === 2 && radii[0] !== radii[1]
        ? { type: 'blur', value: radii[0], y: radii[1] }
        : { type: 'blur', value: radii[0] }
    }

    if (name.startsWith('--satori-')) {
      return parseSatoriFilter(
        name.slice('--satori-'.length),
        argument,
        inheritedStyle,
        currentColor,
        property
      )
    }

    if (name === 'hue-rotate') {
      const angle = argument === '0' || !argument ? 0 : calcDegree(argument)
      if (typeof angle === 'undefined') {
        throw new Error(`Invalid \`hue-rotate()\` angle in \`${property}\`.`)
      }
      return { type: 'hue-rotate', value: angle }
    }

    if (name === 'drop-shadow') {
      return parseDropShadow(argument, inheritedStyle, currentColor, property)
    }

    // `filter` can reference SVG filters of the document.
    if (name === 'url' && property === 'filter') {
      const url = argument.replace(/^(["'])(.*)\1$/, '$2').trim()
      if (!url.startsWith('#') || url.length < 2) {
        throw new Error(
          `Unsupported \`url()\` in \`${property}\`, only references to SVG filters of the document, e.g. \`url(#filter)\`, are supported.`
        )
      }
      return { type: 'url', id: url.slice(1) }
    }

    if (name in amountDefaults) {
      const type = name as keyof typeof amountDefaults
      const amount = argument
        ? resolveAmount(argument, `${type}()`, property)
        : amountDefaults[type]
      const normalizedAmount = [
        'grayscale',
        'invert',
        'opacity',
        'sepia',
      ].includes(type)
        ? Math.min(amount, 1)
        : amount
      return { type, value: normalizedAmount } as BackdropFilter
    }

    throw new Error(`Unsupported \`${name}()\` in \`${property}\`.`)
  })
}

function parseSatoriFilter(
  name: string,
  argument: string,
  inheritedStyle: Record<string, string | number>,
  currentColor: string,
  property: string
): SatoriFilter {
  const fn = `--satori-${name}()`
  const parts = splitEffects(argument, /\s/).filter(Boolean)
  const length = (part: string | undefined, fallback: number) =>
    part === undefined
      ? fallback
      : resolveLength(part, inheritedStyle, fn, property)
  const angle = (part: string | undefined, fallback: number) => {
    if (part === undefined) return fallback
    const degrees = part === '0' ? 0 : calcDegree(part)
    if (typeof degrees === 'undefined') {
      throw new Error(
        `Invalid angle \`${part}\` in \`${fn}\` for \`${property}\`.`
      )
    }
    return degrees
  }
  const positive = (value: number) => {
    if (!(value > 0)) {
      throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
    }
    return value
  }

  switch (name) {
    case 'noise':
      return {
        type: 'noise',
        amount: Math.min(resolveAmount(parts[0] ?? '0.2', fn, property), 1),
        size: positive(length(parts[1], 1)),
        seed: Math.round(Number(parts[2] ?? 0)) || 0,
      }
    case 'motion-blur':
      return {
        type: 'motion-blur',
        length: Math.max(0, length(parts[0], 0)),
        angle: angle(parts[1], 0),
      }
    case 'gradient-map': {
      const colors = splitEffects(argument, ',')
        .map((color) => color.trim())
        .filter(Boolean)
        .map((color) => {
          const parsed = rgbOf(color, currentColor)
          if (!parsed) {
            throw new Error(
              `Invalid color \`${color}\` in \`${fn}\` for \`${property}\`.`
            )
          }
          return parsed
        })
      if (colors.length < 2) {
        throw new Error(
          `\`${fn}\` needs at least two colors in \`${property}\`.`
        )
      }
      return { type: 'gradient-map', colors }
    }
    case 'halftone': {
      const lengths: string[] = []
      let color = 'black'
      let shape: 'dot' | 'line' = 'dot'
      for (const part of parts) {
        const asColor = colorOf(part, currentColor)
        if (part === 'dot' || part === 'line') shape = part
        else if (asColor) color = asColor
        else lengths.push(part)
      }
      return {
        type: 'halftone',
        cell: positive(length(lengths[0], 6)),
        angle: angle(lengths[1], shape === 'line' ? 0 : 45),
        color,
        shape,
      }
    }
    case 'chromatic-aberration':
      return {
        type: 'chromatic-aberration',
        spread: length(parts[0], 4),
        angle: angle(parts[1], 0),
      }
    case 'erode':
    case 'dilate':
      return { type: name, radius: Math.max(0, length(parts[0], 1)) }
    case 'posterize': {
      const levels = Math.round(Number(parts[0] ?? 4))
      if (!(levels >= 2)) {
        throw new Error(`Invalid \`${fn}\` levels in \`${property}\`.`)
      }
      // More levels than 8-bit channels have look the same, and would only
      // grow the transfer tables.
      return {
        type: 'posterize',
        levels: Math.min(levels, MAX_POSTERIZE_LEVELS),
      }
    }
    case 'threshold':
      return {
        type: 'threshold',
        level: Math.min(resolveAmount(parts[0] ?? '0.5', fn, property), 1),
      }
    case 'misregister': {
      const lengths: string[] = []
      // Process cyan, the plate that's most often off.
      let color = '#00aeef'
      for (const part of parts) {
        const asColor = colorOf(part, currentColor)
        if (asColor) color = asColor
        else lengths.push(part)
      }
      return {
        type: 'misregister',
        offset: length(lengths[0], 4),
        angle: angle(lengths[1], 45),
        color,
      }
    }
    case 'roughen':
      return {
        type: 'roughen',
        amount: Math.max(0, length(parts[0], 1)),
        scale: positive(length(parts[1], 3)),
        seed: Math.round(Number(parts[2] ?? 0)) || 0,
      }
    case 'pixelate': {
      if (parts.length > 2) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      const size = positive(length(parts[0], 8))
      return {
        type: 'pixelate',
        size,
        height: positive(length(parts[1], size)),
      }
    }
    case 'palette': {
      // Colors and palette names, separated by commas, then `dither` with an
      // optional cell size.
      const colors: [number, number, number][] = []
      // Repeated colors, such as those two palettes share, count once.
      const seen = new Set<string>()
      let listed = 0
      let dither = 0
      const items = splitEffects(argument, ',')
        .map((item) => item.trim())
        .filter(Boolean)
      for (const item of items) {
        const words = splitEffects(item, /\s/).filter(Boolean)
        const ditherAt = words.indexOf('dither')
        const head = ditherAt === -1 ? words : words.slice(0, ditherAt)
        if (ditherAt !== -1) {
          if (words.length > ditherAt + 2 || item !== items[items.length - 1]) {
            throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
          }
          dither = positive(length(words[ditherAt + 1], 2))
        }
        for (const word of head) {
          const named = NAMED_PALETTES[word.toLowerCase()]
          const values = named || [word]
          for (const value of values) {
            const parsed = rgbOf(value, currentColor)
            if (!parsed || (!named && head.length > 1)) {
              throw new Error(
                `Invalid color \`${word}\` in \`${fn}\` for \`${property}\`.`
              )
            }
            listed++
            const key = parsed.join(',')
            if (seen.has(key)) continue
            seen.add(key)
            colors.push(parsed)
            if (colors.length > MAX_PALETTE_COLORS) {
              throw new Error(
                `\`${fn}\` takes at most ${MAX_PALETTE_COLORS} colors in \`${property}\`.`
              )
            }
          }
        }
      }
      if (listed < 2) {
        throw new Error(
          `\`${fn}\` needs a palette name or at least two colors in \`${property}\`.`
        )
      }
      return { type: 'palette', colors, dither }
    }
    case 'scanlines':
      if (parts.length > 2) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'scanlines',
        period: positive(length(parts[0], 3)),
        strength: Math.min(resolveAmount(parts[1] ?? '0.4', fn, property), 1),
      }
    case 'glow': {
      const rest: string[] = []
      let color: string | undefined
      for (const part of parts) {
        const asColor = colorOf(part, currentColor)
        if (asColor) color = asColor
        else rest.push(part)
      }
      if (rest.length > 2) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'glow',
        radius: Math.max(0, length(rest[0], 8)),
        amount: resolveAmount(rest[1] ?? '0.6', fn, property),
        color,
      }
    }
    case 'lens':
      if (parts.length > 2) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'lens',
        depth: length(parts[0], 16),
        edge:
          parts[1] === undefined ? undefined : positive(length(parts[1], 1)),
      }
    case 'dither': {
      // `<length>? [ <color> | color <integer [2,∞]>? ]?`
      let color = 'black'
      let levels: number | undefined
      let colors = 0
      const rest: string[] = []
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]
        const asColor = colorOf(part, currentColor)
        if (part.toLowerCase() === 'color') {
          levels = 4
          colors++
          if (/^\d+$/.test(parts[i + 1] ?? '')) levels = +parts[++i]
        } else if (asColor) {
          color = asColor
          colors++
        } else rest.push(part)
      }
      if (
        rest.length > 1 ||
        colors > 1 ||
        (levels !== undefined && levels < 2)
      ) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'dither',
        cell: positive(length(rest[0], 2)),
        color,
        ...(levels
          ? { levels: Math.min(levels, MAX_POSTERIZE_LEVELS) }
          : undefined),
      }
    }
    case 'vignette': {
      const rest: string[] = []
      let color = 'black'
      for (const part of parts) {
        const asColor = colorOf(part, currentColor)
        if (asColor) color = asColor
        else rest.push(part)
      }
      if (rest.length > 1) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'vignette',
        amount: Math.min(resolveAmount(rest[0] ?? '0.5', fn, property), 1),
        color,
      }
    }
    case 'ascii': {
      // The ramp is a quoted string, which can hold spaces.
      const quoted = argument.match(/(["'])(.*?)\1/)
      const ramp = quoted ? quoted[2] : ASCII_RAMP
      // `<length>? <string>? [ <color> | color ]?`
      let color = 'black'
      let colored = false
      let colors = 0
      const rest: string[] = []
      const others = quoted
        ? splitEffects(argument.replace(quoted[0], ' '), /\s/).filter(Boolean)
        : parts
      for (const part of others) {
        const asColor =
          part.toLowerCase() === 'color' ? 'color' : colorOf(part, currentColor)
        if (asColor === 'color') colored = true
        else if (asColor) color = asColor
        else rest.push(part)
        if (asColor) colors++
      }
      const chars = [...ramp]
      if (chars.length > MAX_ASCII_RAMP) {
        throw new Error(
          `\`${fn}\` takes a ramp of at most ${MAX_ASCII_RAMP} characters in \`${property}\`.`
        )
      }
      if (chars.length < 2 || new Set(chars).size < 2) {
        throw new Error(
          `Invalid \`${fn}\` value in \`${property}\`: the ramp needs two or more different characters.`
        )
      }
      if (rest.length > 1 || colors > 1) {
        throw new Error(`Invalid \`${fn}\` value in \`${property}\`.`)
      }
      return {
        type: 'ascii',
        cell: positive(length(rest[0], 10)),
        ramp,
        color,
        colored,
      }
    }
    case 'glitch':
      return {
        type: 'glitch',
        amount: Math.max(0, length(parts[0], 12)),
        band: positive(length(parts[1], 8)),
        seed: Math.round(Number(parts[2] ?? 0)) || 0,
      }
    case 'progressive-blur':
      return {
        type: 'progressive-blur',
        radius: Math.max(0, length(parts[0], 8)),
        angle: angle(parts[1], 180),
      }
  }
  throw new Error(`Unsupported \`${fn}\` in \`${property}\`.`)
}

/**
 * A color as `rgb()` or `rgba()` in sRGB, which every renderer reads in filter
 * attributes, or `undefined` if the value isn't a color.
 */
function colorOf(value: string, currentColor: string) {
  const color = parseColor(value, currentColor)
  return color ? serializeColor(color) : undefined
}

/** A color's sRGB channels, from 0 to 255, or `undefined` if it isn't one. */
function rgbOf(value: string, currentColor: string) {
  const color = parseColor(value, currentColor)
  return color
    ? (color.slice(0, 3).map((c) => Math.round(c * 1000) / 1000) as [
        number,
        number,
        number
      ])
    : undefined
}

function parseDropShadow(
  value: string,
  inheritedStyle: Record<string, string | number>,
  currentColor: string,
  property: string
): BackdropFilter {
  const parts = splitEffects(value, /\s/).filter(Boolean)
  let color = currentColor
  const lengths: string[] = []

  for (const part of parts) {
    if (isColor(part)) {
      color = part
    } else {
      lengths.push(part)
    }
  }

  if (lengths.length < 2 || lengths.length > 3) {
    throw new Error(`Invalid \`drop-shadow()\` value in \`${property}\`.`)
  }

  const offsetX = resolveLength(
    lengths[0],
    inheritedStyle,
    'drop-shadow()',
    property
  )
  const offsetY = resolveLength(
    lengths[1],
    inheritedStyle,
    'drop-shadow()',
    property
  )
  const blurRadius = lengths[2]
    ? resolveLength(lengths[2], inheritedStyle, 'drop-shadow()', property)
    : 0

  if (blurRadius < 0) {
    throw new Error(`Invalid \`drop-shadow()\` blur radius in \`${property}\`.`)
  }

  return {
    type: 'drop-shadow',
    offsetX,
    offsetY,
    blurRadius,
    color,
  }
}

function resolveLength(
  value: string,
  inheritedStyle: Record<string, string | number>,
  functionName: string,
  property: string
) {
  const resolved = lengthToNumber(
    value,
    inheritedStyle.fontSize as number,
    0,
    inheritedStyle
  )
  if (typeof resolved === 'undefined') {
    throw new Error(
      `Invalid length \`${value}\` in \`${functionName}\` for \`${property}\`.`
    )
  }
  return resolved
}

function resolveAmount(value: string, functionName: string, property: string) {
  const percentage = value.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))%$/)
  const amount = percentage ? Number(percentage[1]) / 100 : Number(value)
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(
      `Invalid amount \`${value}\` in \`${functionName}\` for \`${property}\`.`
    )
  }
  return amount
}
