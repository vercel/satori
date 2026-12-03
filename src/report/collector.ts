/**
 * Collects what a render knows about its elements and the text that it draws,
 * for the checks of `inspect()`. It's only created by `inspect()`, so renders
 * without it don't do any of this work.
 */

import type { ReactElement } from 'react'
import type FontLoader from '../font.js'
import type { FontEngine } from '../font.js'
import type { SerializedStyle } from '../handler/expand.js'
import { segment } from '../utils.js'

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Where an element is in the source, from the JSX dev runtime. */
export interface Source {
  fileName: string
  lineNumber: number
  columnNumber?: number
}

export interface ElementRecord {
  id: string
  parent?: ElementRecord
  type: string
  key?: string
  className?: string
  source?: Source
  /** The text of the element, if its children are only text. */
  textContent?: string
  /** The text drawn in the element, see `runChecks()`. */
  drawnText?: string
  style?: SerializedStyle
  /** The border box, unknown for elements that aren't laid out. */
  box?: Box
  styleErrors: string[]
}

/** A piece of text that's drawn, such as a word or a line. */
export interface TextDraw {
  /** The element that the text is in, unknown for text in SVGs. */
  owner?: ElementRecord
  text: string
  /** From the top of the content area to its bottom, in the image. */
  box: Box
  fontSize: number
  fontWeight: number
  color?: string
  /** The graphemes that no font has, which are drawn as boxes. */
  missing: string[]
  /** The families it asked for, if none of them is loaded. */
  fallbackFrom?: string[]
}

/** Families that every page has, which aren't expected to be loaded. */
const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'math',
  'emoji',
  'fangsong',
  '-apple-system',
  'blinkmacsystemfont',
])

/** Characters that join or select graphemes instead of having glyphs. */
const FORMAT_CHARACTERS = new Set([0xfe0e, 0xfe0f, 0x200c, 0x200d, 0x20e3])

export class Collector {
  elements = new Map<string, ElementRecord>()
  texts: TextDraw[] = []
  /** Errors of declarations that no element is known for. */
  styleErrors: string[] = []
  width = 0
  height = 0
  /** The background of the canvas, see `satori()`. */
  background?: string
  /** The families of the loaded fonts. */
  families: string[] = []

  private byStyle = new WeakMap<object, ElementRecord>()
  private attributed = new WeakSet<Error>()

  /** Starts a pass of the layout, which replaces what earlier ones found. */
  reset() {
    this.elements.clear()
    this.texts = []
    this.styleErrors = []
  }

  addElement(
    id: string,
    element: ReactElement,
    type: string,
    props: Record<string, any>
  ): ElementRecord {
    // Layout ids are paths, like `id-0-2` for the third child of `id-0`.
    // Fragments have no box, so the parent is the nearest recorded one.
    let parent: ElementRecord | undefined
    for (let i = id.lastIndexOf('-'); i > 0 && !parent; ) {
      parent = this.elements.get(id.slice(0, i))
      i = id.lastIndexOf('-', i - 1)
    }
    const { children, className } = props || {}
    const raw = element as unknown as Record<string, any>
    const source = raw._source || raw.__source
    const record: ElementRecord = {
      id,
      parent,
      type,
      key: element.key != null ? String(element.key) : undefined,
      className: typeof className === 'string' ? className : undefined,
      source: source?.fileName ? source : undefined,
      textContent:
        typeof children === 'string' || typeof children === 'number'
          ? String(children)
          : undefined,
      styleErrors: [],
    }
    this.elements.set(id, record)
    return record
  }

  setStyle(record: ElementRecord, style: SerializedStyle) {
    record.style = style
    this.byStyle.set(style, record)
  }

  setBox(id: string, box: Box) {
    const record = this.elements.get(id)
    if (record) record.box = box
  }

  /** Reports the errors of an element's declarations as its own. */
  styleErrorHandler(
    record: ElementRecord,
    next?: (error: Error) => void
  ): (error: Error) => void {
    return (error) => {
      record.styleErrors.push(error.message)
      this.attributed.add(error)
      next?.(error)
    }
  }

  /** Reports the errors that weren't reported by an element. */
  onStyleError = (error: Error) => {
    if (!this.attributed.has(error)) this.styleErrors.push(error.message)
  }

  finish(width: number, height: number, background?: string) {
    this.width = width
    this.height = height
    this.background = background
  }

  /** A font loader that records the text that its engines draw. */
  wrapFont(font: FontLoader): FontLoader {
    const record = this.recordText.bind(this)
    this.families = font.getFamilies()
    return Object.assign(Object.create(font), {
      getEngine(...args: Parameters<FontLoader['getEngine']>) {
        const engine = font.getEngine(...args)
        return {
          ...engine,
          getSVG: (...drawArgs: Parameters<FontEngine['getSVG']>) => {
            record(font, engine, args[2] as Record<string, any>, ...drawArgs)
            return engine.getSVG(...drawArgs)
          },
        }
      },
    })
  }

  private recordText(
    font: FontLoader,
    engine: FontEngine,
    style: Record<string, any> = {},
    text: string,
    options: Parameters<FontEngine['getSVG']>[1]
  ) {
    if (!text.trim()) return
    const missing: string[] = []
    for (const grapheme of segment(text, 'grapheme')) {
      const chars = [...grapheme].filter(
        (char) => !FORMAT_CHARACTERS.has(char.codePointAt(0)!)
      )
      if (!chars.length || /^\s+$/.test(grapheme)) continue
      if (chars.some((char) => !engine.has(char))) missing.push(grapheme)
    }
    const families: string[] = [style.fontFamily ?? []].flat().map(String)
    const named = families.filter(
      (family) => !GENERIC_FAMILIES.has(family.toLowerCase())
    )
    const ascent = engine.ascent(text)
    const descent = engine.descent(text)
    // Spaces at the start and end of lines aren't visible.
    const leading = text.length - text.trimStart().length
    const offset = leading ? engine.measure(text.slice(0, leading), options) : 0
    this.texts.push({
      owner: this.byStyle.get(style),
      text,
      box: {
        left: options.left + offset,
        // `top` is the baseline.
        top: options.top - ascent,
        width: engine.measure(text.trim(), options),
        height: ascent + descent,
      },
      fontSize: options.fontSize,
      fontWeight:
        style.fontWeight === 'bold' ? 700 : Number(style.fontWeight) || 400,
      color: style.color,
      missing,
      fallbackFrom:
        named.length && !named.some((family) => font.hasFamily(family))
          ? named
          : undefined,
    })
  }
}
