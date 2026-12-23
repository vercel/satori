/** Decode 8-bit RGB/RGBA PNG to raw RGB for PDF Image XObjects. */

import { inflateSync, unzlibSync } from 'fflate'

function u32(bytes: Uint8Array, i: number) {
  return (
    ((bytes[i] << 24) |
      (bytes[i + 1] << 16) |
      (bytes[i + 2] << 8) |
      bytes[i + 3]) >>>
    0
  )
}

function paeth(a: number, b: number, c: number) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

export function decodePngRgb(
  bytes: Uint8Array
):
  | { width: number; height: number; rgb: Uint8Array; rgba: Uint8Array }
  | undefined {
  if (bytes.length < 24) return
  if (bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71)
    return
  let i = 8
  let width = 0
  let height = 0
  let depth = 0
  let colorType = 0
  const idats: Uint8Array[] = []
  while (i + 12 <= bytes.length) {
    const len = u32(bytes, i)
    const type = String.fromCharCode(
      bytes[i + 4],
      bytes[i + 5],
      bytes[i + 6],
      bytes[i + 7]
    )
    const data = bytes.subarray(i + 8, i + 8 + len)
    if (type === 'IHDR') {
      width = u32(data, 0)
      height = u32(data, 4)
      depth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') idats.push(data)
    else if (type === 'IEND') break
    i += 12 + len
  }
  if (!width || !height || depth !== 8 || (colorType !== 2 && colorType !== 6))
    return
  let total = 0
  for (const c of idats) total += c.length
  const cat = new Uint8Array(total)
  let o = 0
  for (const c of idats) {
    cat.set(c, o)
    o += c.length
  }
  let inflated: Uint8Array
  try {
    inflated = unzlibSync(cat)
  } catch {
    try {
      inflated = inflateSync(cat)
    } catch {
      return
    }
  }
  const bpp = colorType === 6 ? 4 : 3
  const stride = width * bpp
  if (inflated.length < (stride + 1) * height) return
  const rows = new Uint8Array(stride * height)
  let src = 0
  for (let y = 0; y < height; y++) {
    const filter = inflated[src++]
    const row = src
    src += stride
    if (src > inflated.length) return
    const dest = y * stride
    const prev = y ? dest - stride : 0
    for (let x = 0; x < stride; x++) {
      const raw = inflated[row + x]
      const a = x >= bpp ? rows[dest + x - bpp] : 0
      const b = y ? rows[prev + x] : 0
      const c = y && x >= bpp ? rows[prev + x - bpp] : 0
      let v = raw
      if (filter === 1) v = (raw + a) & 255
      else if (filter === 2) v = (raw + b) & 255
      else if (filter === 3) v = (raw + ((a + b) >> 1)) & 255
      else if (filter === 4) v = (raw + paeth(a, b, c)) & 255
      rows[dest + x] = v
    }
  }
  if (colorType === 2) {
    const rgba = new Uint8Array(width * height * 4)
    for (let p = 0, q = 0; p < rows.length; p += 3) {
      rgba[q++] = rows[p]
      rgba[q++] = rows[p + 1]
      rgba[q++] = rows[p + 2]
      rgba[q++] = 255
    }
    return { width, height, rgb: rgbFromRgba(rgba), rgba }
  }
  return { width, height, rgb: rgbFromRgba(rows), rgba: rows }
}

function rgbFromRgba(rgba: Uint8Array) {
  const rgb = new Uint8Array((rgba.length / 4) * 3)
  for (let p = 0, q = 0; p < rgba.length; p += 4) {
    rgb[q++] = rgba[p]
    rgb[q++] = rgba[p + 1]
    rgb[q++] = rgba[p + 2]
  }
  return rgb
}

export function decodePngRgba(
  bytes: Uint8Array
): { width: number; height: number; rgba: Uint8Array } | undefined {
  return decodePngRgb(bytes)
}
