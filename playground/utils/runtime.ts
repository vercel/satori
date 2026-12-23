import type { ReactNode } from 'react'
import { paginate, writePdf } from 'satori/pdf'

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

/** Raster SVG with the browser. resvg-wasm hangs on perspective tessellation. */
function rasterSvgInBrowser(svg: string, width: number) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const img = new Image()
    img.onload = () => {
      const w = img.naturalWidth || 1
      const h = img.naturalHeight || 1
      const scale = width / w
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error('No canvas'))
        return
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => {
        if (!blob) reject(new Error('PNG encode failed'))
        else resolve(URL.createObjectURL(blob))
      }, 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('SVG raster failed'))
    }
    img.src = url
  })
}

/** Renders SVG to a PNG object URL with resvg, in a worker. */
export function renderPNG(svg: string, width: number) {
  // ponytail: 512 triangle masks + filters never return from resvg-wasm.
  if (svg.includes('satori_pp-')) return rasterSvgInBrowser(svg, width)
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

function pngToSvg(png: ArrayBuffer, width: number, height: number) {
  const bytes = new Uint8Array(png)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  const href = 'data:image/png;base64,' + btoa(bin)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${href}" width="${width}" height="${height}"/></svg>`
}

/** Box-shadow filters (`satori_s-`) are copies; PDF skips them and paints the box. */
function needsFilterFlatten(svg: string) {
  if (svg.includes('satori_pp-')) return true
  if (!svg.includes('filter=')) return false
  return /filter="url\(#(?!satori_s-)/.test(svg)
}

/** Pages with SVG filters: raster with resvg so PDF matches PNG. */
async function flattenFilteredPages(
  pages: { svg: string; width: number; height: number; blank?: boolean }[]
) {
  const out = []
  for (const page of pages) {
    if (page.blank || !needsFilterFlatten(page.svg)) {
      out.push(page)
      continue
    }
    const url = await renderPNG(page.svg, page.width)
    const png = await (await fetch(url)).arrayBuffer()
    URL.revokeObjectURL(url)
    out.push({ ...page, svg: pngToSvg(png, page.width, page.height) })
  }
  return out
}

/** Renders the live tree to a multi-page PDF with satori/pdf. */
export async function renderPDF(
  element: ReactNode,
  options: {
    fonts: Font[]
    width: number
    height: number
    debug?: boolean
    embedFont?: boolean
    loadAdditionalAsset?: (code: string, text: string) => Promise<any>
  }
) {
  const { pages, nodes, diagnostics } = await paginate(element, {
    fonts: options.fonts,
    width: options.width,
    height: options.height,
    page: { size: [options.width, options.height], margin: 0 },
    ua: false,
    meta: { title: 'Satori', lang: 'en' },
    debug: options.debug,
    embedFont: options.embedFont,
    loadAdditionalAsset: options.loadAdditionalAsset,
  })
  const bytes = await writePdf({
    pages: await flattenFilteredPages(pages),
    meta: { title: 'Satori', lang: 'en' },
    ua: false,
    nodes,
    diagnostics,
    fonts: options.fonts,
  })
  const url = URL.createObjectURL(
    new Blob([bytes], { type: 'application/pdf' })
  )
  return { url, pageCount: pages.length }
}
