/**
 * `text-fit` from CSS Text Level 5: scales the used font size of each line of
 * a block container so its contents fill the line box.
 * https://drafts.csswg.org/css-text-5/#text-fit-property
 *
 * Fitting happens after wrapping: lines are broken at the computed font size,
 * then each line's scalable contents (glyphs, but not fixed letter or word
 * spacing, indents or atomic inlines) are scaled by `(A + B) / A`, where A is
 * their size and B the space left in the line box.
 */

export interface TextFitValue {
  mode: 'grow' | 'shrink'
  /** `consistent` scales every line by the smallest factor, `per-line`
   * scales each line by its own except the last line and lines that end in a
   * forced break, and `per-line-all` scales every line by its own. */
  method: 'consistent' | 'per-line' | 'per-line-all'
  /** With `grow`, the largest factor; with `shrink`, the smallest. */
  limit?: number
}

const METHODS = new Set(['consistent', 'per-line', 'per-line-all'])

/** The value of `text-fit`, or nothing for `none`. Throws if it's invalid. */
export function parseTextFit(value: unknown): TextFitValue | undefined {
  if (value === undefined || value === null || value === '') return
  const text = String(value).trim()
  const words = text.split(/\s+/).filter(Boolean)
  const invalid = () =>
    new Error(`Invalid value for CSS property "textFit": "${text}".`)
  if (!words.length) return
  const [mode, ...rest] = words
  if (mode === 'none') {
    if (rest.length) throw invalid()
    return
  }
  if (mode !== 'grow' && mode !== 'shrink') throw invalid()
  let method: TextFitValue['method'] = 'consistent'
  let limit: number | undefined
  let sawMethod = false
  let sawPercentage = false
  // The grammar is ordered: the method comes before the percentage.
  for (const word of rest) {
    if (METHODS.has(word) && !sawMethod && !sawPercentage) {
      method = word as TextFitValue['method']
      sawMethod = true
    } else if (!sawPercentage && /^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(word)) {
      // Each digit can match only one way, so the test takes linear time.
      sawPercentage = true
      // Only a limit in the direction of the mode applies.
      const percentage = parseFloat(word) / 100
      if (mode === 'grow' ? percentage >= 1 : percentage <= 1) {
        limit = percentage
      }
    } else {
      throw invalid()
    }
  }
  return { mode, method, limit }
}

export interface FitLine {
  /** The size of the line's scalable contents. */
  scalable: number
  /** The space left in the line box, negative if the contents overflow. */
  remaining: number
  /** Whether the line ends in a forced break. */
  forcedBreak: boolean
}

/** The scale of each line, 1 for lines that aren't scaled. */
export function getLineScales(fit: TextFitValue, lines: FitLine[]): number[] {
  const factors = lines.map(({ scalable, remaining }) =>
    scalable > 0 ? (scalable + remaining) / scalable : 1
  )
  const clamp = (factor: number) => {
    if (!Number.isFinite(factor) || factor <= 0) return 1
    let scale = fit.mode === 'grow' ? Math.max(factor, 1) : Math.min(factor, 1)
    if (fit.limit !== undefined) {
      scale =
        fit.mode === 'grow'
          ? Math.min(scale, fit.limit)
          : Math.max(scale, fit.limit)
    }
    return scale
  }
  if (fit.method === 'consistent') {
    const scalable = factors.filter((_, i) => lines[i].scalable > 0)
    const scale = scalable.length ? clamp(Math.min(...scalable)) : 1
    return lines.map((line) => (line.scalable > 0 ? scale : 1))
  }
  return factors.map((factor, i) => {
    const line = lines[i]
    if (line.scalable <= 0) return 1
    if (
      fit.method === 'per-line' &&
      (i === lines.length - 1 || line.forcedBreak)
    ) {
      return 1
    }
    return clamp(factor)
  })
}
