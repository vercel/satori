/**
 * Inline layout: text, inline boxes and atomic inlines, e.g. images and
 * `inline-block` elements, flow together in lines in a block container.
 * https://www.w3.org/TR/css-inline-3/
 *
 * The inline content of a block container is split into paragraphs at its
 * block-level children. Each paragraph is laid out as a leaf, like an
 * anonymous block box.
 */
import type { LayoutContext } from '../layout.js'
import type { SerializedStyle } from '../handler/expand.js'
import {
  getSyntheticBoldWidth,
  type FontEngine,
  type GlyphBox,
} from '../font.js'
import type FontLoader from '../font.js'
import type { Locale } from '../language.js'
import {
  isAbsolutelyPositioned,
  LayoutNode,
  type FloatExclusion,
} from '../layout-engine/index.js'
import { overlayAffine } from '../builder/transform.js'
import {
  buildXMLString,
  lengthToNumber,
  roundUpToLayout,
  pickBalancedLimit,
  MAX_BALANCED_LINES,
  snapToDevicePixels,
  roundToLayout,
  toLayoutScale,
  segment as segmentText,
  splitByBreakOpportunities,
  splitImages,
} from '../utils.js'
import buildText, {
  buildGlyphPaths,
  container as getContainer,
  getTextFillColor,
  getTextStrokeAttributes,
} from '../builder/text.js'
import buildDecoration, {
  getDecorationLines,
  getDecorationThickness,
  getUnderlineY,
} from '../builder/text-decoration.js'
import { buildDropShadow } from '../builder/shadow.js'
import { genMeasurer } from './measurer.js'
import {
  canBreakWords,
  getTabAdvance,
  getTabWidth,
  preprocess,
  processTextTransform,
  resolveTextAlign,
} from './processor.js'
import { getFontFeatureSettings } from './font-features.js'
import { getLineScales, parseTextFit, type FitLine } from './fit.js'
import buildTextNodes from './index.js'
import cssColorParse from 'parse-css-color'
import {
  LONG_SHADOW,
  buildLongShadows,
  parseLongShadow,
} from '../geometry/long-shadow.js'

export interface InlineEnv {
  font: FontLoader
  embedFont: boolean
  debug?: boolean
  graphemeImages?: Record<string, string>
  /** The scale that layouts are rounded at, see `roundUpToLayout()`. */
  pointScaleFactor?: number
  displayList?: import('../display-list.js').DisplayList
  /** Lays out a tree, used for atomic inlines. */
  computeLayout: (
    root: LayoutNode,
    options: { width?: number | 'min-content'; height?: number }
  ) => void
}

/** The box of an inline element, which is split into fragments by lines. */
export interface InlineBox {
  style: SerializedStyle
  /** Set when the paragraphs are finalized. */
  fragments: InlineBoxFragment[]
  /** The paragraphs the box is in, split by block-level elements. */
  paragraphs: Paragraph[]
  /** The inline boxes the box is in, from the outermost. */
  ancestors?: InlineBox[]
}

/**
 * How far `position: relative` moves the content of inline boxes, the boxes
 * from the outermost. Percentages are of the width of the paragraph.
 */
export function relativeOffset(boxes: InlineBox[], width: number) {
  let x = 0
  let y = 0
  for (const { style } of boxes) {
    if (style.position !== 'relative') continue
    const inset = (side: string) =>
      style[side] === undefined || style[side] === 'auto'
        ? undefined
        : toNumber(style[side], style, width)
    x += inset('left') ?? -(inset('right') ?? 0)
    y += inset('top') ?? -(inset('bottom') ?? 0)
  }
  return [x, y]
}

/** A fragment of an inline box, relative to its paragraph. */
export interface InlineBoxFragment {
  paragraph: Paragraph
  left: number
  top: number
  width: number
  height: number
  /** Whether the fragment starts or ends the box, with its edges drawn. */
  first: boolean
  last: boolean
}

export interface TextRun {
  content: string
  /** The style of the element the text is in. */
  style: SerializedStyle
  inheritedStyle: SerializedStyle
  locale?: Locale
  id: string
  /** The inline boxes the text is in, from the outermost. */
  boxes: InlineBox[]
}

/** An `inline-block` element or a replaced element, laid out on its own. */
export interface AtomicInline {
  node: LayoutNode
  style: SerializedStyle
  paragraph?: Paragraph
}

type Item =
  | { kind: 'text'; run: TextRun }
  | { kind: 'open'; box: InlineBox; continuation?: boolean }
  | { kind: 'close'; box: InlineBox; continued?: boolean }
  | { kind: 'atomic'; atomic: AtomicInline }
  | { kind: 'break' }

interface Segment {
  item: Item
  /** The text of a text segment, without forced line breaks. */
  text?: string
  width: number
  /** Set by `flow()`. */
  x: number
}

interface Word {
  segments: Segment[]
  /** A forced line break before the word. */
  forceBreak: boolean
  /** Whether lines can be wrapped after the word. */
  canBreakAfter: boolean
  width: number
  /** The width of collapsible spaces at the end, which hang at a line end. */
  trailing: number
}

interface Line {
  words: Word[]
  width: number
  trailing: number
  top: number
  /** Where the line starts, beside floats on the left. */
  left: number
  /** The width for the content of the line, beside floats and the indent. */
  available: number
  /** The distance of the baseline from the top. */
  baseline: number
  height: number
  /** The scale of the font size with `text-fit`. */
  scale: number
}

interface AtomicLayout {
  width: number
  marginBoxWidth: number
  marginBoxHeight: number
  /** The distance of the baseline from the top of the margin box. */
  ascent: number
}

interface RunState {
  engine: FontEngine
  measureText: (text: string) => number
  isImage: (s: string) => boolean
  /** The distance the baseline is raised by `vertical-align`. */
  shift: number
}

const COLLAPSIBLE_WHITE_SPACE = ['normal', 'nowrap', 'pre-line']

const SIDES = ['Top', 'Right', 'Bottom', 'Left']

/** Whether a box has margins, padding or borders on any side. */
function hasBoxEdges(style: SerializedStyle) {
  const isZero = (value: unknown) =>
    value === undefined || value === 0 || value === '0' || value === '0px'
  return SIDES.some(
    (side) =>
      !isZero(style[`margin${side}`]) ||
      !isZero(style[`padding${side}`]) ||
      (!isZero(style[`border${side}Width`]) &&
        !['none', 'hidden', undefined].includes(
          style[`border${side}Style`] as string
        ))
  )
}
const PRESERVED_LINE_BREAKS = ['pre', 'pre-wrap', 'pre-line']
const NO_SOFT_WRAP = ['pre', 'nowrap']
const OBJECT_REPLACEMENT = '\uFFFC'
// Metrics of the first available font are those of a space.
const STRUT = ' '

function toNumber(
  value: unknown,
  style: SerializedStyle,
  percentageBase: number
): number {
  if (typeof value === 'number') return value
  if (typeof value !== 'string' || value === 'auto') return 0
  return (
    lengthToNumber(
      value,
      style.fontSize as number,
      percentageBase,
      style as Record<string, any>,
      true
    ) || 0
  )
}

function isFullyTransparent(color: string): boolean {
  if (color === 'transparent') return true
  const parsed = cssColorParse(color)
  return parsed ? parsed.alpha === 0 : false
}

/**
 * Collects the inline content of a block container into paragraphs, in tree
 * order with its block-level children.
 */
export class InlineFormatting {
  private paragraph: Paragraph | null = null
  /** The inline boxes that are open, from the outermost. */
  private open: InlineBox[] = []

  constructor(
    readonly container: LayoutNode,
    readonly style: SerializedStyle,
    readonly env: InlineEnv
  ) {}

  private current() {
    if (!this.paragraph) {
      this.paragraph = new Paragraph(this.style, this.env)
      this.container.insertChild(this.paragraph.node)
      // Boxes split by a block-level element continue in the paragraph.
      for (const box of this.open) {
        this.paragraph.items.push({ kind: 'open', box, continuation: true })
        box.paragraphs.push(this.paragraph)
      }
    }
    return this.paragraph
  }

  addText(run: TextRun) {
    run.boxes = [...this.open]
    const paragraph = this.current()
    paragraph.items.push({ kind: 'text', run })
    return paragraph
  }

  openBox(box: InlineBox) {
    box.ancestors = [...this.open]
    const paragraph = this.current()
    paragraph.items.push({ kind: 'open', box })
    box.paragraphs.push(paragraph)
    this.open.push(box)
  }

  closeBox(box: InlineBox) {
    this.open.pop()
    this.paragraph?.items.push({ kind: 'close', box })
  }

  addAtomic(atomic: AtomicInline) {
    const paragraph = this.current()
    atomic.paragraph = paragraph
    paragraph.items.push({ kind: 'atomic', atomic })
  }

  addBreak() {
    this.current().items.push({ kind: 'break' })
  }

  /**
   * A float is laid out before the paragraph it's in, so the paragraph wraps
   * around it.
   */
  addFloat(node: LayoutNode) {
    if (this.paragraph) this.paragraph.nearFloats = true
    const index = this.paragraph
      ? this.container.children.indexOf(this.paragraph.node)
      : -1
    this.container.insertChild(node, index === -1 ? undefined : index)
  }

  /** A block-level element ends the paragraph. */
  breakForBlock() {
    if (!this.paragraph) return
    for (let i = this.open.length - 1; i >= 0; i--) {
      this.paragraph.items.push({
        kind: 'close',
        box: this.open[i],
        continued: true,
      })
    }
    this.removeIfCollapsed()
    this.paragraph?.seal()
    this.paragraph = null
  }

  /** The end of the content of the container. */
  end() {
    this.removeIfCollapsed()
    this.paragraph?.seal()
  }

  /**
   * Like in browsers, a paragraph of white space that collapses away has no
   * line boxes, e.g. between block-level elements, so it's removed. It would
   * also separate the margins of the elements around it.
   */
  private removeIfCollapsed() {
    if (this.paragraph?.collapsesAway()) {
      this.container.removeChild(this.paragraph.node)
    }
  }
}

export class Paragraph {
  // An anonymous block box of the lines, which wraps around floats.
  readonly node = new LayoutNode({ display: 'block' })
  readonly items: Item[] = []

  /**
   * Whether the paragraph only has white space that collapses, in inline boxes
   * without margins, padding or borders.
   */
  collapsesAway() {
    return this.items.every((item) => {
      if (item.kind === 'open' || item.kind === 'close') {
        return !hasBoxEdges(item.box.style)
      }
      if (item.kind !== 'text') return false
      const whiteSpace = String(item.run.style.whiteSpace ?? 'normal')
      if (!COLLAPSIBLE_WHITE_SPACE.includes(whiteSpace)) return false
      // Preserved line breaks are forced breaks.
      return PRESERVED_LINE_BREAKS.includes(whiteSpace)
        ? /^[ \t]*$/.test(item.run.content)
        : /^[ \t\n\r\f]*$/.test(item.run.content)
    })
  }
  private words: Word[] | null = null
  private lines: Line[] = []
  private runStates = new Map<TextRun, RunState>()
  private scaledEngines = new Map<TextRun, Map<number, FontEngine>>()
  private atomicLayouts = new Map<AtomicInline, AtomicLayout>()
  private atomicWidth = NaN
  private finalized = false
  /** The floats of the last measurement, which is the final one. */
  private exclusions: FloatExclusion[] = []
  /** Whether a float is in the paragraph or before it, which it may wrap around. */
  nearFloats = false
  /** The pieces of each run, set by `finalize()`. */
  private pieces = new Map<
    TextRun,
    { text: string; x: number; width: number; line: number; baseline: number }[]
  >()
  /** Set when the paragraph is only text of the container. */
  simple?: {
    first: TextRun
    delegate?: ReturnType<typeof buildTextNodes>
  } | null

  constructor(readonly style: SerializedStyle, readonly env: InlineEnv) {
    this.node.measure = (width, _height, exclusions, minContent) =>
      this.measure(width, exclusions, minContent)
    this.node.lastBaseline = (width) => {
      this.flow(width)
      const last = this.lines[this.lines.length - 1]
      return last ? last.top + last.baseline : undefined
    }
  }

  private sealed = false

  /**
   * After every run is in the paragraph. `isSimple()` is false until then, so
   * a leading text run does not lock the simple path before `<em>` and other
   * inlines are added.
   */
  seal() {
    this.sealed = true
    this.simple = undefined
  }

  /** Whether the paragraph is only text directly in the container. */
  isSimple() {
    if (!this.sealed) return false
    if (this.simple === undefined) {
      const first = this.items[0]
      this.simple =
        first?.kind === 'text' &&
        this.items.every(
          (item) => item.kind === 'text' && item.run.style === this.style
        )
          ? { first: first.run }
          : null
    }
    return !!this.simple
  }

  /** The text of a simple paragraph. */
  get text() {
    return this.items
      .map((item) => (item.kind === 'text' ? item.run.content : ''))
      .join('')
  }

  private engine(style: SerializedStyle, locale?: Locale, scale = 1) {
    return this.env.font.getEngine(
      (style.fontSize as number) * scale,
      style.lineHeight as any,
      style as any,
      locale
    )
  }

  /** The engine of a run at the scaled font size of a fitted line. */
  private runEngine(run: TextRun, scale = 1) {
    if (scale === 1) return this.runState(run).engine
    let engines = this.scaledEngines.get(run)
    if (!engines) {
      engines = new Map()
      this.scaledEngines.set(run, engines)
    }
    let engine = engines.get(scale)
    if (!engine) {
      engine = this.engine(run.style, run.locale, scale)
      engines.set(scale, engine)
    }
    return engine
  }

  private runState(run: TextRun): RunState {
    let state = this.runStates.get(run)
    if (!state) {
      const engine = this.engine(run.style, run.locale)
      const { graphemeImages } = this.env
      const isImage = (s: string) =>
        !!(
          graphemeImages &&
          Object.prototype.hasOwnProperty.call(graphemeImages, s) &&
          graphemeImages[s]
        )
      const { measureText } = genMeasurer(engine, isImage, {
        fontSize: run.style.fontSize as number,
        letterSpacing: run.style.letterSpacing as number,
        wordSpacing: run.style.wordSpacing as number,
        fontFeatureSettings: getFontFeatureSettings(run.style),
      })
      let shift = 0
      let parentStyle = this.style
      for (const box of run.boxes) {
        shift += verticalShift(box.style, parentStyle)
        parentStyle = box.style
      }
      state = { engine, measureText, isImage, shift }
      this.runStates.set(run, state)
    }
    return state
  }

  /**
   * Collapses white space across the text of the paragraph, and splits it
   * into words at line break opportunities.
   */
  private prepare() {
    if (this.words) return this.words

    let content = ''
    // The item of each code unit.
    const owners: number[] = []
    const markers = new Map<number, number[]>()
    const collapsible = (index: number) => {
      const item = this.items[owners[index]]
      return (
        item?.kind === 'text' &&
        COLLAPSIBLE_WHITE_SPACE.includes(item.run.style.whiteSpace as string)
      )
    }
    const removeTrailingSpace = () => {
      const last = content.length - 1
      if (content[last] === ' ' && collapsible(last)) {
        content = content.slice(0, -1)
        owners.pop()
      }
    }

    // Spaces are collapsed across inline boxes, and removed at the start.
    let afterCollapsibleSpace = true
    this.items.forEach((item, index) => {
      if (item.kind === 'text') {
        const { style, locale } = item.run
        const whiteSpace = style.whiteSpace as string
        const collapse = COLLAPSIBLE_WHITE_SPACE.includes(whiteSpace)
        let text = processTextTransform(
          item.run.content,
          style.textTransform as string,
          locale
        )
        if (!PRESERVED_LINE_BREAKS.includes(whiteSpace)) {
          text = text.replace(/\n/g, ' ')
        }
        if (collapse) {
          text = text.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n')
        }
        for (let i = 0; i < text.length; i++) {
          const char = text[i]
          if (collapse && char === ' ' && afterCollapsibleSpace) continue
          if (char === '\n') removeTrailingSpace()
          content += char
          owners.push(index)
          afterCollapsibleSpace = (collapse && char === ' ') || char === '\n'
        }
      } else if (item.kind === 'atomic') {
        content += OBJECT_REPLACEMENT
        owners.push(index)
        afterCollapsibleSpace = false
      } else if (item.kind === 'break') {
        removeTrailingSpace()
        content += '\n'
        owners.push(index)
        afterCollapsibleSpace = true
      } else {
        const offset = content.length
        markers.set(offset, [...(markers.get(offset) || []), index])
      }
    })
    removeTrailingSpace()

    // Markers after the removed spaces are at the end.
    for (const offset of [...markers.keys()]) {
      if (offset > content.length) {
        const moved = markers.get(offset)
        markers.delete(offset)
        markers.set(content.length, [
          ...(markers.get(content.length) || []),
          ...moved,
        ])
      }
    }

    const { words: texts, requiredBreaks } = content
      ? splitByBreakOpportunities(content, this.style.wordBreak as string)
      : { words: [] as string[], requiredBreaks: [] as boolean[] }
    if (!texts.length) {
      // Only empty inline boxes.
      texts.push('')
    }

    let offset = 0
    this.words = texts.map((text, index) => {
      const start = offset
      const end = offset + text.length
      offset = end
      const isFirst = index === 0
      const isLast = index === texts.length - 1
      const segments: Segment[] = []

      for (let p = start; p <= end; p++) {
        const here = markers.get(p) || []
        for (const [k, markerIndex] of here.entries()) {
          const item = this.items[markerIndex]
          // Boxes end in the word before them, and start in the word after.
          // Empty boxes, opened and closed at the same offset, stay in the
          // word before them, like in browsers.
          const isEmpty =
            item.kind === 'close'
              ? here.slice(0, k).some((i) => {
                  const other = this.items[i]
                  return other.kind === 'open' && other.box === item.box
                })
              : item.kind === 'open' &&
                here.slice(k + 1).some((i) => {
                  const other = this.items[i]
                  return other.kind === 'close' && other.box === item.box
                })
          const belongs =
            item.kind === 'close' || isEmpty
              ? p > start || isFirst
              : p < end || (isLast && p === end)
          if (belongs) segments.push({ item, width: 0, x: 0 })
        }
        if (p === end) break

        const char = content[p]
        const item = this.items[owners[p]]
        if (item.kind === 'text') {
          if (char === '\n') continue
          const last = segments[segments.length - 1]
          // Tabs are in segments of their own, see `placeTabs()`.
          if (
            last &&
            last.item === item &&
            (last.text[0] === '\t') === (char === '\t')
          ) {
            last.text += char
          } else {
            segments.push({ item, text: char, width: 0, x: 0 })
          }
        } else if (item.kind === 'atomic') {
          segments.push({ item, width: 0, x: 0 })
        }
      }

      // Whether the text before the break opportunity can wrap.
      const lastItem = this.items[owners[end - 1]]
      const whiteSpace =
        lastItem?.kind === 'text'
          ? (lastItem.run.style.whiteSpace as string)
          : (this.style.whiteSpace as string)

      return {
        segments,
        forceBreak: !!requiredBreaks[index],
        canBreakAfter: !NO_SOFT_WRAP.includes(whiteSpace),
        width: 0,
        trailing: 0,
      }
    })
    return this.words
  }

  /** Lays out an atomic inline, which shrinks to fit the width. */
  /** The content height of the container, if its height is a length. */
  private containerHeight() {
    const { height } = this.style
    if (typeof height !== 'number') return
    if (this.style.boxSizing === 'content-box') return height
    const inset = (name: string) => (this.style[name] as number) || 0
    return Math.max(
      0,
      height -
        inset('paddingTop') -
        inset('paddingBottom') -
        inset('borderTopWidth') -
        inset('borderBottomWidth')
    )
  }

  private layoutAtomic(atomic: AtomicInline, width: number): AtomicLayout {
    const cached = this.atomicLayouts.get(atomic)
    if (cached && this.atomicWidth === width) return cached

    const { node } = atomic
    // Percentages of heights are of the height of the container, if it's
    // definite.
    const height = [
      node.style.height,
      node.style.minHeight,
      node.style.maxHeight,
    ].some((value) => typeof value === 'string' && value.endsWith('%'))
      ? this.containerHeight()
      : undefined
    const computeLayout = (
      root: LayoutNode,
      options: { width?: number | 'min-content' }
    ) => this.env.computeLayout(root, { ...options, height })
    const marginWidth = () =>
      node.layout.width + node.layout.margin.left + node.layout.margin.right
    const margins = () => node.layout.margin.left + node.layout.margin.right
    const hasWidth = Number.isFinite(width)
    // Laid out on its own, the box ignores sizing keywords, so they're
    // resolved here.
    const size = node.style.width
    // Lays the box out with a border box width.
    const layoutWithWidth = (borderBoxWidth: number) => {
      const { padding, border } = node.layout
      const insets =
        node.style.boxSizing === 'content-box'
          ? padding.left + padding.right + border.left + border.right
          : 0
      node.style.width = Math.max(0, borderBoxWidth - insets)
      computeLayout(node, {})
      node.style.width = size
    }
    if (size === 'min-content') {
      computeLayout(node, { width: 'min-content' })
    } else if (size === 'stretch' && hasWidth) {
      computeLayout(node, {})
      layoutWithWidth(width - margins())
    } else if (typeof size === 'object' && 'fitContent' in size) {
      // The limit, clamped between the min-content and max-content widths.
      computeLayout(node, {})
      const maxContent = node.layout.width
      computeLayout(node, { width: 'min-content' })
      const minContent = node.layout.width
      const { padding, border } = node.layout
      const insets =
        node.style.boxSizing === 'content-box'
          ? padding.left + padding.right + border.left + border.right
          : 0
      const limit =
        typeof size.fitContent === 'number'
          ? size.fitContent
          : hasWidth
          ? (parseFloat(size.fitContent) / 100) * width
          : Infinity
      layoutWithWidth(
        Math.min(maxContent, Math.max(minContent, limit + insets))
      )
    } else {
      // Percentages are of the width of the paragraph.
      const isPercentage = [
        node.style.width,
        node.style.minWidth,
        node.style.maxWidth,
      ].some((value) => typeof value === 'string' && value.endsWith('%'))
      computeLayout(node, isPercentage && hasWidth ? { width } : {})
      // Except for `max-content`, boxes shrink to fit the width.
      if (
        size !== 'max-content' &&
        !isPercentage &&
        hasWidth &&
        marginWidth() > width
      ) {
        computeLayout(node, { width: Math.max(0, width - margins()) })
      }
    }

    const { layout } = node
    const marginBoxHeight =
      layout.height + layout.margin.top + layout.margin.bottom
    // The baseline of the last line, or the bottom margin edge.
    const baseline =
      atomic.style.overflow === 'hidden' ? undefined : findBaseline(node)
    const result: AtomicLayout = {
      width: layout.width,
      marginBoxWidth: marginWidth(),
      marginBoxHeight,
      ascent:
        baseline === undefined ? marginBoxHeight : layout.margin.top + baseline,
    }
    this.atomicLayouts.set(atomic, result)
    return result
  }

  /**
   * Breaks the paragraph into lines that fit the width, beside floats, and
   * balances them with `text-wrap: balance`, like plain text.
   */
  private flow(
    width: number,
    exclusions: FloatExclusion[] = [],
    minContent = false
  ) {
    const result = this.breakLines(width, exclusions, minContent)
    const count = this.lines.length
    if (
      this.style.textWrap !== 'balance' ||
      minContent ||
      count < 2 ||
      !Number.isFinite(width)
    ) {
      return result
    }
    // Like in Chrome, only short paragraphs are balanced.
    if (count > MAX_BALANCED_LINES) return result
    // The narrowest lines that don't make the paragraph longer, still aligned
    // in the available width.
    let low = 0
    let high = width
    while (high - low > 0.5) {
      const limit = (low + high) / 2
      this.breakLines(width, exclusions, false, limit)
      if (this.lines.length > count) low = limit
      else high = limit
    }
    // Like Chrome, the lines are as even as possible: of the breaks between
    // that and the available width, the ones with the least squared space
    // left at the ends of the lines.
    const limit = pickBalancedLimit(high, width, (candidate) => {
      this.breakLines(width, exclusions, false, candidate)
      return this.lines.length === count
        ? this.lines.map((line) => line.width - line.trailing)
        : undefined
    })
    return this.breakLines(width, exclusions, false, limit)
  }

  /**
   * Breaks the paragraph into lines that fit the width, beside floats, and
   * aligns them. Lines are at most `limit` wide, but still aligned in the
   * available width.
   */
  private breakLines(
    width: number,
    exclusions: FloatExclusion[] = [],
    minContent = false,
    limit = Infinity
  ) {
    const words = this.prepare().slice()
    if (this.atomicWidth !== width) {
      this.atomicLayouts.clear()
      this.atomicWidth = width
    }

    const containerWidth = Number.isFinite(width) ? width : 0
    const measureWord = (word: Word) => {
      word.width = 0
      word.trailing = 0
      for (const segment of word.segments) {
        const { item } = segment
        if (item.kind === 'text') {
          const { measureText } = this.runState(item.run)
          segment.width = measureText(segment.text)
          const collapse = COLLAPSIBLE_WHITE_SPACE.includes(
            item.run.style.whiteSpace as string
          )
          const trimmed = segment.text.trimEnd()
          word.trailing =
            collapse && trimmed !== segment.text
              ? segment.width - measureText(trimmed)
              : 0
        } else if (item.kind === 'open') {
          const { style } = item.box
          segment.width = item.continuation
            ? 0
            : toNumber(style.marginLeft, style, containerWidth) +
              ((style.borderLeftWidth as number) || 0) +
              toNumber(style.paddingLeft, style, containerWidth)
        } else if (item.kind === 'close') {
          const { style } = item.box
          segment.width = item.continued
            ? 0
            : toNumber(style.marginRight, style, containerWidth) +
              ((style.borderRightWidth as number) || 0) +
              toNumber(style.paddingRight, style, containerWidth)
        } else if (item.kind === 'atomic') {
          segment.width = this.layoutAtomic(item.atomic, width).marginBoxWidth
          word.trailing = 0
        }
        word.width += segment.width
      }
    }
    words.forEach(measureWord)

    // Tabs move to the next tab stop, from the start of the line at `x`.
    const placeTabs = (word: Word, x: number) => {
      if (!word.segments.some((s) => s.text?.[0] === '\t')) return
      word.width = 0
      for (const segment of word.segments) {
        const { item } = segment
        if (item.kind === 'text' && segment.text?.[0] === '\t') {
          const { measureText } = this.runState(item.run)
          const spaceWidth = measureText(' ')
          segment.width = getTabAdvance(
            x + word.width,
            segment.text.length,
            getTabWidth(item.run.style, spaceWidth),
            spaceWidth
          )
        }
        word.width += segment.width
      }
    }

    const breakWords = canBreakWords(
      this.style.wordBreak as string,
      this.style.overflowWrap as string
    )
    const allowBreakWord = minContent
      ? breakWords.allowBreakWordInMinContent
      : breakWords.allowBreakWord
    // The first line is shorter by the indent.
    const indent = toNumber(this.style.textIndent, this.style, containerWidth)

    // Line heights include the strut of the container.
    const strut = this.engine(this.style)
    const strutAscent = roundToLayout(
      strut.baseline(STRUT),
      toLayoutScale(this.env.pointScaleFactor)
    )
    const strutDescent =
      roundToLayout(
        strut.height(STRUT),
        toLayoutScale(this.env.pointScaleFactor)
      ) - strutAscent
    // `start` and `end` follow `direction`. Lines with inline boxes or atomic
    // inlines are aligned, but their content isn't reordered with `rtl` yet.
    const textAlign = resolveTextAlign(
      this.style.textAlign,
      this.style.direction
    )

    // Lines are shortened by the floats beside them. A line that is at least
    // as tall as the strut is beside the floats from its top to there.
    const placeLine = (line: Line, top: number) => {
      let left = 0
      let right = 0
      for (const exclusion of exclusions) {
        if (
          exclusion.top < top + strutAscent + strutDescent &&
          exclusion.bottom > top
        ) {
          left = Math.max(left, exclusion.left)
          right = Math.max(right, exclusion.right)
        }
      }
      line.top = top
      line.left = left
      line.available = width - left - right - (lines.length === 1 ? indent : 0)
    }
    // The next position below `top` where floats end.
    const nextFloatBottom = (top: number) => {
      let next = Infinity
      for (const { bottom } of exclusions) {
        if (bottom > top) next = Math.min(next, bottom)
      }
      return next
    }

    const lines: Line[] = []
    let line: Line | undefined
    let top = 0
    let wrapped = false
    let canBreak = false

    // Lays out the words of a line vertically, and moves below it.
    const finishLine = (current: Line) => {
      const layoutScale = toLayoutScale(this.env.pointScaleFactor)
      let ascent =
        current.scale === 1
          ? strutAscent
          : roundToLayout(strutAscent * current.scale, layoutScale)
      let descent =
        current.scale === 1
          ? strutDescent
          : roundToLayout(strutDescent * current.scale, layoutScale)
      // Atomic inlines aligned to the top or bottom of the line box.
      const lineAligned: { ascent: number; height: number; top: boolean }[] = []
      for (const word of current.words) {
        for (const segment of word.segments) {
          const { item } = segment
          if (item.kind === 'text' && segment.text) {
            const { shift } = this.runState(item.run)
            const engine = this.runEngine(item.run, current.scale)
            const a = roundToLayout(
              engine.baseline(segment.text),
              toLayoutScale(this.env.pointScaleFactor)
            )
            const d =
              roundToLayout(
                engine.height(segment.text),
                toLayoutScale(this.env.pointScaleFactor)
              ) - a
            ascent = Math.max(ascent, a + shift)
            descent = Math.max(descent, d - shift)
          } else if (item.kind === 'atomic') {
            const atomic = this.layoutAtomic(item.atomic, width)
            const align = this.atomicAlignment(item.atomic, atomic, strut)
            if (align.lineRelative) {
              lineAligned.push({
                ascent: atomic.ascent,
                height: atomic.marginBoxHeight,
                top: align.lineRelative === 'top',
              })
            } else {
              ascent = Math.max(ascent, align.ascent)
              descent = Math.max(descent, align.descent)
            }
          }
        }
      }
      for (const aligned of lineAligned) {
        if (aligned.height > ascent + descent) {
          if (aligned.top) descent = aligned.height - ascent
          else ascent = aligned.height - descent
        }
      }
      current.baseline = ascent
      current.height = ascent + descent
      top = current.top + current.height
    }

    const newLine = (): Line => {
      if (line) finishLine(line)
      const created: Line = {
        words: [],
        width: 0,
        trailing: 0,
        top: 0,
        left: 0,
        available: width,
        baseline: 0,
        height: 0,
        scale: 1,
      }
      lines.push(created)
      placeLine(created, top)
      return created
    }

    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      if (!line || (i > 0 && word.forceBreak)) {
        line = newLine()
      } else {
        placeTabs(word, line.width + (lines.length === 1 ? indent : 0))
        if (
          line.words.length &&
          canBreak &&
          line.width + word.width - word.trailing >
            Math.min(line.available, limit) + 1e-3
        ) {
          line = newLine()
          wrapped = true
        }
      }
      if (!line.words.length) {
        placeTabs(word, lines.length === 1 ? indent : 0)
      }

      // A line that doesn't fit beside floats moves down until it does.
      while (
        !line.words.length &&
        word.width - word.trailing > line.available + 1e-3 &&
        nextFloatBottom(line.top) < Infinity
      ) {
        placeLine(line, nextFloatBottom(line.top))
      }

      // Break a word that doesn't fit on a line between its characters.
      if (
        allowBreakWord &&
        !line.words.length &&
        word.width - word.trailing > line.available + 1e-3
      ) {
        const parts = splitWord(word)
        if (parts.length > 1) {
          parts.forEach(measureWord)
          words.splice(i, 1, ...parts)
          i--
          continue
        }
      }

      line.words.push(word)
      line.width += word.width
      line.trailing = word.trailing
      canBreak = word.canBreakAfter
    }
    if (line) finishLine(line)

    // With `text-fit`, the lines are scaled to fill their line boxes after
    // wrapping, and stacked again at their new heights. Like in browsers,
    // lines beside floats aren't scaled.
    const fit = parseTextFit(this.style.textFit)
    if (
      fit &&
      !minContent &&
      Number.isFinite(width) &&
      width > 0 &&
      !exclusions.length &&
      lines.length
    ) {
      if (this.fitLines(fit, lines)) {
        top = 0
        for (const current of lines) {
          current.top = top
          finishLine(current)
        }
      }
    }

    let maxWidth = 0
    lines.forEach((current, index) => {
      // Align the line.
      const lineWidth = current.width - current.trailing
      const lineIndent = index === 0 ? indent : 0
      maxWidth = Math.max(maxWidth, current.left + lineWidth + lineIndent)
      let x = current.left + lineIndent
      let gap = 0
      if (Number.isFinite(width)) {
        const remaining = current.available - lineWidth
        if (textAlign === 'right') {
          x += remaining
        } else if (textAlign === 'center') {
          x += remaining / 2
        } else if (
          textAlign === 'justify' &&
          index < lines.length - 1 &&
          !lines[index + 1].words[0]?.forceBreak &&
          current.words.length > 1
        ) {
          gap = remaining / (current.words.length - 1)
        }
        if (this.env.embedFont) x = Math.round(x)
      }
      current.words.forEach((word, wordIndex) => {
        for (const segment of word.segments) {
          segment.x = x
          x += segment.width
        }
        if (wordIndex < current.words.length - 1) x += gap
      })
    })

    this.lines = lines
    return {
      width: Math.max(maxWidth, wrapped ? width : 0),
      height: top,
    }
  }

  /**
   * Scales the text of each line with `text-fit`, and returns whether any
   * line was scaled. Fixed letter and word spacing, tabs, the indent, the
   * edges of inline boxes and atomic inlines aren't scaled.
   */
  private fitLines(
    fit: NonNullable<ReturnType<typeof parseTextFit>>,
    lines: Line[]
  ) {
    const spacingOf = (text: string, style: SerializedStyle) => {
      let spacing = 0
      for (const char of segmentText(text, 'grapheme')) {
        spacing += (style.letterSpacing as number) || 0
        if (char === ' ') spacing += (style.wordSpacing as number) || 0
      }
      return spacing
    }
    const fixedOf = (segment: Segment) => {
      const { item } = segment
      if (item.kind !== 'text' || !segment.text || segment.text[0] === '\t') {
        return segment.width
      }
      return Math.min(segment.width, spacingOf(segment.text, item.run.style))
    }
    // The fixed part of the white space that hangs at the end of a word.
    const trailingFixedOf = (word: Word) => {
      if (!word.trailing) return 0
      for (let k = word.segments.length - 1; k >= 0; k--) {
        const { item, text = '' } = word.segments[k]
        if (item.kind !== 'text') continue
        const hanging = text.slice(text.trimEnd().length)
        return Math.min(word.trailing, spacingOf(hanging, item.run.style))
      }
      return 0
    }
    const data: FitLine[] = lines.map((line, index) => {
      let scalable = 0
      for (const word of line.words) {
        for (const segment of word.segments) {
          scalable += segment.width - fixedOf(segment)
        }
      }
      const lastWord = line.words[line.words.length - 1]
      if (lastWord) scalable -= line.trailing - trailingFixedOf(lastWord)
      return {
        scalable: Math.max(0, scalable),
        // A little less than the exact space, so rounding doesn't overflow.
        remaining: line.available - (line.width - line.trailing) - 0.01,
        forcedBreak: !!lines[index + 1]?.words[0]?.forceBreak,
      }
    })
    const scales = getLineScales(fit, data)
    if (scales.every((scale) => Math.abs(scale - 1) < 1e-6)) return false
    lines.forEach((line, index) => {
      const scale = scales[index]
      line.scale = scale
      if (scale === 1) return
      line.width = 0
      for (const word of line.words) {
        const trailingFixed = trailingFixedOf(word)
        word.width = 0
        for (const segment of word.segments) {
          const fixed = fixedOf(segment)
          segment.width = fixed + (segment.width - fixed) * scale
          word.width += segment.width
        }
        word.trailing = trailingFixed + (word.trailing - trailingFixed) * scale
        line.width += word.width
      }
      line.trailing = line.words[line.words.length - 1]?.trailing ?? 0
    })
    return true
  }

  /** The vertical position of an atomic inline relative to the baseline. */
  private atomicAlignment(
    atomic: AtomicInline,
    layout: AtomicLayout,
    strut: FontEngine
  ): { ascent: number; descent: number; lineRelative?: 'top' | 'bottom' } {
    const { ascent, marginBoxHeight: height } = layout
    const align = atomic.style.verticalAlign
    const fontSize = this.style.fontSize as number
    switch (align) {
      case 'middle': {
        // The middle is aligned to the baseline plus half the x-height.
        const middle = fontSize * 0.25
        return {
          ascent: height / 2 + middle,
          descent: height / 2 - middle,
        }
      }
      case 'text-top': {
        const a = strut.ascent(STRUT)
        return { ascent: a, descent: height - a }
      }
      case 'text-bottom': {
        const d = strut.descent(STRUT)
        return { ascent: height - d, descent: d }
      }
      case 'top':
      case 'bottom':
        return { ascent, descent: height - ascent, lineRelative: align }
      default: {
        const shift = verticalShift(atomic.style, this.style)
        return { ascent: ascent + shift, descent: height - ascent - shift }
      }
    }
  }

  measure(
    width: number,
    exclusions: FloatExclusion[] = [],
    minContent = false
  ) {
    this.exclusions = exclusions
    const { width: measuredWidth, height } = this.flow(
      width,
      exclusions,
      minContent
    )
    const first = this.lines[0]
    const last = this.lines[this.lines.length - 1]
    this.node.lineBoxes = this.lines.map((line) => ({
      top: line.top,
      height: line.height,
    }))
    if (this.node.fragmentation) {
      this.node.fragmentation.lineBoxHeights = this.lines.map((l) => l.height)
      this.node.fragmentation.lineBoxTops = this.lines.map((l) => l.top)
    }
    return {
      width: roundUpToLayout(
        measuredWidth,
        toLayoutScale(this.env.pointScaleFactor),
        1e-3
      ),
      height,
      firstBaseline: first ? first.top + first.baseline : undefined,
      lastBaseline: last ? last.top + last.baseline : undefined,
    }
  }

  /**
   * Lays out the paragraph with its final width, and positions its pieces,
   * inline box fragments and atomic inlines.
   */
  finalize() {
    if (this.finalized) return
    this.finalized = true

    const { width } = this.node.layout
    this.flow(width, this.exclusions)
    this.pieces.clear()

    const open: InlineBox[] = []
    const fragmentStart = new Map<InlineBox, { x: number; first: boolean }>()
    const containerWidth = width

    const addFragment = (
      box: InlineBox,
      line: Line,
      right: number,
      last: boolean
    ) => {
      const start = fragmentStart.get(box)
      const { style } = box
      const engine = this.engine(style, undefined, line.scale)
      const ascent = engine.ascent(STRUT)
      const descent = engine.descent(STRUT)
      const shift = this.boxShift(box)
      const baseline = line.top + line.baseline - shift
      const paddingTop = toNumber(style.paddingTop, style, containerWidth)
      const paddingBottom = toNumber(style.paddingBottom, style, containerWidth)
      const top =
        baseline - ascent - paddingTop - ((style.borderTopWidth as number) || 0)
      const bottom =
        baseline +
        descent +
        paddingBottom +
        ((style.borderBottomWidth as number) || 0)
      box.fragments.push({
        paragraph: this,
        left: start.x,
        top,
        width: Math.max(0, right - start.x),
        height: bottom - top,
        first: start.first,
        last,
      })
    }

    for (const line of this.lines) {
      const lineStart = line.words[0]?.segments[0]?.x ?? 0
      for (const box of open)
        fragmentStart.set(box, { x: lineStart, first: false })
      let x = lineStart

      // Spaces at the end of the line hang after the edges of the boxes that
      // start or end there, which are moved before them.
      const lastWord = line.words[line.words.length - 1]
      let lastText = Infinity
      if (line.trailing) {
        lastText = lastWord.segments.length - 1
        while (lastText >= 0) {
          const segment = lastWord.segments[lastText]
          if (segment.item.kind === 'text' && segment.text) break
          lastText--
        }
      }
      const edge = (word: Word, index: number) =>
        word.segments[index].x -
        (word === lastWord && index > lastText ? line.trailing : 0)

      for (const word of line.words) {
        for (const [index, segment] of word.segments.entries()) {
          const { item } = segment
          if (item.kind === 'open') {
            open.push(item.box)
            const { style } = item.box
            fragmentStart.set(item.box, {
              x:
                edge(word, index) +
                (item.continuation
                  ? 0
                  : toNumber(style.marginLeft, style, containerWidth)),
              first: !item.continuation,
            })
          } else if (item.kind === 'close') {
            const { style } = item.box
            addFragment(
              item.box,
              line,
              edge(word, index) +
                segment.width -
                (item.continued
                  ? 0
                  : toNumber(style.marginRight, style, containerWidth)),
              !item.continued
            )
            open.splice(open.lastIndexOf(item.box), 1)
          } else if (
            item.kind === 'text' &&
            segment.text &&
            segment.text[0] !== '\t'
          ) {
            const { shift } = this.runState(item.run)
            const pieces = this.pieces.get(item.run) || []
            pieces.push({
              text: segment.text,
              x: segment.x,
              width: segment.width,
              line: this.lines.indexOf(line),
              baseline: line.top + line.baseline - shift,
            })
            this.pieces.set(item.run, pieces)
          } else if (item.kind === 'atomic') {
            const atomic = this.layoutAtomic(item.atomic, width)
            const strut = this.engine(this.style)
            const align = this.atomicAlignment(item.atomic, atomic, strut)
            const marginTop = align.lineRelative
              ? align.lineRelative === 'top'
                ? line.top
                : line.top + line.height - atomic.marginBoxHeight
              : line.top + line.baseline - align.ascent
            const { layout } = item.atomic.node
            const [dx, dy] = relativeOffset(open, width)
            layout.left =
              this.node.layout.left + segment.x + layout.margin.left + dx
            layout.top =
              this.node.layout.top + marginTop + layout.margin.top + dy
          }
          x = segment.x + segment.width
        }
      }

      // Boxes that continue on the next line.
      for (const box of open) addFragment(box, line, x - line.trailing, false)
    }
  }

  /** The distance the baseline of an inline box is raised. */
  private boxShift(box: InlineBox) {
    let shift = 0
    for (const item of this.items) {
      if (item.kind === 'text' && item.run.boxes.includes(box)) {
        // The shift of the box itself, without the boxes inside it.
        const index = item.run.boxes.indexOf(box)
        let parentStyle = this.style
        for (let i = 0; i <= index; i++) {
          shift += verticalShift(item.run.boxes[i].style, parentStyle)
          parentStyle = item.run.boxes[i].style
        }
        return shift
      }
    }
    return 0
  }

  /** Draws the text of a run, with the offset of the container. */
  renderRun(run: TextRun, x: number, y: number) {
    this.finalize()
    const pieces = this.pieces.get(run)
    // Hidden text takes up space, but isn't drawn.
    if (!pieces?.length || run.style.visibility === 'hidden') return ''

    const { style, inheritedStyle, id } = run
    const { isImage } = this.runState(run)
    const { embedFont, debug, graphemeImages } = this.env
    const hasImages = !!graphemeImages && Object.keys(graphemeImages).length > 0
    const [dx, dy] = relativeOffset(run.boxes, this.node.layout.width)
    const left = x + this.node.layout.left + dx
    const top = y + this.node.layout.top + dy
    const fontSize = style.fontSize as number
    const letterSpacing = style.letterSpacing as number
    const wordSpacing = style.wordSpacing as number
    const fontFeatureSettings = getFontFeatureSettings(style)
    const clipPathId = inheritedStyle._inheritedClipPathId as string | undefined
    const maskId = inheritedStyle._inheritedMaskId as string | undefined
    const fillColor = getTextFillColor(style)
    const { matrix } = getContainer(
      {
        left: this.node.layout.left,
        top: this.node.layout.top,
        width: this.node.layout.width,
        height: this.node.layout.height,
        isInheritingTransform: true,
      },
      style
    )

    let filter = ''
    if (style.textShadowOffset) {
      filter = buildXMLString(
        'defs',
        {},
        buildDropShadow(
          {
            width: this.node.layout.width,
            height: this.node.layout.height,
            id,
          },
          {
            shadowColor: style.textShadowColor,
            shadowOffset: style.textShadowOffset,
            shadowRadius: style.textShadowRadius,
          },
          isFullyTransparent(fillColor)
        )
      )
    }

    const decorationLines = getDecorationLines(style)
    const skipInk =
      decorationLines.includes('underline') &&
      (style.textDecorationSkipInk || 'auto') !== 'none'
    const thickness = getDecorationThickness(style)

    let path = ''
    // The paths of synthetic bold glyphs, which are emboldened.
    let boldPath = ''
    let elements = ''
    const decorations: {
      left: number
      right: number
      top: number
      ascender: number
      glyphBoxes: GlyphBox[]
    }[] = []

    // Pieces on the same line are drawn together, for kerning.
    const merged: typeof pieces = []
    for (const piece of pieces) {
      const last = merged[merged.length - 1]
      if (
        last &&
        last.line === piece.line &&
        Math.abs(last.x + last.width - piece.x) < 1e-3
      ) {
        merged.push({
          ...last,
          text: last.text + piece.text,
          width: last.width + piece.width,
        })
        merged.splice(merged.length - 2, 1)
      } else {
        merged.push({ ...piece })
      }
    }

    for (const piece of merged) {
      // Lines fitted with `text-fit` are drawn at their scaled font size.
      const scale = this.lines[piece.line]?.scale ?? 1
      const engine = this.runEngine(run, scale)
      const pieceFontSize = fontSize * scale
      const pieceStyle =
        scale === 1 ? style : { ...style, fontSize: pieceFontSize }
      const baseline = top + piece.baseline
      const ascender = engine.baseline(piece.text)
      const glyphTop = baseline - ascender
      const band = skipInk
        ? {
            underlineY: glyphTop + getUnderlineY(style, ascender, thickness),
            strokeWidth: thickness,
          }
        : undefined

      let glyphBoxes: GlyphBox[] = []
      let pieceX = left + piece.x
      // Images of graphemes, e.g. emoji, are drawn as images.
      const parts: string[] = []
      let words = segmentText(piece.text, 'word')
      // Images in words, e.g. consecutive keycaps, are drawn apart.
      if (hasImages) words = words.flatMap((s) => splitImages(s, isImage))
      for (const word of words) {
        if (isImage(word) || !embedFont) {
          parts.push(word)
        } else if (parts.length && !isImage(parts[parts.length - 1])) {
          parts[parts.length - 1] += word
        } else {
          parts.push(word)
        }
      }

      for (const part of parts) {
        const partWidth = isImage(part)
          ? pieceFontSize
          : engine.measure(part, {
              fontSize: pieceFontSize,
              letterSpacing,
              wordSpacing,
              fontFeatureSettings,
            })
        if (isImage(part) || !embedFont) {
          if (part.trim() || isImage(part)) {
            const [element] = buildText(
              {
                content: part,
                filter,
                id,
                left: pieceX,
                top: isImage(part) ? glyphTop : glyphTop + ascender,
                width: partWidth,
                height: engine.height(part),
                matrix,
                image: isImage(part) ? graphemeImages[part] : null,
                clipPathId,
                debug,
                shape: false,
              },
              pieceStyle as any
            )
            elements += element
          }
        } else {
          const svg = engine.getSVG(
            part,
            {
              fontSize: pieceFontSize,
              left: pieceX,
              top: snapToDevicePixels(baseline, this.env.pointScaleFactor),
              letterSpacing,
              wordSpacing,
              fontFeatureSettings,
            },
            band
          )
          path += svg.path + ' '
          boldPath += svg.boldPath
          if (band && svg.boxes) glyphBoxes = glyphBoxes.concat(svg.boxes)
        }
        if (
          this.env.displayList &&
          (isImage(part) || part.replace(/(\t)+/g, ''))
        ) {
          const oy = snapToDevicePixels(baseline, this.env.pointScaleFactor)
          this.env.displayList.push({
            t: 'text',
            x: pieceX,
            y: oy,
            size: pieceFontSize,
            width: partWidth,
            str: isImage(part) ? part : part.replace(/(\t)+/g, ''),
            select: style._userSelectUsed !== 'none',
            matrix: overlayAffine(style.transform, pieceX, oy),
          })
        }
        // Widths include the letter spacing after each character.
        pieceX += partWidth
      }

      if (decorationLines.length) {
        const last = decorations[decorations.length - 1]
        if (
          last &&
          Math.abs(last.right - (left + piece.x)) < 1e-3 &&
          last.top === glyphTop
        ) {
          last.right = left + piece.x + piece.width
          last.glyphBoxes.push(...glyphBoxes)
        } else {
          decorations.push({
            left: left + piece.x,
            right: left + piece.x + piece.width,
            top: glyphTop,
            ascender,
            glyphBoxes,
          })
        }
      }
    }

    const decorationShape = decorations
      .map((decoration) =>
        buildDecoration(
          {
            left: decoration.left,
            top: decoration.top,
            width: decoration.right - decoration.left,
            ascender: decoration.ascender,
            clipPathId,
            matrix,
            glyphBoxes: decoration.glyphBoxes,
          },
          style
        )
      )
      .join('')

    const strokeAttributes = getTextStrokeAttributes(style)
    const shape =
      path || boldPath
        ? !isFullyTransparent(fillColor) || strokeAttributes.stroke || filter
          ? buildGlyphPaths(
              { path, boldPath },
              {
                fill:
                  filter && isFullyTransparent(fillColor) ? 'black' : fillColor,
                transform: matrix || undefined,
                ...strokeAttributes,
              },
              getSyntheticBoldWidth(fontSize),
              id
            )
          : ''
        : ''
    // `--satori-long-shadow`, a Satori extension, is cast by the glyph
    // outlines, behind them.
    const longShadowValue = style[LONG_SHADOW]
    const longShadow =
      longShadowValue && (path || boldPath)
        ? buildLongShadows(
            path + boldPath,
            parseLongShadow(
              String(longShadowValue),
              fontSize,
              style as Record<string, string | number>,
              style.color as string
            ),
            id
          )
        : ''
    let result =
      buildXMLString(
        'g',
        {
          mask: maskId ? `url(#${maskId})` : undefined,
          'clip-path': clipPathId ? `url(#${clipPathId})` : undefined,
        },
        (longShadow
          ? buildXMLString('g', { transform: matrix || undefined }, longShadow)
          : '') + shape
      ) +
      elements +
      decorationShape
    if (filter) {
      result =
        filter + buildXMLString('g', { filter: `url(#satori_s-${id})` }, result)
    }

    const textOpacity = (style._textOpacity as number | undefined) ?? 1
    if (textOpacity < 1) {
      result = buildXMLString('g', { opacity: textOpacity }, result)
    }

    // The text clips the background of an element with `background-clip:
    // text`.
    const clipText = style._inheritedBackgroundClipTextPath as unknown as
      | { value: string }
      | undefined
    if (clipText && (path || boldPath)) {
      clipText.value += buildXMLString('path', {
        d: path + boldPath,
        transform: matrix || undefined,
      })
    }
    return result
  }
}

/**
 * The distance `vertical-align` raises the baseline of an inline box, for
 * values relative to the parent's baseline.
 */
function verticalShift(style: SerializedStyle, parentStyle: SerializedStyle) {
  const align = style.verticalAlign
  const parentFontSize = parentStyle.fontSize as number
  if (align === 'sub') return -parentFontSize * 0.2
  if (align === 'super') return parentFontSize * 0.34
  if (typeof align === 'number') return align
  if (typeof align === 'string' && /^-?[\d.]/.test(align)) {
    const lineHeight =
      typeof style.lineHeight === 'number'
        ? (style.lineHeight as number) * (style.fontSize as number)
        : (style.fontSize as number) * 1.2
    return toNumber(align, style, lineHeight)
  }
  return 0
}

/** Splits a word into its graphemes, keeping the inline box boundaries. */
function splitWord(word: Word): Word[] {
  const words: Word[] = []
  let current: Segment[] = []
  const flush = () => {
    if (current.length) {
      words.push({
        segments: current,
        forceBreak: false,
        canBreakAfter: true,
        width: 0,
        trailing: 0,
      })
      current = []
    }
  }
  for (const segment of word.segments) {
    if (segment.item.kind === 'text') {
      for (const grapheme of segmentGraphemes(segment.text)) {
        current.push({ item: segment.item, text: grapheme, width: 0, x: 0 })
        flush()
      }
    } else if (segment.item.kind === 'open') {
      current.push({ ...segment })
    } else {
      // Close markers and atomic inlines stay with the previous grapheme.
      const last = words[words.length - 1]
      if (segment.item.kind === 'close' && last && !current.length) {
        last.segments.push({ ...segment })
      } else {
        current.push({ ...segment })
        if (segment.item.kind === 'atomic') flush()
      }
    }
  }
  flush()
  if (words.length) {
    words[0].forceBreak = word.forceBreak
    words[words.length - 1].canBreakAfter = word.canBreakAfter
  }
  return words
}

function segmentGraphemes(text: string) {
  return segmentText(text, 'grapheme')
}

/**
 * The baseline of the last line box in the normal flow of a node, relative
 * to its top, if it has one.
 */
function findBaseline(node: LayoutNode): number | undefined {
  if (node.lastBaseline) {
    return node.lastBaseline(node.layout.width)
  }
  for (let i = node.children.length - 1; i >= 0; i--) {
    const child = node.children[i]
    if (
      isAbsolutelyPositioned(child.style.position) ||
      child.style.display === 'none' ||
      child.style.display === 'contents'
    ) {
      continue
    }
    const baseline = findBaseline(child)
    if (baseline !== undefined) return child.layout.top + baseline
  }
  return undefined
}

/**
 * Text in a block container. It's drawn by its paragraph, or by the text
 * engine for paragraphs of the container's text only.
 */
export async function* buildInlineText(
  content: string,
  context: LayoutContext
): AsyncGenerator<{ word: string; locale?: Locale }[], string, [any, any]> {
  const {
    parentStyle,
    inheritedStyle,
    font,
    locale,
    canLoadAdditionalAssets,
    id,
  } = context
  const run: TextRun = {
    content,
    style: parentStyle,
    inheritedStyle,
    locale,
    id,
    boxes: [],
  }
  const paragraph = context.inline.addText(run)
  if (context.floats?.found) paragraph.nearFloats = true

  // Yield segments that are missing a font.
  const engine = font.getEngine(
    parentStyle.fontSize as number,
    parentStyle.lineHeight as any,
    parentStyle as any,
    locale
  )
  const { processedContent } = preprocess(content, parentStyle, locale)
  yield canLoadAdditionalAssets
    ? segmentText(processedContent, 'grapheme')
        .filter((word) => word !== '\t' && !engine.has(word))
        .map((word) => ({ word, locale }))
    : []

  // After `end()`, nested inlines are in the paragraph. Start the simple
  // text engine only then, so `<em>` is not dropped.
  let delegate: ReturnType<typeof buildTextNodes> | undefined
  if (
    paragraph.isSimple() &&
    paragraph.simple!.first === run &&
    !paragraph.nearFloats
  ) {
    delegate = buildTextNodes(paragraph.text, {
      ...context,
      parent: context.inline.container,
      textNode: paragraph.node,
      blockParagraph: true,
    })
    await delegate.next()
    await delegate.next()
    paragraph.simple!.delegate = delegate
  }

  const [x, y] = yield
  if (paragraph.simple?.delegate) {
    return delegate ? ((await delegate.next([x, y])).value as string) : ''
  }
  return paragraph.renderRun(run, x, y)
}
