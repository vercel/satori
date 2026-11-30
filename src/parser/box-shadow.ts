/**
 * Parses `box-shadow`. Like in browsers, the color and `inset` can be before
 * or after the lengths, e.g. `rgba(0, 0, 0, 0.1) 0 1px 2px` as browsers
 * serialize it.
 */

import { splitEffects } from '../utils.js'

export interface BoxShadow {
  inset: boolean
  offsetX?: number | string
  offsetY?: number | string
  blurRadius?: number | string
  spreadRadius?: number | string
  color?: string
}

const LENGTH = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?([a-z]+|%)?$/i
const MATH_FUNCTION = /^(calc|min|max|clamp)\(/i

const isLength = (token: string) =>
  (LENGTH.test(token) && (/[a-z%]$/i.test(token) || parseFloat(token) === 0)) ||
  MATH_FUNCTION.test(token)

/** A length in px is a number, others are resolved later. */
const toLength = (token: string) =>
  /px$/i.test(token) || /^[+-]?[\d.]+$/.test(token) ? parseFloat(token) : token

export function parseBoxShadow(value: string): BoxShadow[] {
  if (value.trim().toLowerCase() === 'none') return []
  return splitEffects(value).map((shadow) => {
    const tokens = splitEffects(shadow, /\s/).filter(Boolean)
    const lengths: (number | string)[] = []
    let inset = false
    let color: string | undefined
    for (const token of tokens) {
      if (token.toLowerCase() === 'inset') inset = true
      else if (isLength(token)) lengths.push(toLength(token))
      else color = token
    }
    // The blur radius is 0 by default.
    const [offsetX, offsetY, blurRadius = 0, spreadRadius] = lengths
    return { inset, offsetX, offsetY, blurRadius, spreadRadius, color }
  })
}
