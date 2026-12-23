/**
 * Scale a PNG with nearest neighbor so SVG rasterizers (resvg, librsvg)
 * cannot smooth `image-rendering: pixelated` / `crisp-edges`.
 * https://www.w3.org/TR/css-images-3/#the-image-rendering
 */

import { decodePngRgba } from '../pdf/png.js'
import { encodePNG } from '../experimental/png.js'
import { arrayBufferToBase64 } from '../handler/image.js'

function nearestRgba(
  src: Uint8Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number
) {
  const out = new Uint8Array(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.floor(((y + 0.5) * sh) / dh))
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.floor(((x + 0.5) * sw) / dw))
      const i = (sy * sw + sx) * 4
      const o = (y * dw + x) * 4
      out[o] = src[i]
      out[o + 1] = src[i + 1]
      out[o + 2] = src[i + 2]
      out[o + 3] = src[i + 3]
    }
  }
  return out
}

function integerMultiple(natural: number, target: number) {
  if (natural <= 0 || target <= 0) return Math.max(1, Math.round(target))
  const k = Math.max(1, Math.round(target / natural))
  return k * natural
}

/** Bilinear sample for the smooth step of `image-rendering: pixelated`. */
function bilinearRgba(
  src: Uint8Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number
) {
  const out = new Uint8Array(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    const fy = ((y + 0.5) * sh) / dh - 0.5
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)))
    const y1 = Math.max(0, Math.min(sh - 1, y0 + 1))
    const ty = fy - y0
    for (let x = 0; x < dw; x++) {
      const fx = ((x + 0.5) * sw) / dw - 0.5
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)))
      const x1 = Math.max(0, Math.min(sw - 1, x0 + 1))
      const tx = fx - x0
      const o = (y * dw + x) * 4
      for (let c = 0; c < 4; c++) {
        const a = src[(y0 * sw + x0) * 4 + c]
        const b = src[(y0 * sw + x1) * 4 + c]
        const d = src[(y1 * sw + x0) * 4 + c]
        const e = src[(y1 * sw + x1) * 4 + c]
        const top = a + (b - a) * tx
        const bot = d + (e - d) * tx
        out[o + c] = Math.round(top + (bot - top) * ty)
      }
    }
  }
  return out
}

function pngBytesFromDataUri(src: string): Uint8Array | undefined {
  const m = /^data:image\/png(;base64)?,/i.exec(src)
  if (!m) return
  const payload = src.slice(m[0].length)
  if (m[1]) {
    const bin = atob(payload)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }
  try {
    return new TextEncoder().encode(decodeURIComponent(payload))
  } catch {
    return
  }
}

/** Replace a PNG data URI with a nearest-neighbor scaled PNG when required. */
export function scaleImageForRendering(
  src: string | undefined,
  destWidth: number,
  destHeight: number,
  imageRendering: unknown
): string | undefined {
  if (!src) return src
  const v = String(imageRendering || 'auto').toLowerCase()
  const nn = v === 'pixelated' || v === 'crisp-edges' || v === 'optimizespeed'
  if (!nn) return src
  const dw = Math.max(1, Math.round(destWidth))
  const dh = Math.max(1, Math.round(destHeight))
  if (dw * dh > 16_000_000) return src
  const bytes = pngBytesFromDataUri(src)
  if (!bytes) return src
  const decoded = decodePngRgba(bytes)
  if (!decoded) return src
  let tw = dw
  let th = dh
  if (v === 'pixelated') {
    tw = integerMultiple(decoded.width, dw)
    th = integerMultiple(decoded.height, dh)
  }
  if (tw === decoded.width && th === decoded.height && tw === dw && th === dh)
    return src
  let rgba = nearestRgba(decoded.rgba, decoded.width, decoded.height, tw, th)
  if (v === 'pixelated' && (tw !== dw || th !== dh)) {
    rgba = bilinearRgba(rgba, tw, th, dw, dh)
    tw = dw
    th = dh
  }
  return `data:image/png;base64,${arrayBufferToBase64(encodePNG(rgba, tw, th))}`
}
