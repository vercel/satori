/**
 * Raster OpenFreeMap Liberty on a MapLibre WebGL canvas in this tab.
 * Leaflet+MapLibre adapter and off-screen maps leave the east tiles unpainted.
 */

import { leafletZoomToFitMeters, maplibreZoom } from './map-view'

type GlMap = {
  once: (ev: string, fn: () => void) => void
  getCanvas: () => HTMLCanvasElement
  getStyle: () => {
    layers: { id: string; type: string }[]
    sources?: Record<string, { attribution?: string }>
  }
  setLayoutProperty: (id: string, k: string, v: string) => void
  addSource: (id: string, src: unknown) => void
  addLayer: (layer: unknown) => void
  remove: () => void
  isStyleLoaded: () => boolean
  resize: () => void
  fitBounds: (
    b: [[number, number], [number, number]],
    o: Record<string, unknown>
  ) => void
  setCenter: (c: [number, number]) => void
  setZoom: (z: number) => void
  triggerRepaint: () => void
  areTilesLoaded?: () => boolean
}

declare global {
  interface Window {
    maplibregl?: {
      Map: new (opts: Record<string, unknown>) => GlMap
    }
  }
}

const cache = new Map<string, Promise<ArrayBuffer>>()
const attrByStyle = new Map<string, string>()
let queue = Promise.resolve()

export const DEFAULT_MAP_ATTRIBUTION =
  '© OpenMapTiles © OpenStreetMap contributors'

function stripHtml(s: string) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&copy;/gi, '©')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function attributionsOf(style: {
  sources?: Record<string, { attribution?: string }>
}) {
  const parts = new Set<string>()
  for (const src of Object.values(style.sources || {})) {
    if (src?.attribution) parts.add(stripHtml(src.attribution))
  }
  return [...parts].join(' ')
}

export function getStyleAttribution(tiles: string) {
  return attrByStyle.get(tiles) || DEFAULT_MAP_ATTRIBUTION
}

function loadCss(id: string, href: string) {
  if (document.getElementById(id)) return
  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.maplibregl) {
      resolve()
      return
    }
    const s = document.createElement('script')
    s.src = src
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`script ${src}`))
    document.head.appendChild(s)
  })
}

let libs: Promise<void> | undefined
function loadLibs() {
  libs ??= (async () => {
    loadCss(
      'maplibre-css',
      'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'
    )
    await loadScript('https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js')
  })()
  return libs
}

function circlePolygon(lng: number, lat: number, meters: number) {
  const coords: [number, number][] = []
  const dLat = meters / 110540
  const dLng = meters / (111320 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2
    coords.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)])
  }
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [coords] },
  }
}

function circleBounds(
  lng: number,
  lat: number,
  meters: number
): [[number, number], [number, number]] {
  const dLat = meters / 110540
  const dLng = meters / (111320 * Math.cos((lat * Math.PI) / 180))
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat + dLat],
  ]
}

type Geo = {
  type?: string
  features?: Geo[]
  geometry?: Geo
  properties?: Record<string, unknown>
  coordinates?: unknown
}

/** simplestyle-spec 1.1.0: #RGB / #RRGGBB, optional #. Named colours are not in the spec. */
function simpleColor(v: unknown, fallback: string) {
  if (typeof v !== 'string' || !v.trim()) return fallback
  let s = v.trim()
  if (s[0] !== '#') s = `#${s}`
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`
  }
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback
}

function asFeatures(geo: Geo | null): Geo[] {
  if (!geo) return []
  if (geo.type === 'FeatureCollection') return geo.features || []
  if (geo.type === 'Feature') return [geo]
  return [{ type: 'Feature', properties: {}, geometry: geo }]
}

function withSimpleColors(props: Record<string, unknown> | undefined) {
  const p = { ...(props || {}) }
  if ('marker-color' in p)
    p['marker-color'] = simpleColor(p['marker-color'], '#7e7e7e')
  if ('stroke' in p) p.stroke = simpleColor(p.stroke, '#555555')
  if ('fill' in p) p.fill = simpleColor(p.fill, '#555555')
  return p
}

function radiusM(f: Geo) {
  const p = f.properties || {}
  const r = Number(p.radius)
  if (!(r > 0)) return 0
  if (p.subType === 'Circle' || p.subType === 'circle') return r
  return r
}

function walkLngLat(coords: unknown, fn: (lng: number, lat: number) => void) {
  if (!Array.isArray(coords) || coords.length === 0) return
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    fn(coords[0], coords[1])
    return
  }
  for (const c of coords) walkLngLat(c, fn)
}

function fitGeo(
  map: GlMap,
  features: Geo[],
  view: {
    lng: number
    lat: number
    zoom: number
    width: number
    height: number
  }
) {
  const circles: { lat: number; meters: number }[] = []
  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity
  const grow = (lng: number, lat: number) => {
    if (lng < minLng) minLng = lng
    if (lat < minLat) minLat = lat
    if (lng > maxLng) maxLng = lng
    if (lat > maxLat) maxLat = lat
  }
  for (const f of features) {
    const g = f.geometry || f
    const r = radiusM(f)
    if (r && g.type === 'Point' && Array.isArray(g.coordinates)) {
      circles.push({ lat: Number(g.coordinates[1]), meters: r })
      const b = circleBounds(
        Number(g.coordinates[0]),
        Number(g.coordinates[1]),
        r
      )
      grow(b[0][0], b[0][1])
      grow(b[1][0], b[1][1])
      continue
    }
    walkLngLat(g.coordinates, grow)
  }
  if (circles.length === features.length && circles.length) {
    const z = Math.min(
      ...circles.map((c) =>
        leafletZoomToFitMeters(c.lat, c.meters, view.width, view.height)
      )
    )
    map.setCenter([view.lng, view.lat])
    map.setZoom(maplibreZoom(z))
    return
  }
  if (!Number.isFinite(minLng)) {
    map.setCenter([view.lng, view.lat])
    map.setZoom(maplibreZoom(view.zoom))
    return
  }
  map.fitBounds(
    [
      [minLng, minLat],
      [maxLng, maxLat],
    ],
    { padding: 16, duration: 0 }
  )
}

function addSimpleStyle(map: GlMap, features: Geo[], theme: string) {
  const drawn: Geo[] = []
  const markers: Geo[] = []
  for (const f of features) {
    const g = f.geometry
    const props = withSimpleColors(f.properties)
    const r = radiusM(f)
    if (r && g?.type === 'Point' && Array.isArray(g.coordinates)) {
      const lng = Number(g.coordinates[0])
      const lat = Number(g.coordinates[1])
      const fill = simpleColor(props.fill, theme)
      const stroke = simpleColor(props.stroke, theme)
      const fillOp =
        typeof props['fill-opacity'] === 'number' ? props['fill-opacity'] : 0.22
      const strokeOp =
        typeof props['stroke-opacity'] === 'number'
          ? props['stroke-opacity']
          : 1
      const strokeW =
        typeof props['stroke-width'] === 'number' ? props['stroke-width'] : 2
      drawn.push({
        type: 'Feature',
        properties: {
          fill,
          stroke,
          'fill-opacity': fillOp,
          'stroke-opacity': strokeOp,
          'stroke-width': strokeW,
        },
        geometry: circlePolygon(lng, lat, r).geometry,
      })
      continue
    }
    if (g) {
      markers.push({ type: 'Feature', properties: props, geometry: g })
    }
  }
  if (!markers.length && !drawn.length) return
  map.addSource('satori-geo', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [...drawn, ...markers] },
  })
  map.addLayer({
    id: 'satori-fill',
    type: 'fill',
    source: 'satori-geo',
    filter: [
      'any',
      ['==', ['geometry-type'], 'Polygon'],
      ['==', ['geometry-type'], 'MultiPolygon'],
    ],
    paint: {
      'fill-color': ['coalesce', ['get', 'fill'], '#555555'],
      'fill-opacity': ['coalesce', ['get', 'fill-opacity'], 0.6],
    },
  })
  map.addLayer({
    id: 'satori-line',
    type: 'line',
    source: 'satori-geo',
    filter: [
      'any',
      ['==', ['geometry-type'], 'LineString'],
      ['==', ['geometry-type'], 'MultiLineString'],
      ['==', ['geometry-type'], 'Polygon'],
      ['==', ['geometry-type'], 'MultiPolygon'],
    ],
    paint: {
      'line-color': ['coalesce', ['get', 'stroke'], '#555555'],
      'line-opacity': ['coalesce', ['get', 'stroke-opacity'], 1],
      'line-width': ['coalesce', ['get', 'stroke-width'], 2],
    },
  })
  map.addLayer({
    id: 'satori-point',
    type: 'circle',
    source: 'satori-geo',
    filter: [
      'any',
      ['==', ['geometry-type'], 'Point'],
      ['==', ['geometry-type'], 'MultiPoint'],
    ],
    paint: {
      'circle-color': ['coalesce', ['get', 'marker-color'], '#7e7e7e'],
      'circle-radius': [
        'match',
        [
          'downcase',
          ['to-string', ['coalesce', ['get', 'marker-size'], 'medium']],
        ],
        'small',
        4,
        'large',
        10,
        6,
      ],
      'circle-stroke-width': 1,
      'circle-stroke-color': '#fff',
    },
  })
}

function idle(map: GlMap, ms = 20000) {
  return new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('map idle timeout')), ms)
    const done = () => {
      window.clearTimeout(t)
      if (!map.areTilesLoaded || map.areTilesLoaded()) resolve()
      else map.once('idle', done)
    }
    map.once('idle', done)
  })
}

function parseQuery(url: string) {
  const q =
    url.includes('://') || url.startsWith('/')
      ? new URL(url, location.origin).searchParams
      : new URLSearchParams(url.replace(/^\?/, ''))
  const center = String(q.get('center') || '40.7128,-74.006').split(',')
  const lat = Number(center[0])
  const lng = Number(center[1])
  const zoom = Number(q.get('zoom') || 12)
  const width = Math.min(1200, Math.max(32, Number(q.get('w') || 400)))
  const height = Math.min(1200, Math.max(32, Number(q.get('h') || 220)))
  const color = q.get('color') || '#f57c00'
  const tiles = q.get('style') || 'https://tiles.openfreemap.org/styles/liberty'
  const rasterLabels = q.get('rasterLabels') !== '0'
  let geojson: Geo | null = null
  const raw = q.get('geojson')
  if (raw) {
    try {
      geojson = JSON.parse(raw)
    } catch {
      geojson = null
    }
  }
  return { lat, lng, zoom, width, height, color, tiles, rasterLabels, geojson }
}

async function rasterOne(url: string): Promise<ArrayBuffer> {
  await loadLibs()
  const q = parseQuery(url)
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  // Keep the map in the viewport. Off-screen WebGL skips eastern tiles.
  el.style.cssText = `position:fixed;left:0;top:0;width:${q.width}px;height:${q.height}px;margin:0;z-index:0;opacity:0.02;pointer-events:none`
  document.body.appendChild(el)
  const map = new window.maplibregl!.Map({
    container: el,
    style: q.tiles,
    center: [q.lng, q.lat],
    // Liberty 512px tiles: MapLibre zoom is Leaflet zoom − 1.
    zoom: Math.max(0, q.zoom - 1),
    interactive: false,
    attributionControl: false,
    fadeDuration: 0,
    preserveDrawingBuffer: true,
    pixelRatio: 2,
    maxPitch: 0,
  })
  const features = asFeatures(q.geojson)
  map.resize()
  await idle(map)
  if (features.length) {
    fitGeo(map, features, q)
    map.resize()
    await idle(map)
  }
  if (!q.rasterLabels) {
    for (const layer of map.getStyle().layers) {
      if (layer.type === 'symbol') {
        map.setLayoutProperty(layer.id, 'visibility', 'none')
      }
    }
  }
  addSimpleStyle(map, features, q.color)
  map.triggerRepaint()
  await idle(map)
  const fromStyle = attributionsOf(map.getStyle())
  if (fromStyle) attrByStyle.set(q.tiles, fromStyle)
  const src = map.getCanvas()
  const blob: Blob | null = await new Promise((resolve) =>
    src.toBlob((b) => resolve(b), 'image/png')
  )
  map.remove()
  el.remove()
  if (!blob) throw new Error('map canvas empty')
  return blob.arrayBuffer()
}

export function rasterMapFromUrl(url: string) {
  const hit = cache.get(url)
  if (hit) return hit
  const job = (queue = queue.then(
    () => rasterOne(url),
    () => rasterOne(url)
  ))
  cache.set(url, job)
  job.catch(() => cache.delete(url))
  return job
}
