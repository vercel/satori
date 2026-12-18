/**
 * This class handles everything related to fonts.
 */
import opentype from '@shuding/opentype.js'
import { inflateSync } from 'fflate'
import { Locale, locales, isValidLocale } from './language.js'
import { shapeText, type ShapedGlyph, type ShapingFont } from './shaping.js'
import { segment } from './utils.js'
import type { LayoutEngine } from './layout-engine/index.js'

const MAX_SHAPED_RUN_CACHE_ENTRIES = 256

/**
 * Check if a character is whitespace (space, tab, etc.)
 */
function isWhitespace(char: string): boolean {
  return /^\s$/.test(char)
}

/**
 * Split content into segments where each segment uses the same font.
 * Returns array of [text, font] pairs.
 *
 * Whitespace characters are kept with the preceding segment's font when
 * possible. This ensures proper spacing within text runs and prevents
 * the shaper from shaping whitespace separately (which can cause spacing issues).
 */
function splitByFont(
  content: string,
  resolveFont: (word: string) => opentype.Font
): Array<[string, opentype.Font]> {
  if (!content) return []

  const graphemes = segment(content, 'grapheme')
  const result: Array<[string, opentype.Font]> = []

  let currentText = ''
  let currentFont: opentype.Font | null = null

  for (const grapheme of graphemes) {
    // For whitespace, try to keep it with the current font if the font
    // has a glyph for it. This maintains proper spacing within text runs.
    let font: opentype.Font
    if (isWhitespace(grapheme) && currentFont !== null) {
      // Check if current font has a glyph for this whitespace
      if (currentFont.charToGlyphIndex(grapheme)) {
        font = currentFont
      } else {
        font = resolveFont(grapheme)
      }
    } else {
      font = resolveFont(grapheme)
    }

    if (currentFont === null) {
      currentFont = font
      currentText = grapheme
    } else if (font === currentFont) {
      currentText += grapheme
    } else {
      result.push([currentText, currentFont])
      currentText = grapheme
      currentFont = font
    }
  }

  if (currentText && currentFont) {
    result.push([currentText, currentFont])
  }

  return result
}

/** Whether font data is WOFF2, from its `wOF2` signature. */
function isWoff2(data: ArrayBuffer) {
  if (data.byteLength < 4) return false
  const bytes = new Uint8Array(data, 0, 4)
  return (
    bytes[0] === 0x77 &&
    bytes[1] === 0x4f &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x32
  )
}

const FVAR = 0x66766172

/**
 * Variable fonts are read as their default instance. opentype.js fails to
 * parse their `fvar` table, as it reads the names of the axes from the `name`
 * table, which it doesn't parse. So it's given a copy where the table is
 * renamed, and skips it.
 */
function withoutVariations(data: ArrayBuffer) {
  const view = new DataView(data)
  if (data.byteLength < 12) return data
  // The table records of WOFF and of TrueType or OpenType fonts.
  const isWoff = view.getUint32(0) === 0x774f4646
  const count = view.getUint16(isWoff ? 12 : 4)
  const start = isWoff ? 44 : 12
  const size = isWoff ? 20 : 16
  for (let i = 0; i < count; i++) {
    const record = start + i * size
    if (record + 4 > data.byteLength) break
    if (view.getUint32(record) === FVAR) {
      const copy = data.slice(0)
      // `_var`
      new DataView(copy).setUint32(record, 0x5f766172)
      return copy
    }
  }
  return data
}

/** The minimum, default and maximum of variation axes, by tag. */
type VariationAxes = Record<string, [number, number, number]>

/**
 * The variation axes of a TrueType or OpenType font, from its `fvar` table,
 * e.g. `wght`, or `undefined` if it isn't a variable font.
 */
function getVariationAxes(data: ArrayBuffer): VariationAxes | undefined {
  const view = new DataView(data)
  if (data.byteLength < 12 || view.getUint32(0) === 0x774f4646) return
  const count = view.getUint16(4)
  for (let i = 0; i < count; i++) {
    const record = 12 + i * 16
    if (record + 16 > data.byteLength) return
    if (view.getUint32(record) !== FVAR) continue
    const offset = view.getUint32(record + 8)
    if (offset + 16 > data.byteLength) return
    const axesOffset = view.getUint16(offset + 4)
    const axisCount = view.getUint16(offset + 8)
    const axisSize = view.getUint16(offset + 10)
    const axes: VariationAxes = {}
    for (let a = 0; a < axisCount; a++) {
      const p = offset + axesOffset + a * axisSize
      if (p + 16 > data.byteLength) break
      const tag = String.fromCharCode(...new Uint8Array(data.slice(p, p + 4)))
      axes[tag] = [
        view.getInt32(p + 4) / 65536,
        view.getInt32(p + 8) / 65536,
        view.getInt32(p + 12) / 65536,
      ]
    }
    return axes
  }
}

/** The commands of SVG path data, like the ones of opentype.js. */
function parsePathData(data: string): opentype.Path['commands'] {
  const commands: any[] = []
  for (const [, type, args] of data.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const n = (args.match(/-?[\d.]+(?:e[-+]?\d+)?/gi) || []).map(Number)
    if (type === 'M' || type === 'L') commands.push({ type, x: n[0], y: n[1] })
    else if (type === 'Q') {
      commands.push({ type, x1: n[0], y1: n[1], x: n[2], y: n[3] })
    } else if (type === 'C') {
      commands.push({
        type,
        x1: n[0],
        y1: n[1],
        x2: n[2],
        y2: n[3],
        x: n[4],
        y: n[5],
      })
    } else commands.push({ type: 'Z' })
  }
  return commands
}

const variations = new WeakMap<opentype.Font, Map<number, opentype.Font>>()

/** The variable font and weight of each instance from `getVariation()`. */
const instanceOf = new WeakMap<
  opentype.Font,
  { font: opentype.Font; weight: number }
>()

/**
 * The instance of a variable font at a weight, within its `wght` axis: the
 * font with outlines and advances at that weight, from the `ShapingFont` that
 * `getShapingFont` returns for it. The default instance is the font itself.
 */
function getVariation(
  font: opentype.Font,
  weight: number,
  getShapingFont: (font: opentype.Font) => ShapingFont
): opentype.Font {
  const axis = (font as any)._axes?.wght as VariationAxes[string] | undefined
  if (!axis) return font
  const value = Math.min(axis[2], Math.max(axis[0], weight))
  if (value === axis[1]) return font
  let instances = variations.get(font)
  if (!instances) variations.set(font, (instances = new Map()))
  let instance = instances.get(value)
  if (instance) return instance

  instance = Object.create(font) as opentype.Font
  instanceOf.set(instance, { font, weight: value })
  // Bold isn't synthesized for bold instances.
  const { os2 } = font.tables || {}
  instance.tables = {
    ...font.tables,
    ...(os2 ? { os2: { ...os2, usWeightClass: value } } : undefined),
  }
  const glyphs = new Map<number, opentype.Glyph>()
  const base = font.glyphs
  const derived = instance
  instance.glyphs = Object.create(base, {
    get: {
      value(index: number) {
        let glyph = glyphs.get(index)
        if (glyph) return glyph
        const original = base.get(index)
        if (!original) return original
        const commands = parsePathData(
          getShapingFont(derived).glyphPath(index) ?? ''
        )
        const unitsPerEm = font.unitsPerEm
        glyph = Object.create(original, {
          path: { value: { commands, unitsPerEm } },
          getPath: {
            // Like `glyph.getPath()` of opentype.js, in px at the baseline.
            value(x = 0, y = 0, fontSize = 72) {
              const scale = fontSize / unitsPerEm
              const px = (cx: number) => x + cx * scale
              const py = (cy: number) => y - cy * scale
              return {
                commands: commands.map((command: any) => {
                  const moved = { ...command }
                  if ('x' in command) moved.x = px(command.x)
                  if ('y' in command) moved.y = py(command.y)
                  if ('x1' in command) moved.x1 = px(command.x1)
                  if ('y1' in command) moved.y1 = py(command.y1)
                  if ('x2' in command) moved.x2 = px(command.x2)
                  if ('y2' in command) moved.y2 = py(command.y2)
                  return moved
                }),
              }
            },
          },
        }) as opentype.Glyph
        glyphs.set(index, glyph)
        return glyph
      },
    },
  })
  instances.set(value, instance)
  return instance
}

/**
 * Convert WOFF to raw sfnt (TrueType/OpenType) format for shaping.
 */
function woffToSfnt(woff: ArrayBuffer): ArrayBuffer {
  const view = new DataView(woff)
  const numTables = view.getUint16(12)
  const sfntSize = view.getUint32(16)

  const sfnt = new ArrayBuffer(sfntSize)
  const out = new DataView(sfnt)
  const outBytes = new Uint8Array(sfnt)

  // Write sfnt header (flavor from WOFF becomes signature)
  out.setUint32(0, view.getUint32(4))
  out.setUint16(4, numTables)
  const entrySelector = Math.floor(Math.log2(numTables))
  const searchRange = (1 << entrySelector) * 16
  out.setUint16(6, searchRange)
  out.setUint16(8, entrySelector)
  out.setUint16(10, numTables * 16 - searchRange)

  let tableOffset = 12 + numTables * 16

  for (let i = 0; i < numTables; i++) {
    const entry = 44 + i * 20
    const tag = view.getUint32(entry)
    const offset = view.getUint32(entry + 4)
    const compLen = view.getUint32(entry + 8)
    const origLen = view.getUint32(entry + 12)
    const checksum = view.getUint32(entry + 16)

    // Write table record
    const record = 12 + i * 16
    out.setUint32(record, tag)
    out.setUint32(record + 4, checksum)
    out.setUint32(record + 8, tableOffset)
    out.setUint32(record + 12, origLen)

    // Decompress or copy table data
    if (compLen < origLen) {
      const compressed = new Uint8Array(woff, offset + 2, compLen - 2)
      outBytes.set(inflateSync(compressed), tableOffset)
    } else {
      outBytes.set(new Uint8Array(woff, offset, origLen), tableOffset)
    }

    tableOffset += (origLen + 3) & ~3
  }

  return sfnt
}

export type Weight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900
export type WeightName = 'normal' | 'bold'
export type FontWeight = Weight | WeightName
export type FontStyle = 'normal' | 'italic'
const SUFFIX_WHEN_LANG_NOT_SET = 'unknown'

export interface FontOptions {
  data: Buffer | ArrayBuffer
  name: string
  weight?: Weight
  style?: FontStyle
  lang?: string
}

export type GlyphBox = {
  x1: number
  x2: number
  y1: number
  y2: number
}

/**
 * The width of the stroke that emboldens synthetic bold glyphs, like the fake
 * bold of Skia, which Chrome uses: 1/24 of the font size at 9px and smaller,
 * and 1/32 at 36px and larger. Their advances don't change.
 */
export function getSyntheticBoldWidth(fontSize: number) {
  const t = Math.min(1, Math.max(0, (fontSize - 9) / (36 - 9)))
  return fontSize * (1 / 24 + (1 / 32 - 1 / 24) * t)
}

/** Synthetic italic glyphs are slanted by a quarter, like in Chrome. */
const SYNTHETIC_SKEW = 0.25

/** Which styles are synthesized for the glyphs of a font. */
type Synthesis = (font: opentype.Font) => { bold: boolean; italic: boolean }

/**
 * Whether a font style is italic or oblique enough to be slanted. Like in
 * Chrome, oblique angles smaller than 11deg aren't.
 * https://www.w3.org/TR/css-fonts-4/#font-style-matching
 */
function isSlanted(fontStyle: string) {
  if (fontStyle === 'italic') return true
  const oblique = /^oblique(?:\s+(-?[\d.]+)deg)?$/.exec(fontStyle.trim())
  return !!oblique && Number(oblique[1] ?? 14) >= 11
}

/**
 * Whether the bold and italic of a font are synthesized when it's missing,
 * from `fontSynthesis` and its longhands, which are both on by default.
 */
function allowsSynthesis(style: {
  fontSynthesis?: unknown
  fontSynthesisWeight?: unknown
  fontSynthesisStyle?: unknown
}) {
  const keywords = String(style.fontSynthesis ?? 'weight style').split(/\s+/)
  const longhand = (value: unknown, keyword: string) =>
    value === undefined ? keywords.includes(keyword) : value !== 'none'
  return {
    weight: longhand(style.fontSynthesisWeight, 'weight'),
    style: longhand(style.fontSynthesisStyle, 'style'),
  }
}
type SkipInkBand = {
  underlineY: number
  strokeWidth: number
}

export type FontEngine = {
  has: (s: string) => boolean
  baseline: (s?: string, resolvedFont?: any) => number
  height: (s?: string, resolvedFont?: any) => number
  /** The ascent and descent of the content area, without the leading. */
  ascent: (s?: string) => number
  descent: (s?: string) => number
  /** The x-height of the first font, or half the font size without it. */
  xHeight: () => number
  measure: (
    s: string,
    style: {
      fontSize: number
      letterSpacing: number
      wordSpacing?: number
      fontFeatureSettings?: string
    }
  ) => number
  getSVG: (
    s: string,
    style: {
      fontSize: number
      top: number
      left: number
      letterSpacing: number
      wordSpacing?: number
      fontFeatureSettings?: string
      /** The shaping direction, guessed from the text by default. */
      direction?: TextDirection
    },
    band?: SkipInkBand
  ) => GlyphPaths
}

/**
 * The paths of glyphs. Synthetic bold glyphs are in `boldPath`, which is
 * stroked to embolden them, see `getSyntheticBoldWidth()`.
 */
export interface GlyphPaths {
  path: string
  boldPath: string
  boxes: GlyphBox[]
}

export type TextDirection = 'ltr' | 'rtl'

type ShapedRun = [text: string, font: opentype.Font, glyphs: ShapedGlyph[]]

/**
 * The characters that `word-spacing` is added to.
 *
 * @see https://www.w3.org/TR/css-text-3/#word-separator
 */
const WORD_SEPARATORS =
  /[\u0020\u00a0\u1361]|\ud800[\udd00\udd01\udf9f]|\ud802\udd1f/g

function isWordSeparator(text: string, index: number) {
  const char = String.fromCodePoint(text.codePointAt(index) ?? 0)
  WORD_SEPARATORS.lastIndex = 0
  return WORD_SEPARATORS.test(char)
}

/** `word-spacing` in pixels, `normal` is 0. */
const toWordSpacing = (value: number | string | undefined) =>
  typeof value === 'number' ? value : 0
type GetShapedRuns = (
  content: string,
  fontFeatureSettings?: string,
  direction?: TextDirection
) => ShapedRun[]

type BandPoint = [number, number]

type LineSegment = {
  from: BandPoint
  to: BandPoint
}

function flattenPath(commands: opentype.Path['commands']): LineSegment[] {
  const segments: LineSegment[] = []
  let start: BandPoint = [0, 0]
  let current: BandPoint = [0, 0]

  const addCurve = (points: BandPoint[], steps: number) => {
    let prev = points[0]
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const next = evaluateBezier(points, t)
      segments.push({ from: prev, to: next })
      prev = next
    }
    current = points[points.length - 1]
  }

  for (const cmd of commands) {
    if (cmd.type === 'M') {
      start = current = [cmd.x, cmd.y]
      continue
    }

    if (cmd.type === 'L') {
      const next: BandPoint = [cmd.x, cmd.y]
      segments.push({ from: current, to: next })
      current = next
      continue
    }

    if (cmd.type === 'Q') {
      addCurve([current, [cmd.x1, cmd.y1], [cmd.x, cmd.y]], 12)
      continue
    }

    if (cmd.type === 'C') {
      addCurve(
        [current, [cmd.x1, cmd.y1], [cmd.x2, cmd.y2], [cmd.x, cmd.y]],
        16
      )
      continue
    }

    if (cmd.type === 'Z') {
      segments.push({ from: current, to: start })
      current = start
    }
  }

  return segments
}

function evaluateBezier(points: BandPoint[], t: number): BandPoint {
  let working = points

  while (working.length > 1) {
    const next: BandPoint[] = []
    for (let i = 0; i < working.length - 1; i++) {
      next.push([
        working[i][0] + (working[i + 1][0] - working[i][0]) * t,
        working[i][1] + (working[i + 1][1] - working[i][1]) * t,
      ])
    }
    working = next
  }

  return working[0]
}

function computeBandBox(
  commands: opentype.Path['commands'],
  band?: SkipInkBand
): GlyphBox[] {
  if (!band) return []

  const strokeWidth = band.strokeWidth
  const bandMin = band.underlineY - strokeWidth * 0.25
  const bandMax = band.underlineY + strokeWidth * 2.5

  const segments = flattenPath(commands)
  if (!segments.length) return []

  const bandHeight = bandMax - bandMin
  const ySamples = Math.max(12, Math.ceil(bandHeight / 0.25))
  const yStep = bandHeight / ySamples
  const yStart = bandMin + yStep / 2

  const columnHits = new Set<number>()

  for (let i = 0; i < ySamples; i++) {
    const y = yStart + yStep * i
    const intersections: number[] = []

    for (const seg of segments) {
      const [x1, y1] = seg.from
      const [x2, y2] = seg.to

      if (y1 === y2) continue
      const yMin = Math.min(y1, y2)
      const yMax = Math.max(y1, y2)
      if (y < yMin || y >= yMax) continue

      const t = (y - y1) / (y2 - y1)
      const x = x1 + (x2 - x1) * t
      intersections.push(x)
    }

    if (!intersections.length) continue
    intersections.sort((a, b) => a - b)

    for (let j = 0; j < intersections.length - 1; j += 2) {
      const from = Math.min(intersections[j], intersections[j + 1])
      const to = Math.max(intersections[j], intersections[j + 1])
      const start = Math.floor(from)
      const end = Math.ceil(to)
      for (let col = start; col < end; col++) {
        columnHits.add(col)
      }
    }
  }

  if (!columnHits.size) return []

  const columns = Array.from(columnHits.values()).sort((a, b) => a - b)
  const inkRanges: [number, number][] = []

  let rangeStart = columns[0]
  let prev = columns[0]
  for (let i = 1; i < columns.length; i++) {
    const col = columns[i]
    if (col > prev + 1) {
      inkRanges.push([rangeStart, prev + 1])
      rangeStart = col
    }
    prev = col
  }
  inkRanges.push([rangeStart, prev + 1])

  const boxes: GlyphBox[] = []
  const bleed = strokeWidth * 0.6
  const minX = inkRanges[0][0]
  const maxX = inkRanges[inkRanges.length - 1][1]

  for (const [x1, x2] of inkRanges) {
    const left = Math.min(x1, minX) - bleed
    const right = Math.max(x2, maxX) + bleed
    boxes.push({
      x1: left,
      x2: right,
      y1: bandMin,
      y2: bandMax,
    })
  }

  return boxes
}

function computeBoundingBox(
  commands: opentype.Path['commands']
): GlyphBox | null {
  const xs: number[] = []
  const ys: number[] = []

  for (const cmd of commands) {
    if ('x' in cmd && typeof cmd.x === 'number') xs.push(cmd.x)
    if ('y' in cmd && typeof cmd.y === 'number') ys.push(cmd.y)
    if ('x1' in cmd && typeof cmd.x1 === 'number') xs.push(cmd.x1)
    if ('y1' in cmd && typeof cmd.y1 === 'number') ys.push(cmd.y1)
    if ('x2' in cmd && typeof cmd.x2 === 'number') xs.push(cmd.x2)
    if ('y2' in cmd && typeof cmd.y2 === 'number') ys.push(cmd.y2)
  }

  if (!xs.length || !ys.length) {
    return null
  }

  return {
    x1: Math.min(...xs),
    x2: Math.max(...xs),
    y1: Math.min(...ys),
    y2: Math.max(...ys),
  }
}

function compareFont(
  weight,
  style,
  [matchedWeight, matchedStyle],
  [nextWeight, nextStyle]
) {
  if (matchedWeight !== nextWeight) {
    // Put the defined weight first.
    if (!matchedWeight) return 1
    if (!nextWeight) return -1

    // Exact match.
    if (matchedWeight === weight) return -1
    if (nextWeight === weight) return 1

    // 400 and 500.
    if (weight === 400 && matchedWeight === 500) return -1
    if (weight === 500 && matchedWeight === 400) return -1
    if (weight === 400 && nextWeight === 500) return 1
    if (weight === 500 && nextWeight === 400) return 1

    // Less than 400.
    if (weight < 400) {
      if (matchedWeight < weight && nextWeight < weight)
        return nextWeight - matchedWeight
      if (matchedWeight < weight) return -1
      if (nextWeight < weight) return 1
      return matchedWeight - nextWeight
    }

    // Greater than 500.
    if (weight < matchedWeight && weight < nextWeight)
      return matchedWeight - nextWeight
    if (weight < matchedWeight) return -1
    if (weight < nextWeight) return 1
    return nextWeight - matchedWeight
  }

  if (matchedStyle !== nextStyle) {
    // Exact match.
    if (matchedStyle === style) return -1
    if (nextStyle === style) return 1
  }

  return -1
}

const cachedParsedFont = new WeakMap<
  Buffer | ArrayBuffer,
  opentype.Font | null | undefined
>()

/**
 * The TrueType or OpenType data of each parsed font, until text is shaped
 * with it. Fonts are copied into the layout engine's memory to be shaped, so
 * their `ShapingFont`s are created when they're first used, and freed by
 * wasm-bindgen's `FinalizationRegistry` when the font is collected.
 */
const fontData = new WeakMap<opentype.Font, ArrayBuffer>()
const shapingFonts = new WeakMap<opentype.Font, ShapingFont>()

export default class FontLoader {
  defaultFont: opentype.Font
  fonts = new Map<string, [opentype.Font, Weight?, FontStyle?][]>()
  // Shaping results are cached on the loader (which persists across renders
  // for the same font configuration) so repeated renders don't re-shape
  // identical text runs.
  private shapedRunCache = new Map<string, ShapedRun[]>()
  /** Decodes WOFF2 fonts and shapes text, see `crates/layout`. */
  private engine: Pick<LayoutEngine, 'decodeWoff2' | 'ShapingFont'>
  constructor(
    fontOptions: FontOptions[],
    engine: Pick<LayoutEngine, 'decodeWoff2' | 'ShapingFont'>
  ) {
    this.engine = engine
    this.addFonts(fontOptions)
  }

  private getShapingFont(font: opentype.Font): ShapingFont {
    let shapingFont = shapingFonts.get(font)
    if (!shapingFont) {
      // Instances of variable fonts share the data of the font.
      const instance = instanceOf.get(font)
      if (instance) {
        shapingFont = this.getShapingFont(instance.font).withWeight(
          instance.weight
        )
      } else {
        shapingFont = new this.engine.ShapingFont(
          new Uint8Array(fontData.get(font))
        )
        fontData.delete(font)
      }
      shapingFonts.set(font, shapingFont)
    }
    return shapingFont
  }

  // Get font by name and weight.
  private get({
    name,
    weight,
    style,
  }: {
    name: string
    weight: Weight | WeightName
    style: FontStyle
  }) {
    if (!this.fonts.has(name)) {
      return null
    }

    if (weight === 'normal') weight = 400
    if (weight === 'bold') weight = 700
    if (typeof weight === 'string')
      weight = Number.parseInt(weight, 10) as Weight

    // Variable fonts have every weight of their `wght` axis, so the closest
    // of them is compared.
    const requested = weight
    const fonts = this.fonts
      .get(name)
      .map(
        ([font, fontWeight, fontStyle]): [
          opentype.Font,
          Weight | undefined,
          FontStyle | undefined
        ] => {
          const axis = (font as any)._axes?.wght
          return [
            font,
            axis
              ? (Math.min(axis[2], Math.max(axis[0], requested)) as Weight)
              : fontWeight,
            fontStyle,
          ]
        }
      )

    let matchedFont = fonts[0]

    // Fallback to the closest weight and style according to the strategy here:
    // https://developer.mozilla.org/en-US/docs/Web/CSS/font-weight#fallback_weights
    for (let i = 1; i < fonts.length; i++) {
      const [, weight1, style1] = matchedFont
      const [, weight2, style2] = fonts[i]
      if (
        compareFont(weight, style, [weight1, style1], [weight2, style2]) > 0
      ) {
        matchedFont = fonts[i]
      }
    }

    return getVariation(matchedFont[0], requested, (font) =>
      this.getShapingFont(font)
    )
  }

  private chRatios = new Map<string, number>()

  /**
   * The width of `0` relative to the font size, for the `ch` unit, or
   * `undefined` without fonts.
   */
  public getChRatio(style: {
    fontFamily?: string | string[]
    fontWeight?: FontWeight
    fontStyle?: FontStyle
  }) {
    if (!this.fonts.size) return
    const key = [
      [style.fontFamily].flat().join(','),
      style.fontWeight,
      style.fontStyle,
    ].join('|')
    let ratio = this.chRatios.get(key)
    if (ratio === undefined) {
      ratio = this.getEngine(1, 'normal', style, undefined).measure('0', {
        fontSize: 1,
        letterSpacing: 0,
      })
      this.chRatios.set(key, ratio)
    }
    return ratio
  }

  /**
   * The average width of characters relative to the font size, for the width
   * of text inputs, or `undefined` without fonts. Like in Chrome, it's from
   * the first font of the family, or the width of `0`.
   */
  public getAverageCharRatio(style: {
    fontFamily?: string | string[]
    fontWeight?: FontWeight
    fontStyle?: FontStyle
  }) {
    if (!this.fonts.size) return
    const weight = style.fontWeight ?? 400
    const fontStyle = style.fontStyle ?? 'normal'
    let font: opentype.Font | null = null
    for (const family of [style.fontFamily ?? []].flat()) {
      const name = family.toLowerCase()
      font =
        this.get({ name, weight, style: fontStyle }) ??
        this.get({ name: name + '_unknown', weight, style: fontStyle })
      if (font) break
    }
    font ??= this.get({
      name: this.fonts.keys().next().value,
      weight,
      style: fontStyle,
    })
    const average = font?.tables.os2?.xAvgCharWidth
    return average > 0 ? average / font.unitsPerEm : this.getChRatio(style)
  }

  public addFonts(fontOptions: FontOptions[]) {
    // Adding fonts can change how text resolves across the font list, so
    // previously shaped runs may no longer be correct.
    if (fontOptions.length && this.fonts.size) {
      this.shapedRunCache.clear()
      this.chRatios.clear()
    }
    for (const fontOption of fontOptions) {
      const { name, data, lang } = fontOption
      if (lang && !isValidLocale(lang)) {
        throw new Error(
          `Invalid value for props \`lang\`: "${lang}". The value must be one of the following: ${locales.join(
            ', '
          )}.`
        )
      }
      const _lang = lang ?? SUFFIX_WHEN_LANG_NOT_SET
      let font

      if (cachedParsedFont.has(data)) {
        font = cachedParsedFont.get(data)
      } else {
        // Convert Buffer to ArrayBuffer if needed
        let arrayBuffer =
          'buffer' in data
            ? data.buffer.slice(
                data.byteOffset,
                data.byteOffset + data.byteLength
              )
            : data

        // WOFF2 fonts are decoded into TrueType or OpenType fonts.
        if (isWoff2(arrayBuffer)) {
          const decoded = this.engine.decodeWoff2(new Uint8Array(arrayBuffer))
          if (!decoded) {
            throw new Error(`Failed to decode the WOFF2 font "${name}".`)
          }
          arrayBuffer = decoded.buffer.slice(
            decoded.byteOffset,
            decoded.byteOffset + decoded.byteLength
          )
        }

        font = opentype.parse(
          withoutVariations(arrayBuffer),
          // @ts-ignore
          { lowMemory: true }
        )

        // Store the font data for shaping (convert WOFF to sfnt if needed)
        const bytes = new Uint8Array(arrayBuffer)
        const isWoff =
          bytes[0] === 0x77 &&
          bytes[1] === 0x4f &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x46
        const sfnt = isWoff ? woffToSfnt(arrayBuffer) : arrayBuffer
        fontData.set(font, sfnt)
        // The axes are read from the sfnt data, as the tables of WOFF fonts
        // are compressed.
        ;(font as any)._axes = getVariationAxes(sfnt)

        // Modify the `charToGlyphIndex` method, so we can know which char is
        // being mapped to which glyph.
        const originalCharToGlyphIndex = font.charToGlyphIndex
        font.charToGlyphIndex = (char) => {
          const index = originalCharToGlyphIndex.call(font, char)
          if (index === 0) {
            // The current requested char is missing a glyph.
            if ((font as any)._trackBrokenChars) {
              ;(font as any)._trackBrokenChars.push(char)
            }
          }
          return index
        }

        cachedParsedFont.set(data, font)
      }

      // We use the first font as the default font fallback.
      if (!this.defaultFont) this.defaultFont = font

      const _name = `${name.toLowerCase()}_${_lang}`

      if (!this.fonts.has(_name)) {
        this.fonts.set(_name, [])
      }
      this.fonts.get(_name).push([font, fontOption.weight, fontOption.style])
    }
  }

  public getEngine(
    fontSize = 16,
    lineHeight: number | string = 'normal',
    {
      fontFamily = 'sans-serif',
      fontWeight = 400,
      fontStyle = 'normal',
      ...synthesisStyle
    }: {
      fontFamily?: string | string[]
      fontWeight?: FontWeight
      fontStyle?: FontStyle
      fontSynthesis?: unknown
      fontSynthesisWeight?: unknown
      fontSynthesisStyle?: unknown
    },
    locale: Locale | undefined
  ): FontEngine {
    if (!this.fonts.size) {
      throw new Error(
        'No fonts are loaded. At least one font is required to calculate the layout.'
      )
    }

    fontFamily = (Array.isArray(fontFamily) ? fontFamily : [fontFamily]).map(
      (name) => name.toLowerCase()
    )
    const fonts = []
    fontFamily.forEach((face) => {
      const getNormal = this.get({
        name: face,
        weight: fontWeight,
        style: fontStyle,
      })
      if (getNormal) {
        fonts.push(getNormal)
        return
      }

      const getUnknown = this.get({
        name: face + '_unknown',
        weight: fontWeight,
        style: fontStyle,
      })

      if (getUnknown) {
        fonts.push(getUnknown)
        return
      }
    })

    // Add additional fonts as the fallback.
    const keys = Array.from(this.fonts.keys())
    const specifiedLangFonts = []
    const nonSpecifiedLangFonts = []
    const additionalFonts = []
    for (const name of keys) {
      if (fontFamily.includes(name)) continue
      if (locale) {
        const lang = getLangFromFontName(name)
        if (lang) {
          if (lang === locale) {
            specifiedLangFonts.push(
              this.get({
                name,
                weight: fontWeight,
                style: fontStyle,
              })
            )
          } else {
            nonSpecifiedLangFonts.push(
              this.get({
                name,
                weight: fontWeight,
                style: fontStyle,
              })
            )
          }
        } else {
          additionalFonts.push(
            this.get({
              name,
              weight: fontWeight,
              style: fontStyle,
            })
          )
        }
      } else {
        additionalFonts.push(
          this.get({
            name,
            weight: fontWeight,
            style: fontStyle,
          })
        )
      }
    }

    const cachedFontResolver = new Map<number, opentype.Font | undefined>()
    const resolveFont = (word: string, fallback = true) => {
      const _fonts = [
        ...fonts,
        ...additionalFonts,
        ...specifiedLangFonts,
        ...(fallback ? nonSpecifiedLangFonts : []),
      ]

      if (typeof word === 'undefined') {
        if (fallback) {
          return _fonts[_fonts.length - 1]
        }
        return undefined
      }

      const code = word.charCodeAt(0)
      if (cachedFontResolver.has(code)) return cachedFontResolver.get(code)

      const font = _fonts.find((_font, index) => {
        return (
          !!_font.charToGlyphIndex(word) ||
          (fallback && index === _fonts.length - 1)
        )
      })

      if (font) {
        cachedFontResolver.set(code, font)
      }

      return font
    }

    // Like in Chrome, bold is synthesized when the weight is at least 600 and
    // the font isn't bold, and italic when the style is italic or oblique and
    // the font isn't italic. They're found from the font itself.
    const requestedWeight =
      fontWeight === 'bold'
        ? 700
        : fontWeight === 'normal'
        ? 400
        : Number(fontWeight) || 400
    const allowed = allowsSynthesis(synthesisStyle)
    const slanted = isSlanted(String(fontStyle))
    const synthesis: Synthesis = (font) => {
      const { os2, head } = font.tables || {}
      return {
        bold:
          allowed.weight &&
          requestedWeight >= 600 &&
          (os2?.usWeightClass || 400) < 600,
        italic:
          allowed.style &&
          slanted &&
          !(os2?.fsSelection & 1) &&
          !(head?.macStyle & 2),
      }
    }

    const ascender = (resolvedFont: opentype.Font, useOS2Table = false) => {
      const _ascender =
        (useOS2Table ? resolvedFont.tables?.os2?.sTypoAscender : 0) ||
        resolvedFont.ascender
      return (_ascender / resolvedFont.unitsPerEm) * fontSize
    }

    const descender = (resolvedFont: opentype.Font, useOS2Table = false) => {
      const _descender =
        (useOS2Table ? resolvedFont.tables?.os2?.sTypoDescender : 0) ||
        resolvedFont.descender
      return (_descender / resolvedFont.unitsPerEm) * fontSize
    }

    const height = (resolvedFont: opentype.Font, useOS2Table = false) => {
      if ('string' === typeof lineHeight && 'normal' === lineHeight) {
        // Like in Chrome, the ascent, descent and line gap of the font are
        // rounded to pixels.
        const _lineGap =
          (useOS2Table
            ? resolvedFont.tables?.os2?.sTypoLineGap
            : resolvedFont.tables?.hhea?.lineGap) || 0
        return (
          Math.round(ascender(resolvedFont, useOS2Table)) +
          Math.round(-descender(resolvedFont, useOS2Table)) +
          Math.max(
            0,
            Math.round((_lineGap / resolvedFont.unitsPerEm) * fontSize)
          )
        )
      } else if ('number' === typeof lineHeight) {
        return fontSize * lineHeight
      }
    }

    const resolve = (s: string) => {
      return resolveFont(s, false)
    }

    // Text is shaped during both measurement and SVG generation, and the same
    // text is typically shaped again on subsequent renders. Cache the result
    // on the loader (keyed by the resolved font configuration) so both the
    // second pass of this render and future renders can reuse it.
    // Shaped glyphs are in font units, so the key only needs the inputs that
    // affect font resolution and shaping — not the font size.
    const shapedRunCache = this.shapedRunCache
    const engineKey = `${fontFamily.join(',')}|${fontWeight}|${fontStyle}|${
      locale || ''
    }`
    const getShapedRuns: GetShapedRuns = (
      content,
      fontFeatureSettings,
      direction
    ) => {
      const key = `${engineKey}\0${fontFeatureSettings || ''}\0${
        direction || ''
      }\0${content}`
      const cached = shapedRunCache.get(key)

      if (cached !== undefined) {
        shapedRunCache.delete(key)
        shapedRunCache.set(key, cached)
        return cached
      }

      const shapedRuns = splitByFont(content, resolveFont).map(
        ([text, font]): ShapedRun => [
          text,
          font,
          shapeText(this.getShapingFont(font), text, {
            features: fontFeatureSettings,
            direction,
          }),
        ]
      )

      if (shapedRunCache.size >= MAX_SHAPED_RUN_CACHE_ENTRIES) {
        const oldestKey = shapedRunCache.keys().next().value
        if (oldestKey !== undefined) shapedRunCache.delete(oldestKey)
      }
      shapedRunCache.set(key, shapedRuns)
      return shapedRuns
    }

    const engine = {
      has: (s: string) => {
        if (s === '\n') return true
        // Characters followed by U+FE0F or a keycap (U+20E3) are emojis, even
        // if a font has them, like digits and the copyright sign.
        if (/[\uFE0F\u20E3]/.test(s)) return false
        const font = resolve(s)
        if (!font) return false
        // Use charToGlyphIndex directly instead of stringToGlyphs to avoid
        // triggering opentype.js GSUB processing which can emit warnings for
        // unsupported lookup types (e.g., "lookupType: 5 - substFormat: 3").
        // We only need to check if basic glyphs exist for the characters.
        for (const char of segment(s, 'grapheme')) {
          if (!font.charToGlyphIndex(char)) return false
        }
        return true
      },
      baseline: (
        s?: string,
        resolvedFont = typeof s === 'undefined' ? fonts[0] : resolveFont(s)
      ) => {
        // Like in Chrome, the ascent and descent are rounded to pixels, and
        // half of the leading is floored.
        const asc = Math.round(ascender(resolvedFont))
        const desc = Math.round(-descender(resolvedFont))
        return asc + Math.floor((height(resolvedFont) - asc - desc) / 2)
      },
      height: (
        s?: string,
        resolvedFont = typeof s === 'undefined' ? fonts[0] : resolveFont(s)
      ) => {
        return height(resolvedFont)
      },
      ascent: (s?: string) =>
        ascender(typeof s === 'undefined' ? fonts[0] : resolveFont(s)),
      descent: (s?: string) =>
        -descender(typeof s === 'undefined' ? fonts[0] : resolveFont(s)),
      xHeight: () => {
        const xHeight = fonts[0]?.tables?.os2?.sxHeight
        return xHeight
          ? (xHeight / fonts[0].unitsPerEm) * fontSize
          : fontSize / 2
      },
      measure: (
        s: string,
        style: {
          fontSize: number
          letterSpacing: number
          wordSpacing?: number
        }
      ) => {
        return this.measure(s, style, getShapedRuns)
      },
      getSVG: (
        s: string,
        style: {
          fontSize: number
          top: number
          left: number
          letterSpacing: number
          wordSpacing?: number
          direction?: TextDirection
        },
        band?: SkipInkBand
      ) => {
        return this.getSVG(s, style, getShapedRuns, synthesis, band)
      },
    }

    return engine
  }

  private patchFontFallbackResolver(
    font: opentype.Font,
    resolveFont: (word: string, fallback?: boolean) => opentype.Font
  ) {
    const brokenChars = []
    ;(font as any)._trackBrokenChars = brokenChars

    const originalStringToGlyphs = font.stringToGlyphs
    font.stringToGlyphs = (s: string, ...args: any) => {
      const glyphs = originalStringToGlyphs.call(font, s, ...args)

      for (let i = 0; i < glyphs.length; i++) {
        // Hitting an undefined glyph. We have to try to resolve it from other
        // fonts.
        // @TODO: This affects the kerning resolution but should be fine for now.
        if (glyphs[i].unicode === undefined) {
          const char = brokenChars.shift()
          const anotherFont = resolveFont(char)
          if (anotherFont !== font) {
            const glyph = anotherFont.charToGlyph(char)
            // Scale the glyph to match the current units per em.
            const scale = font.unitsPerEm / anotherFont.unitsPerEm
            const p = new opentype.Path()
            p.unitsPerEm = font.unitsPerEm
            p.commands = glyph.path.commands.map((command) => {
              const scaledCommand = { ...command }
              for (let k in scaledCommand) {
                if (typeof scaledCommand[k] === 'number') {
                  scaledCommand[k] *= scale
                }
              }
              return scaledCommand
            })
            const g = new opentype.Glyph({
              ...glyph,
              advanceWidth: glyph.advanceWidth * scale,
              xMin: glyph.xMin * scale,
              xMax: glyph.xMax * scale,
              yMin: glyph.yMin * scale,
              yMax: glyph.yMax * scale,
              path: p,
            })

            glyphs[i] = g
          }
        }
      }

      return glyphs
    }

    return () => {
      font.stringToGlyphs = originalStringToGlyphs
      ;(font as any)._trackBrokenChars = undefined
    }
  }

  private measure(
    content: string,
    {
      fontSize,
      letterSpacing = 0,
      wordSpacing,
      fontFeatureSettings,
    }: {
      fontSize: number
      letterSpacing: number
      wordSpacing?: number
      fontFeatureSettings?: string
    },
    getShapedRuns: GetShapedRuns
  ) {
    const shapedRuns = getShapedRuns(content, fontFeatureSettings)

    let totalWidth = 0
    let clusterCount = 0
    for (const [, font, glyphs] of shapedRuns) {
      let segmentWidth = 0
      for (let i = 0; i < glyphs.length; i++) {
        segmentWidth += glyphs[i].ax
        if (glyphs[i + 1]?.cl !== glyphs[i].cl) clusterCount++
      }

      totalWidth += (segmentWidth / font.unitsPerEm) * fontSize
    }

    // Like in browsers, letter spacing is added after every character,
    // including the last one, and a ligature is one character.
    const spacingWidth = letterSpacing * clusterCount
    const separators = wordSpacing
      ? content.match(WORD_SEPARATORS)?.length ?? 0
      : 0

    return totalWidth + spacingWidth + separators * toWordSpacing(wordSpacing)
  }

  private getSVG(
    content: string,
    {
      fontSize,
      top,
      left,
      letterSpacing = 0,
      wordSpacing,
      fontFeatureSettings,
      direction,
    }: {
      fontSize: number
      top: number
      left: number
      letterSpacing: number
      wordSpacing?: number
      fontFeatureSettings?: string
      direction?: TextDirection
    },
    getShapedRuns: GetShapedRuns,
    synthesis: Synthesis,
    band?: SkipInkBand
  ): GlyphPaths {
    if (fontSize === 0) {
      return { path: '', boldPath: '', boxes: [] }
    }

    let shapedRuns = getShapedRuns(
      content.replace(/\n/g, ''),
      fontFeatureSettings,
      direction
    )
    // The glyphs of each run are in visual order, and so are the runs of
    // right-to-left text when they're reversed.
    if (direction === 'rtl') shapedRuns = shapedRuns.slice().reverse()

    const boxes: GlyphBox[] = []

    let cursorX = left
    const cursorY = top

    let path = ''
    let boldPath = ''

    const extraWordSpacing = toWordSpacing(wordSpacing)

    // Process each font segment
    for (const [runText, font, glyphs] of shapedRuns) {
      const scale = fontSize / font.unitsPerEm
      const { bold, italic } = synthesis(font)
      const skew = italic ? SYNTHETIC_SKEW : 0

      // DEBUG: Uncomment to trace glyph positions
      // console.log(`getSVG segment: "${text}", fontSize=${fontSize}, letterSpacing=${letterSpacing}`)

      // Process shaped glyphs for this segment
      for (let i = 0; i < glyphs.length; i++) {
        const shapedGlyph = glyphs[i]

        // Get the glyph from opentype.js by ID
        const glyph = font.glyphs.get(shapedGlyph.g)

        // DEBUG: Uncomment to trace glyph positions
        // const char = text[i] || '?'
        // console.log(`  [${i}] char="${char}" glyph=${shapedGlyph.g} cursorX=${cursorX.toFixed(2)} ax=${shapedGlyph.ax} advance=${(shapedGlyph.ax * scale).toFixed(2)}px`)

        if (glyph && glyph.path) {
          // Calculate glyph position
          const gX = cursorX + shapedGlyph.dx * scale
          const gY = cursorY + shapedGlyph.dy * scale

          // Like `glyph.getPath()`, scaled by the units per em of the path.
          const data = glyphPathData(
            glyph.path.commands,
            gX,
            gY,
            fontSize / (glyph.path.unitsPerEm || 1000),
            skew
          )
          if (bold) boldPath += data
          else path += data

          // Compute band boxes for text decoration skip-ink
          if (band) {
            let commands = glyph.getPath(gX, gY, fontSize, {}).commands
            if (skew) commands = skewCommands(commands, gY, skew)
            const bandBoxes = computeBandBox(commands, band)
            if (bandBoxes.length) boxes.push(...bandBoxes)
          }
        }

        // Advance cursor by the shaped advance.
        cursorX += shapedGlyph.ax * scale

        // Letter spacing is added after the last glyph of every character,
        // and word spacing after the last glyph of a word separator.
        if (glyphs[i + 1]?.cl !== shapedGlyph.cl) {
          cursorX += letterSpacing
          if (extraWordSpacing && isWordSeparator(runText, shapedGlyph.cl)) {
            cursorX += extraWordSpacing
          }
        }
      }
    }

    return { path, boldPath, boxes }
  }
}

/** Slants path commands in px around the baseline at `y`. */
function skewCommands(
  commands: opentype.Path['commands'],
  y: number,
  skew: number
): opentype.Path['commands'] {
  return commands.map((command) => {
    const skewed = { ...command } as any
    if ('x' in command) skewed.x = command.x + skew * (y - command.y)
    if ('x1' in command) skewed.x1 = command.x1 + skew * (y - command.y1)
    if ('x2' in command) skewed.x2 = command.x2 + skew * (y - command.y2)
    return skewed
  })
}

// Rounds to 0.1px, half away from zero like `toPathData(1)` of opentype.js.
const round = (value: number) =>
  (value < 0 ? -Math.round(-value * 10) : Math.round(value * 10)) / 10

/**
 * The SVG path data of a glyph, from its commands in font units, positioned at
 * the baseline and scaled to px. Faster than transforming and serializing
 * opentype.js paths. `skew` slants it, by how far it moves points to the
 * right for each unit above the baseline.
 */
function glyphPathData(
  commands: opentype.Path['commands'],
  x: number,
  y: number,
  scale: number,
  skew = 0
) {
  const px = (cx: number, cy: number) => round(x + (cx + skew * cy) * scale)
  const py = (cy: number) => round(y - cy * scale)
  let data = ''
  for (const command of commands) {
    switch (command.type) {
      case 'M':
      case 'L':
        data += `${command.type}${px(command.x, command.y)} ${py(command.y)}`
        break
      case 'Q':
        data += `Q${px(command.x1, command.y1)} ${py(command.y1)} ${px(
          command.x,
          command.y
        )} ${py(command.y)}`
        break
      case 'C':
        data += `C${px(command.x1, command.y1)} ${py(command.y1)} ${px(
          command.x2,
          command.y2
        )} ${py(command.y2)} ${px(command.x, command.y)} ${py(command.y)}`
        break
      case 'Z':
        data += 'Z'
        break
    }
  }
  return data
}

function getLangFromFontName(name: string): Locale | undefined {
  const arr = name.split('_')
  const lang = arr[arr.length - 1]

  return lang === SUFFIX_WHEN_LANG_NOT_SET ? undefined : (lang as Locale)
}
