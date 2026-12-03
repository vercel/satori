/**
 * Checks of a render for problems that are easy to miss in the image, like
 * text that's cut off or drawn without its font. They read what `Collector`
 * found, see `inspect()`.
 */

import { parseColor, type RGBA } from '../parser/color.js'
import type { Box, Collector, ElementRecord, TextDraw } from './collector.js'

export type Rule =
  | 'invalid-style'
  | 'missing-glyph'
  | 'font-fallback'
  | 'text-clipped'
  | 'text-overflow'
  | 'text-truncated'
  | 'text-overlap'
  | 'offscreen'
  | 'collapsed'
  | 'low-contrast'
  | 'small-text'
  | 'outside-safe-area'
  | 'image-size'

export type Severity = 'error' | 'warning'

export interface ElementInfo {
  /** The element and its ancestors, like `div.card > h1`. */
  path: string
  type: string
  key?: string
  /** The start of its text. */
  text?: string
  /** Where it's created, with the JSX dev runtime. */
  source?: string
  box?: Box
}

export interface Problem {
  rule: Rule
  severity: Severity
  message: string
  /** How it's usually fixed. */
  hint?: string
  element?: ElementInfo
}

export interface CheckOptions {
  /**
   * Checks for an image's use. `og` is for Open Graph images of 1200×630,
   * which are shown as small cards: text must be at least 24px, and inside
   * a margin of 48px that some sites crop.
   */
  preset?: 'og'
  /** The size the image is expected to have. */
  size?: { width: number; height: number }
  /** The smallest font size in px that's readable where the image is shown. */
  minFontSize?: number
  /** The margin in px that text should stay inside of. */
  safeArea?: number
  /** Changes the severity of rules, or turns them off. */
  rules?: Partial<Record<Rule, Severity | 'off'>>
}

const DEFAULT_SEVERITY: Record<Rule, Severity> = {
  'invalid-style': 'error',
  'missing-glyph': 'error',
  'font-fallback': 'warning',
  'text-clipped': 'error',
  'text-overflow': 'warning',
  'text-truncated': 'warning',
  'text-overlap': 'warning',
  offscreen: 'error',
  collapsed: 'warning',
  'low-contrast': 'warning',
  'small-text': 'warning',
  'outside-safe-area': 'warning',
  'image-size': 'warning',
}

const HINTS: Partial<Record<Rule, string>> = {
  'invalid-style':
    'Satori ignores the declaration. Use a supported value, see the CSS section of the README.',
  'missing-glyph':
    'Pass a font with these characters in `fonts`, or load it on demand with `loadAdditionalAsset`. Emojis need `graphemeImages` or `loadAdditionalAsset`.',
  'font-fallback':
    'Pass the font in `fonts`, with the same name as in `font-family`.',
  'text-clipped':
    'Shorten the text, make it smaller, let it wrap, or give its container more room.',
  'text-overflow':
    'Let the text wrap, make it smaller, or give its element more room.',
  'text-truncated':
    'Shorten the text if all of it should be visible, or allow more lines.',
  'text-overlap':
    'Check the positions and sizes of the elements, e.g. absolute positioning or negative margins.',
  offscreen: 'Move the element inside the image, or make the image larger.',
  collapsed:
    'Give it a size, e.g. a width for an image or SVG in a flex or grid container that shrinks it.',
  'low-contrast':
    'Make the text darker or lighter, or change its background. WCAG AA needs 4.5:1, or 3:1 for large text.',
  'small-text':
    'Make the text larger, as the image is shown smaller than its size.',
  'outside-safe-area': 'Add padding, as sites may crop the edges of the image.',
  'image-size': 'Render the image at the expected size.',
}

const EPSILON = 1

const PRESETS: Record<'og', CheckOptions> = {
  og: {
    size: { width: 1200, height: 630 },
    minFontSize: 24,
    safeArea: 48,
  },
}

export function runChecks(
  collector: Collector,
  options: CheckOptions = {}
): Problem[] {
  const settings = {
    ...(options.preset ? PRESETS[options.preset] : {}),
    ...options,
  }
  const problems: Problem[] = []
  const report = (
    rule: Rule,
    message: string,
    record?: ElementRecord,
    escalate?: Severity
  ) => {
    const configured = settings.rules?.[rule]
    if (configured === 'off') return
    problems.push({
      rule,
      severity: configured ?? escalate ?? DEFAULT_SEVERITY[rule],
      message,
      hint: HINTS[rule],
      element: record && describe(record),
    })
  }

  const canvas: Box = {
    left: 0,
    top: 0,
    width: collector.width,
    height: collector.height,
  }
  const records = [...collector.elements.values()]
  const textsByOwner = new Map<ElementRecord | undefined, TextDraw[]>()
  for (const draw of collector.texts) {
    const draws = textsByOwner.get(draw.owner) ?? []
    draws.push(draw)
    textsByOwner.set(draw.owner, draws)
  }

  // Declarations that Satori doesn't support.
  for (const record of records) {
    for (const message of new Set(record.styleErrors)) {
      report('invalid-style', message, record)
    }
  }
  for (const message of new Set(collector.styleErrors)) {
    report('invalid-style', message)
  }

  for (const [owner, draws] of textsByOwner) {
    if (owner) {
      owner.drawnText = draws
        .map((draw) => draw.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    }
  }

  for (const [owner, draws] of textsByOwner) {
    // Text that isn't visible, like the text of screen readers, isn't checked.
    if (owner && isInvisible(owner, draws)) continue

    // Fonts.
    const missing = new Set(draws.flatMap((draw) => draw.missing))
    if (missing.size) {
      report(
        'missing-glyph',
        `No font has ${list([...missing].map((char) => `"${char}"`))}, ${
          missing.size > 1
            ? 'which are drawn as boxes'
            : 'which is drawn as a box'
        }.`,
        owner
      )
    }
    const fallback = draws.find((draw) => draw.fallbackFrom)?.fallbackFrom
    if (fallback) {
      report(
        'font-fallback',
        `${list(
          fallback.map((f) => `"${f}"`),
          'or'
        )} ${
          fallback.length > 1 ? "aren't" : "isn't"
        } loaded, so the text is drawn with another font${
          collector.families.length
            ? ` (loaded: ${list(collector.families.map((f) => `"${f}"`))})`
            : ''
        }.`,
        owner
      )
    }

    // Elements outside of the image are reported as `offscreen`.
    if (!owner?.box || isTransformed(owner) || !intersects(owner.box, canvas)) {
      continue
    }

    // Text that's cut off by an ancestor, or by the edges of the image.
    // Measurements of text can differ a little from its layout, e.g. with
    // kerning between words, so the tolerance grows with the font size.
    const inks = draws.map(inkBox)
    const tolerance = (i: number, em: number) =>
      Math.max(EPSILON, em * draws[i].fontSize)
    const ownerClips = clipsOf(owner, canvas)
    const cuts = (box: Box) =>
      inks.some((ink, i) => hiddenSize(ink, box) > tolerance(i, 0.1))
    const clipped = cuts(
      ownerClips.reduce((a, c) => intersection(a, c.box), canvas)
    )
      ? Math.max(
          ...inks.map((ink) =>
            Math.max(...ownerClips.map((c) => hiddenSize(ink, c.box)))
          )
        )
      : 0
    if (clipped > 0) {
      // The nearest ancestor that cuts it off, or else the image.
      const clip = ownerClips.find(({ box }) => cuts(box))
      const by = clip?.by
        ? `${describe(clip.by).path}, which has overflow: ${
            clips(clip.by.style?.overflowX)
              ? clip.by.style?.overflowX
              : clip.by.style?.overflowY
          }`
        : 'the edges of the image'
      if (hasEllipsis(owner)) {
        report(
          'text-truncated',
          `The text is cut off with an ellipsis by ${by}.`,
          owner
        )
      } else {
        report(
          'text-clipped',
          `Up to ${px(clipped)} of the text is cut off by ${by}.`,
          owner
        )
      }
    } else {
      // Text that's outside of its element, without being cut off.
      const content = contentBox(owner)
      let overflow = 0
      inks.forEach((ink, i) => {
        const size = hiddenSize(ink, content)
        if (size > tolerance(i, 0.25)) overflow = Math.max(overflow, size)
      })
      if (overflow > 0 && owner.style?.display !== 'inline') {
        report(
          'text-overflow',
          `The text goes ${px(overflow)} outside of its element.`,
          owner
        )
      }
    }

    // Lines that `line-clamp` or `text-overflow` drop. Emojis drawn as
    // images aren't drawn as text, so it's only checked for these.
    if (owner.textContent !== undefined && hasEllipsis(owner)) {
      const drawn = draws.map((draw) => draw.text).join('')
      const visible = drawn.replace(/\s+|…$|\.\.\.$/g, '').length
      const total = owner.textContent.replace(/\s+/g, '').length
      const reported = problems.some(
        (p) => isAbout(p, owner) && p.rule.startsWith('text-')
      )
      if (visible < total && !reported) {
        report(
          'text-truncated',
          `Only ${visible} of the ${total} characters of the text are drawn.`,
          owner
        )
      }
    }

    // Font sizes and margins for where the image is used.
    const size = Math.min(...draws.map((draw) => draw.fontSize))
    if (settings.minFontSize && size < settings.minFontSize) {
      report(
        'small-text',
        `The font size is ${px(size)}, smaller than ${px(
          settings.minFontSize
        )}.`,
        owner
      )
    }
    if (settings.safeArea) {
      const safe = inset(canvas, settings.safeArea)
      const outside = Math.max(...inks.map((ink) => hiddenSize(ink, safe)))
      if (outside > EPSILON && !clipped) {
        report(
          'outside-safe-area',
          `The text is ${px(outside)} inside the margin of ${px(
            settings.safeArea
          )}.`,
          owner
        )
      }
    }

    // Contrast with what's drawn behind the text, if it's known.
    const contrast = contrastOf(owner, draws, records, collector)
    if (contrast) {
      const large =
        contrast.fontSize >= 24 ||
        (contrast.fontSize >= 18.66 && contrast.fontWeight >= 700)
      const required = large ? 3 : 4.5
      if (contrast.ratio < required) {
        report(
          'low-contrast',
          `The contrast of the text with its background is ${
            Math.floor(contrast.ratio * 100) / 100
          }:1, less than ${required}:1.`,
          owner,
          contrast.ratio < 1.5 ? 'error' : undefined
        )
      }
    }
  }

  // Text of different elements on top of each other, where it's visible.
  const lines = [...textsByOwner]
    .filter(
      ([owner, draws]) =>
        owner?.box && !isTransformed(owner) && !isInvisible(owner, draws)
    )
    .flatMap(([owner, draws]) => {
      const visible = clipsOf(owner!, canvas).reduce(
        (area, clip) => intersection(area, clip.box),
        canvas
      )
      return mergeLines(draws.map(inkBox))
        .map((box) => intersection(box, visible))
        .filter((box) => areaOf(box) > 0)
        .map((box) => ({ owner: owner!, box }))
    })
  const overlapping = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i]
      const b = lines[j]
      if (a.owner === b.owner) continue
      const pair = `${a.owner.id} ${b.owner.id}`
      if (overlapping.has(pair) || related(a.owner, b.owner)) continue
      const area = intersectionArea(a.box, b.box)
      if (area > 0.2 * Math.min(areaOf(a.box), areaOf(b.box))) {
        overlapping.add(pair)
        report(
          'text-overlap',
          `The text overlaps ${formatElement(describe(b.owner))}.`,
          a.owner
        )
      }
    }
  }

  // Elements with content that isn't visible because of their box.
  for (const record of records) {
    if (!record.box || isHidden(record) || !hasOwnContent(record)) continue
    if (record.box.width <= 0 || record.box.height <= 0) {
      if (record.style?.display === 'inline' && record.type !== 'img') continue
      report(
        'collapsed',
        `It has content, but it's laid out ${px(
          record.box.width
        )} wide and ${px(record.box.height)} high.`,
        record
      )
    } else if (!isTransformed(record) && !intersects(record.box, canvas)) {
      report('offscreen', `It's entirely outside of the image.`, record)
    }
  }

  if (
    settings.size &&
    (Math.round(collector.width) !== settings.size.width ||
      Math.round(collector.height) !== settings.size.height)
  ) {
    report(
      'image-size',
      `The image is ${Math.round(collector.width)}×${Math.round(
        collector.height
      )}, not ${settings.size.width}×${settings.size.height}.`
    )
  }

  // Errors first, then in the order of the document.
  const order = new Map(records.map((record, i) => [record.id, i]))
  const position = (problem: Problem) =>
    problem.element
      ? order.get(elementIds.get(problem.element) ?? '') ?? -1
      : -1
  return problems
    .map((problem, index) => ({ problem, index }))
    .sort(
      (a, b) =>
        Number(a.problem.severity !== 'error') -
          Number(b.problem.severity !== 'error') ||
        position(a.problem) - position(b.problem) ||
        a.index - b.index
    )
    .map(({ problem }) => problem)
}

const elementIds = new WeakMap<ElementInfo, string>()

export function describe(record: ElementRecord): ElementInfo {
  const names: string[] = []
  for (let r: ElementRecord | undefined = record; r; r = r.parent) {
    names.unshift(label(r))
  }
  // The root elements don't help to find it.
  const path =
    names.length > 4
      ? [names[0], '…', ...names.slice(-3)].join(' > ')
      : names.join(' > ')
  const text = textOf(record)
  const info: ElementInfo = {
    path,
    type: record.type,
    key: record.key,
    text: text ? truncate(text, 40) : undefined,
    source: record.source
      ? `${record.source.fileName}:${record.source.lineNumber}${
          record.source.columnNumber ? `:${record.source.columnNumber}` : ''
        }`
      : undefined,
    box: record.box && roundBox(record.box),
  }
  elementIds.set(info, record.id)
  return info
}

export function formatElement(element: ElementInfo) {
  const text = element.text ? ` "${element.text}"` : ''
  const source = element.source ? ` at ${element.source}` : ''
  return `${element.path}${text}${source}`
}

function label(record: ElementRecord) {
  if (record.key) return `${record.type}[key=${record.key}]`
  const className = record.className?.trim().split(/\s+/)[0]
  return className ? `${record.type}.${className}` : record.type
}

function textOf(record: ElementRecord) {
  return (record.textContent ?? record.drawnText)?.replace(/\s+/g, ' ').trim()
}

const truncate = (text: string, length: number) =>
  text.length > length ? text.slice(0, length - 1) + '…' : text

const px = (n: number) => `${Math.round(n * 10) / 10}px`

function list(items: string[], conjunction = 'and') {
  if (items.length <= 1) return items.join('')
  const shown = items.length > 6 ? [...items.slice(0, 5), 'more'] : items
  return `${shown.slice(0, -1).join(', ')} ${conjunction} ${shown.at(-1)}`
}

const roundBox = ({ left, top, width, height }: Box): Box => ({
  left: Math.round(left * 10) / 10,
  top: Math.round(top * 10) / 10,
  width: Math.round(width * 10) / 10,
  height: Math.round(height * 10) / 10,
})

const isAbout = (problem: Problem, record: ElementRecord) =>
  problem.element && elementIds.get(problem.element) === record.id

function isHidden(record: ElementRecord): boolean {
  for (let r: ElementRecord | undefined = record; r; r = r.parent) {
    if (r.style?.display === 'none' || r.style?.visibility === 'hidden') {
      return true
    }
  }
  return false
}

const isSet = (value: unknown) =>
  (Array.isArray(value) && value.length > 0) ||
  (typeof value === 'string' && value.trim() !== '' && value !== 'none') ||
  (typeof value === 'number' && value !== 0)

/**
 * Boxes in transformed elements are known before their transforms, and only
 * what's in an element's `clip-path` or mask is visible.
 */
function isTransformed(record: ElementRecord): boolean {
  for (let r: ElementRecord | undefined = record; r; r = r.parent) {
    const style = r.style ?? {}
    if (
      isSet(style.transform) ||
      isSet(style.translate) ||
      isSet(style.rotate) ||
      (isSet(style.scale) && style.scale !== 1 && style.scale !== '1') ||
      isSet(style.clipPath) ||
      isSet(style.maskImage) ||
      isSet(style.offsetPath)
    ) {
      return true
    }
  }
  return false
}

/**
 * Text that isn't visible: transparent, in an element that's transparent or
 * hidden, or visually hidden for screen readers in a box of 1px or less that
 * clips it.
 */
function isInvisible(owner: ElementRecord, draws: TextDraw[]) {
  if (draws.every((draw) => parseColor(draw.color ?? '')?.[3] === 0)) {
    return true
  }
  for (let r: ElementRecord | undefined = owner; r; r = r.parent) {
    const style = r.style ?? {}
    if (Number(style.opacity) === 0 || style.visibility === 'hidden') {
      return true
    }
    const clipping = clips(style.overflowX) || clips(style.overflowY)
    if (clipping && r.box && (r.box.width <= 1 || r.box.height <= 1)) {
      return true
    }
  }
  return false
}

/**
 * Where the glyphs of text are, about: the content area of the font has room
 * for accents and descenders above and below most glyphs.
 */
function inkBox({ box, fontSize }: TextDraw): Box {
  const margin = Math.min(0.15 * fontSize, box.height / 4)
  return { ...box, top: box.top + margin, height: box.height - 2 * margin }
}

function hasOwnContent(record: ElementRecord) {
  if (['img', 'svg', 'canvas', 'video'].includes(record.type)) return true
  return !!textOf(record)
}

/** Whether one element is the ancestor of the other. */
function related(a: ElementRecord, b: ElementRecord) {
  for (let r = a.parent; r; r = r.parent) if (r === b) return true
  for (let r = b.parent; r; r = r.parent) if (r === a) return true
  return false
}

function hasEllipsis(record: ElementRecord) {
  for (let r: ElementRecord | undefined = record; r; r = r.parent) {
    const style = r.style ?? {}
    if (style.textOverflow && style.textOverflow !== 'clip') return true
    if (style.lineClamp || style.WebkitLineClamp) return true
  }
  return false
}

const widthOf = (value: unknown) => (typeof value === 'number' ? value : 0)

function paddingBox(record: ElementRecord): Box {
  const { box, style = {} } = record
  const left = widthOf(style.borderLeftWidth)
  const top = widthOf(style.borderTopWidth)
  return {
    left: box!.left + left,
    top: box!.top + top,
    width: box!.width - left - widthOf(style.borderRightWidth),
    height: box!.height - top - widthOf(style.borderBottomWidth),
  }
}

function contentBox(record: ElementRecord): Box {
  const padding = paddingBox(record)
  const { style = {} } = record
  const left = widthOf(style.paddingLeft)
  const top = widthOf(style.paddingTop)
  return {
    left: padding.left + left,
    top: padding.top + top,
    width: padding.width - left - widthOf(style.paddingRight),
    height: padding.height - top - widthOf(style.paddingBottom),
  }
}

const clips = (value: unknown) =>
  value === 'hidden' ||
  value === 'clip' ||
  value === 'scroll' ||
  value === 'auto'

/**
 * The areas that an element's content is visible in, from the nearest: the
 * padding boxes of the ancestors that clip, and the image.
 */
function clipsOf(record: ElementRecord, canvas: Box) {
  const result: { box: Box; by?: ElementRecord }[] = []
  for (let r = record.parent; r; r = r.parent) {
    if (!r.box) continue
    const x = clips(r.style?.overflowX)
    const y = clips(r.style?.overflowY)
    if (!x && !y) continue
    const padding = paddingBox(r)
    result.push({
      by: r,
      box: {
        left: x ? padding.left : -1e9,
        top: y ? padding.top : -1e9,
        width: x ? padding.width : 2e9,
        height: y ? padding.height : 2e9,
      },
    })
  }
  result.push({ box: canvas })
  return result
}

function intersection(a: Box, b: Box): Box {
  const left = Math.max(a.left, b.left)
  const top = Math.max(a.top, b.top)
  const right = Math.min(a.left + a.width, b.left + b.width)
  const bottom = Math.min(a.top + a.height, b.top + b.height)
  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  }
}

const areaOf = (box: Box) => Math.max(0, box.width) * Math.max(0, box.height)
const intersectionArea = (a: Box, b: Box) => areaOf(intersection(a, b))
const intersects = (a: Box, b: Box) => intersectionArea(a, b) > 0

/** How far a box goes outside of another one, in any direction. */
function hiddenSize(box: Box, container: Box) {
  return Math.max(
    0,
    container.left - box.left,
    container.top - box.top,
    box.left + box.width - (container.left + container.width),
    box.top + box.height - (container.top + container.height)
  )
}

const inset = (box: Box, by: number): Box => ({
  left: box.left + by,
  top: box.top + by,
  width: box.width - 2 * by,
  height: box.height - 2 * by,
})

/** The boxes of the lines of text, from the pieces drawn on them. */
function mergeLines(boxes: Box[]): Box[] {
  const lines: Box[] = []
  for (const box of boxes) {
    const line = lines.find(
      (l) =>
        Math.abs(l.top - box.top) < 1 && Math.abs(l.height - box.height) < 1
    )
    if (!line) {
      lines.push({ ...box })
      continue
    }
    const right = Math.max(line.left + line.width, box.left + box.width)
    line.left = Math.min(line.left, box.left)
    line.width = right - line.left
  }
  return lines
}

/** The relative luminance of a color, see WCAG 2. */
function luminance([r, g, b]: RGBA) {
  const [R, G, B] = [r, g, b].map((channel) => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * R + 0.7152 * G + 0.0722 * B
}

/** Draws a color over an opaque one. */
function over([r, g, b, a]: RGBA, [R, G, B]: RGBA): RGBA {
  return [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1]
}

/**
 * The contrast of the text with the backgrounds of its element and its
 * ancestors, which is only known if they're colors, the element and its
 * ancestors are opaque, and no other element is drawn behind it.
 */
function contrastOf(
  owner: ElementRecord,
  draws: TextDraw[],
  records: ElementRecord[],
  collector: Collector
) {
  const color = draws[0].color
  if (!color || draws.some((draw) => draw.color !== color)) return
  const text = parseColor(color)
  if (!text) return

  const layers: RGBA[] = []
  let base: RGBA | undefined
  const chain = new Set<ElementRecord>()
  for (let r: ElementRecord | undefined = owner; r; r = r.parent) {
    chain.add(r)
    const style = r.style ?? {}
    if (style.opacity !== undefined && Number(style.opacity) < 1) return
    if (style.backgroundClip === 'text' || style.WebkitTextFillColor) return
    if (style.backgroundImage && style.backgroundImage !== 'none') return
    if (!base && style.backgroundColor) {
      const background = parseColor(String(style.backgroundColor))
      if (background && background[3] >= 1) base = background
      else if (background && background[3] > 0) layers.push(background)
    }
  }
  if (!base && collector.background) {
    const background = parseColor(collector.background)
    if (background && background[3] >= 1) base = background
  }
  // A transparent image is drawn on top of whatever the site shows.
  if (!base) return

  // Other elements, like an image under the text, are drawn behind it.
  const area = draws.map((draw) => draw.box)
  for (const record of records) {
    if (chain.has(record) || !record.box || related(record, owner)) continue
    const style = record.style ?? {}
    const paints =
      ['img', 'svg', 'canvas', 'video'].includes(record.type) ||
      (style.backgroundImage && style.backgroundImage !== 'none') ||
      (style.backgroundColor && parseColor(String(style.backgroundColor))?.[3])
    if (paints && area.some((box) => intersects(box, record.box!))) return
  }

  let background = base
  for (const layer of layers.reverse()) background = over(layer, background)
  const foreground = over(text, background)
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a
  )
  return {
    ratio: (lighter + 0.05) / (darker + 0.05),
    fontSize: Math.min(...draws.map((draw) => draw.fontSize)),
    fontWeight: Math.min(...draws.map((draw) => draw.fontWeight)),
  }
}
