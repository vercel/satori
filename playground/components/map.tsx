import type { CSSProperties } from 'react'
import {
  DEFAULT_MAP_ATTRIBUTION,
  getStyleAttribution,
  rasterMapFromUrl,
} from '../utils/map-client'

type GeoJSON = {
  type: string
  features?: unknown[]
  geometry?: unknown
  properties?: Record<string, unknown>
}

type MapProps = {
  center?: [number, number]
  zoom?: number
  width?: number
  height?: number
  color?: string
  geojson?: GeoJSON
  label?: string
  labelColor?: string
  textShadow?: string
  style?: CSSProperties
  tiles?: string
  raster?: boolean
  rasterLabels?: boolean
  /** Source credit. Default true uses the style attribution. Pass a string to override, or false to hide. */
  attribution?: boolean | string
}

const pngCache = new globalThis.Map<string, string>()
const inflight = new globalThis.Set<string>()
const listeners = new globalThis.Set<() => void>()

export function subscribeMaps(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function pngDataUrl(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return `data:image/png;base64,${btoa(bin)}`
}

function flag(v: unknown, fallback: boolean) {
  if (v === false || v === 'false' || v === 0 || v === '0') return false
  if (v === true || v === 'true' || v === 1 || v === '1') return true
  if (v == null || v === '') return fallback
  return fallback
}

function mapQuery(p: MapProps) {
  const width = p.width ?? 400
  const h = p.height ?? Math.round((width * 9) / 16)
  const raster = flag(p.raster, true)
  const params = new URLSearchParams({
    center: `${(p.center ?? [40.7128, -74.006])[0]},${
      (p.center ?? [40.7128, -74.006])[1]
    }`,
    zoom: String(p.zoom ?? 12),
    w: String(width),
    h: String(h),
    color: p.color ?? '#f57c00',
    style: p.tiles ?? 'https://tiles.openfreemap.org/styles/liberty',
    v: '13',
  })
  if (raster) params.set('format', 'png')
  else params.set('format', 'svg')
  if (!flag(p.rasterLabels, true)) params.set('rasterLabels', '0')
  if (p.label && flag(p.rasterLabels, true)) params.set('label', p.label)
  if (p.geojson) params.set('geojson', JSON.stringify(p.geojson))
  return { query: params.toString(), raster, width, h }
}

function lin(c: number) {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG 2 relative luminance of sRGB. */
function luminance(r: number, g: number, b: number) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(l1: number, l2: number) {
  const a = Math.max(l1, l2)
  const b = Math.min(l1, l2)
  return (a + 0.05) / (b + 0.05)
}

function parseCssRgb(css: string): [number, number, number] | null {
  const s = css.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3,8})$/.exec(s)
  if (hex) {
    let h = hex[1]
    if (h.length === 3 || h.length === 4)
      h = [...h].map((ch) => ch + ch).join('')
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ]
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/.exec(s)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const hsl = /^hsla?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%/.exec(
    s
  )
  if (hsl) {
    const h = Number(hsl[1]) / 360
    const sat = Number(hsl[2]) / 100
    const l = Number(hsl[3]) / 100
    const a = sat * Math.min(l, 1 - l)
    const f = (n: number) => {
      const k = (n + h * 12) % 12
      return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    }
    return [f(0) * 255, f(8) * 255, f(4) * 255]
  }
  if (typeof document !== 'undefined') {
    const ctx = document.createElement('canvas').getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#000000'
      ctx.fillStyle = css
      const n = /^#([0-9a-f]{6})/i.exec(ctx.fillStyle)
      if (n) {
        const h = n[1]
        return [
          parseInt(h.slice(0, 2), 16),
          parseInt(h.slice(2, 4), 16),
          parseInt(h.slice(4, 6), 16),
        ]
      }
    }
  }
  return null
}

/** Halo that maximises WCAG contrast with the label (black or white). */
function haloFor(color: string) {
  const rgb = parseCssRgb(color)
  if (!rgb) return '#fff'
  const y = luminance(rgb[0], rgb[1], rgb[2])
  return contrast(y, 0) >= contrast(y, 1) ? '#000' : '#fff'
}

function labelShadow(color: string) {
  const halo = haloFor(color)
  return `0 0 3px ${halo}, 0 1px 2px ${halo}`
}

function ensurePng(query: string) {
  if (pngCache.has(query) || inflight.has(query)) return
  inflight.add(query)
  rasterMapFromUrl(query)
    .then((buf) => {
      pngCache.set(query, pngDataUrl(buf))
      inflight.delete(query)
      for (const fn of listeners) fn()
    })
    .catch((err) => {
      inflight.delete(query)
      console.error(err)
    })
}

/** Playground Map helper. Satori only sees a normal `<img>` (PNG data URL). */
export function Map(props: MapProps = {}) {
  const { height, label, labelColor = '#111', textShadow, style, tiles } = props
  const { query, width, h, raster } = mapQuery(props)
  const rasterLabels = flag(props.rasterLabels, true)
  const attribution = props.attribution
  if (raster) ensurePng(query)
  const src = raster ? pngCache.get(query) : `/api/map?${query}`
  const attr =
    flag(attribution, true) === false
      ? ''
      : typeof attribution === 'string'
      ? attribution
      : getStyleAttribution(
          tiles ?? 'https://tiles.openfreemap.org/styles/liberty'
        ) || DEFAULT_MAP_ATTRIBUTION
  const overlayLabel = Boolean(label) && !rasterLabels
  const frame = Boolean(attr) || overlayLabel
  const imgStyle: CSSProperties = {
    width: '100%',
    height: h,
    objectFit: 'cover',
    display: 'flex',
  }
  const img = src ? (
    <img
      src={src}
      width={width}
      height={h}
      style={{
        ...imgStyle,
        aspectRatio: height != null ? undefined : '16 / 9',
        ...(frame
          ? { position: 'absolute', top: 0, left: 0, width: '100%', height: h }
          : style),
      }}
    />
  ) : (
    <div
      style={{
        width: '100%',
        height: h,
        backgroundColor: '#f8f4f0',
        ...(!frame ? style : undefined),
      }}
    />
  )
  if (!frame) return img
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: h,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      {img}
      {overlayLabel ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize: Math.max(10, Math.round(h * 0.09)),
            fontWeight: 700,
            color: labelColor,
            textShadow: textShadow ?? labelShadow(labelColor),
          }}
        >
          {label}
        </div>
      ) : null}
      {attr ? (
        <div
          style={{
            position: 'absolute',
            right: 4,
            bottom: 3,
            zIndex: 1,
            fontSize: '4pt',
            lineHeight: 1.15,
            fontWeight: 400,
            color: '#fff',
            textShadow: '0 0.5px 0.5px rgba(0,0,0,0.35)',
          }}
        >
          {attr}
        </div>
      ) : null}
    </div>
  )
}
Map.displayName = 'Map'
