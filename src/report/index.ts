/**
 * `inspect()` renders an element like `satori()` and checks the result for
 * problems that are easy to miss in the image, like text that's cut off, or
 * drawn without its font. `check()` throws an error that lists all of them.
 * Both describe the layout as text, so that agents can find and fix problems
 * without looking at the image.
 */

import type { ReactNode } from 'react'
import { render, type RenderExtensions, type SatoriOptions } from '../satori.js'
import { Collector, type Box, type ElementRecord } from './collector.js'
import {
  describe,
  formatElement,
  runChecks,
  type CheckOptions,
  type ElementInfo,
  type Problem,
} from './checks.js'

export type {
  CheckOptions,
  ElementInfo,
  Problem,
  Rule,
  Severity,
} from './checks.js'

export type InspectOptions = SatoriOptions & {
  checks?: CheckOptions
}

export interface ReportElement extends ElementInfo {
  depth: number
}

export interface Report {
  svg: string
  width: number
  height: number
  problems: Problem[]
  errors: Problem[]
  warnings: Problem[]
  /** The elements in the order of the document, with their boxes. */
  elements: ReportElement[]
  /** The problems as text, see `formatProblems()`. */
  toString(): string
  /** The layout as indented text, one element per line. */
  outline(options?: { maxElements?: number }): string
}

export async function inspect(
  element: ReactNode,
  options: InspectOptions,
  extensions: RenderExtensions = {}
): Promise<Report> {
  const { checks, ...satoriOptions } = options
  const collector = new Collector()
  // Invalid declarations are reported instead of failing the render.
  const onStyleError = satoriOptions.onStyleError
  const svg = await render(
    element,
    {
      ...satoriOptions,
      onStyleError: (error) => {
        collector.onStyleError(error)
        onStyleError?.(error)
      },
    } as SatoriOptions,
    { ...extensions, collector }
  )
  const problems = runChecks(collector, checks)
  const elements = [...collector.elements.values()].map((record) => ({
    ...describe(record),
    depth: depthOf(record),
  }))
  const report: Report = {
    svg,
    width: collector.width,
    height: collector.height,
    problems,
    errors: problems.filter((p) => p.severity === 'error'),
    warnings: problems.filter((p) => p.severity === 'warning'),
    elements,
    toString: () => formatProblems(report),
    outline: (outlineOptions) => formatOutline(report, outlineOptions),
  }
  return report
}

/** The error of `check()`, with the report of the render. */
export class CheckError extends Error {
  report: Report
  constructor(report: Report) {
    super(formatProblems(report))
    this.name = 'CheckError'
    this.report = report
  }
}

/**
 * Renders an element like `inspect()`, and throws a `CheckError` that lists
 * every problem if there are errors. Warnings only fail with `strict`.
 */
export async function check(
  element: ReactNode,
  options: InspectOptions & { strict?: boolean },
  extensions?: RenderExtensions
): Promise<Report> {
  const { strict, ...rest } = options
  const report = await inspect(element, rest, extensions)
  if (report.errors.length || (strict && report.warnings.length)) {
    throw new CheckError(report)
  }
  return report
}

function depthOf(record: ElementRecord) {
  let depth = 0
  for (let r = record.parent; r; r = r.parent) depth++
  return depth
}

const formatBox = (box?: Box) =>
  box ? `${box.left},${box.top} ${box.width}×${box.height}` : 'not laid out'

/**
 * The problems as text, e.g.
 *
 *   ✗ text-clipped: div.card > h1 "Introducing Satori" at og.tsx:12:7
 *     Up to 38px of the text is cut off by div.card, which has overflow: hidden.
 *     Shorten the text, make it smaller, let it wrap, or give its container
 *     more room.
 */
export function formatProblems(report: Report): string {
  const { errors, warnings, width, height } = report
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
  const summary = report.problems.length
    ? `Satori found ${count(errors.length, 'error')} and ${count(
        warnings.length,
        'warning'
      )} in the ${Math.round(width)}×${Math.round(height)} image:`
    : `Satori found no problems in the ${Math.round(width)}×${Math.round(
        height
      )} image.`
  const lines = report.problems.map((problem) => {
    const mark = problem.severity === 'error' ? '✗' : '!'
    const where = problem.element ? ` ${formatElement(problem.element)}` : ''
    const box = problem.element?.box
      ? `\n  Box: ${formatBox(problem.element.box)}.`
      : ''
    const hint = problem.hint ? `\n  ${problem.hint}` : ''
    return `${mark} ${problem.rule}:${where}\n  ${problem.message}${box}${hint}`
  })
  return [summary, ...lines].join('\n\n')
}

/**
 * The layout as text, e.g.
 *
 *   div 0,0 1200×630
 *     h1 "Introducing Satori" 80,120 1040×152
 */
export function formatOutline(
  report: Report,
  { maxElements = 200 }: { maxElements?: number } = {}
): string {
  const shown = report.elements.slice(0, maxElements)
  const lines = shown.map((element) => {
    const name = element.path.split(' > ').at(-1)
    const text = element.text ? ` "${element.text}"` : ''
    return `${'  '.repeat(element.depth)}${name}${text} ${formatBox(
      element.box
    )}`
  })
  if (report.elements.length > shown.length) {
    lines.push(`… ${report.elements.length - shown.length} more elements`)
  }
  return lines.join('\n')
}
