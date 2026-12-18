import PDFDocument from 'pdfkit/js/pdfkit.standalone'
import SVGtoPDF from 'svg-to-pdfkit'
import blobStream from 'blob-stream'

import { loadEmoji, getIconCode, apis } from './twemoji'
import { languageFontMap } from './font'

export type EmojiType = keyof typeof apis

export const EMOJI_TYPES: [EmojiType, string][] = [
  ['twemoji', 'Twemoji'],
  ['fluent', 'Fluent Emoji'],
  ['fluentFlat', 'Fluent Emoji Flat'],
  ['noto', 'Noto Emoji'],
  ['blobmoji', 'Blobmoji'],
  ['openmoji', 'OpenMoji'],
]

type Font = {
  name: string
  data: ArrayBuffer
  weight: 400 | 700
  style: 'normal'
  lang?: string
}

let fonts: Promise<Font[]> | undefined

/** The fonts examples can use: Geist, Geist Mono and Material Icons. */
export function loadFonts() {
  if (typeof window === 'undefined') return Promise.resolve([])
  const load = (url: string) => fetch(url).then((res) => res.arrayBuffer())
  return (fonts ||= Promise.all([
    load('/geist-400-normal.ttf'),
    load('/geist-700-normal.ttf'),
    load('/geist-mono-400-normal.ttf'),
    load('/material-icons-base-400-normal.woff'),
  ]).then(([regular, bold, mono, icons]) => [
    { name: 'Geist', data: regular, weight: 400, style: 'normal' },
    { name: 'Geist', data: bold, weight: 700, style: 'normal' },
    { name: 'Geist Mono', data: mono, weight: 400, style: 'normal' },
    { name: 'Material Icons', data: icons, weight: 400, style: 'normal' },
  ]))
}

function withCache<T>(fn: (...args: string[]) => Promise<T>) {
  const cache = new Map<string, Promise<T>>()
  return (...args: string[]) => {
    const key = args.join(':')
    if (!cache.has(key)) cache.set(key, fn(...args))
    return cache.get(key)!
  }
}

/**
 * Satori's `loadAdditionalAsset`: emoji as SVG images, and fonts for other
 * scripts from Google Fonts, through `/api/font`.
 */
export const loadDynamicAsset = withCache(
  async (emojiType: string, code: string, text: string) => {
    if (code === 'emoji') {
      return (
        `data:image/svg+xml;base64,` +
        btoa(await loadEmoji(emojiType as EmojiType, getIconCode(text)))
      )
    }

    const names = code
      .split('|')
      .map(
        (language) => languageFontMap[language as keyof typeof languageFontMap]
      )
      .filter(Boolean)
    if (!names.length) return []

    const params = new URLSearchParams()
    for (const name of names.flat()) params.append('fonts', name)
    params.set('text', text)

    try {
      const response = await fetch(`/api/font?${params}`)
      if (response.status !== 200) return []
      return decodeFonts(await response.arrayBuffer(), text)
    } catch (error) {
      console.error('Failed to load a font for', text, error)
      return []
    }
  }
)

/**
 * The fonts of `/api/font`'s response: for each, a byte with the length of
 * its language code, the code, four bytes with the length of the font, and
 * the font.
 */
function decodeFonts(buffer: ArrayBuffer, text: string) {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const result: Font[] = []
  let offset = 0
  while (offset < bytes.length) {
    const codeLength = bytes[offset++]
    const language = String.fromCharCode(
      ...bytes.slice(offset, offset + codeLength)
    )
    offset += codeLength
    const length = view.getUint32(offset, false)
    offset += 4
    result.push({
      name: `satori_${language}_fallback_${text}`,
      data: buffer.slice(offset, offset + length),
      weight: 400,
      style: 'normal',
      lang: language === 'unknown' ? undefined : language,
    })
    offset += length
  }
  return result
}

let worker: ((message: object) => Promise<string>) | undefined

/** Renders SVG to a PNG object URL with resvg, in a worker. */
export function renderPNG(svg: string, width: number) {
  if (!worker) {
    const instance = new Worker(
      new URL('../components/resvg_worker.ts', import.meta.url)
    )
    const pending = new Map<
      number,
      [(url: string) => void, (error: Error) => void]
    >()
    instance.onmessage = (event) => {
      const { _id, url, error } = event.data
      const callbacks = pending.get(_id)
      if (!callbacks) return
      pending.delete(_id)
      if (error) callbacks[1](new Error(error))
      else callbacks[0](url)
    }
    worker = (message) =>
      new Promise((resolve, reject) => {
        const _id = Math.random()
        pending.set(_id, [resolve, reject])
        instance.postMessage({ ...message, _id })
      })
  }
  return worker({ svg, width })
}

/** Renders SVG to a PDF object URL with PDFKit. */
export function renderPDF(svg: string, width: number, height: number) {
  return new Promise<string>((resolve) => {
    const doc = new PDFDocument({ compress: false, size: [width, height] })
    SVGtoPDF(doc, svg, 0, 0, {
      width,
      height,
      preserveAspectRatio: 'xMidYMid meet',
    })
    const stream = doc.pipe(blobStream())
    stream.on('finish', () => {
      resolve(URL.createObjectURL(stream.toBlob('application/pdf')))
    })
    doc.end()
  })
}
