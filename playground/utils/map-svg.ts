import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import opentype from '@shuding/opentype.js'
import { TILE, leafletZoomToFitMeters } from './map-view'

/** OpenFreeMap MVT → SVG (Leaflet Web Mercator, Liberty-like paints). */
const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const PLANET = 'https://tiles.openfreemap.org/planet'

type Props = Record<string, string | number | boolean>
type Ring = [number, number][]
type Feature = { type: number; props: Props; rings: Ring[] }

let tileTemplate = ''

function selfCheck() {
  const y = latToY(0, 0)
  if (Math.abs(y - TILE / 2) > 1e-6) throw new Error('mercator origin')
}

function lngToX(lng: number, z: number) {
  return ((lng + 180) / 360) * TILE * 2 ** z
}

function latToY(lat: number, z: number) {
  const s = Math.sin((lat * Math.PI) / 180)
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z
}

function metersToPx(lat: number, meters: number, z: number) {
  return (
    meters /
    ((40075016.686 * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** z))
  )
}

function zigzag(n: number) {
  return n % 2 === 0 ? n / 2 : -(n + 1) / 2
}

function readVarint(buf: Uint8Array, i: number): [number, number] {
  let x = 0
  let s = 0
  while (i < buf.length) {
    const b = buf[i++]
    x += (b & 127) * 2 ** s
    if (b < 128) return [x, i]
    s += 7
  }
  return [x, i]
}

function readKey(buf: Uint8Array, i: number): [number, number, number] {
  const [k, j] = readVarint(buf, i)
  return [k >> 3, k & 7, j]
}

function skip(buf: Uint8Array, wt: number, i: number) {
  if (wt === 0) return readVarint(buf, i)[1]
  if (wt === 1) return i + 8
  if (wt === 5) return i + 4
  const [n, j] = readVarint(buf, i)
  return j + n
}

function utf8(buf: Uint8Array, i: number, n: number) {
  return new TextDecoder().decode(buf.subarray(i, i + n))
}

function readPacked(buf: Uint8Array, start: number, end: number) {
  const out: number[] = []
  let i = start
  while (i < end) {
    const [v, j] = readVarint(buf, i)
    out.push(v)
    i = j
  }
  return out
}

function readValue(
  buf: Uint8Array,
  start: number,
  end: number
): string | number | boolean {
  let i = start
  const out: string | number | boolean = ''
  while (i < end) {
    const [f, wt, j] = readKey(buf, i)
    if (wt === 2 && f === 1) {
      const [n, k] = readVarint(buf, j)
      return utf8(buf, k, n)
    }
    if (wt === 5 && f === 2) {
      return new DataView(buf.buffer, buf.byteOffset + j, 4).getFloat32(0, true)
    }
    if (wt === 1 && f === 3) {
      return new DataView(buf.buffer, buf.byteOffset + j, 8).getFloat64(0, true)
    }
    if (wt === 0 && f === 4) return readVarint(buf, j)[0]
    if (wt === 0 && f === 5) return readVarint(buf, j)[0]
    if (wt === 0 && f === 6) return zigzag(readVarint(buf, j)[0])
    if (wt === 0 && f === 7) return readVarint(buf, j)[0] !== 0
    i = skip(buf, wt, j)
  }
  return out
}

function decodeGeom(geom: number[]): Ring[] {
  let i = 0
  let x = 0
  let y = 0
  const rings: Ring[] = []
  let ring: Ring = []
  while (i < geom.length) {
    const cmd = geom[i++]
    const id = cmd & 7
    const count = cmd >> 3
    if (id === 1 || id === 2) {
      for (let n = 0; n < count; n++) {
        x += zigzag(geom[i++])
        y += zigzag(geom[i++])
        if (id === 1) {
          if (ring.length) rings.push(ring)
          ring = [[x, y]]
        } else ring.push([x, y])
      }
    } else if (id === 7 && ring.length) {
      ring.push(ring[0])
    }
  }
  if (ring.length) rings.push(ring)
  return rings
}

function parseLayer(buf: Uint8Array, start: number, end: number) {
  let i = start
  let name = ''
  let extent = 4096
  const keys: string[] = []
  const values: (string | number | boolean)[] = []
  const features: Feature[] = []
  const raw: { tags: number[]; type: number; geom: number[] }[] = []
  while (i < end) {
    const [f, wt, j] = readKey(buf, i)
    if (wt === 2 && f === 1) {
      const [n, k] = readVarint(buf, j)
      name = utf8(buf, k, n)
      i = k + n
    } else if (wt === 2 && f === 2) {
      const [n, k] = readVarint(buf, j)
      let tags: number[] = []
      let type = 0
      let geom: number[] = []
      let p = k
      const q = k + n
      while (p < q) {
        const [ff, w, r] = readKey(buf, p)
        if (w === 2 && ff === 2) {
          const [m, s] = readVarint(buf, r)
          tags = readPacked(buf, s, s + m)
          p = s + m
        } else if (w === 0 && ff === 3) {
          const [v, s] = readVarint(buf, r)
          type = v
          p = s
        } else if (w === 2 && ff === 4) {
          const [m, s] = readVarint(buf, r)
          geom = readPacked(buf, s, s + m)
          p = s + m
        } else p = skip(buf, w, r)
      }
      raw.push({ tags, type, geom })
      i = q
    } else if (wt === 2 && f === 3) {
      const [n, k] = readVarint(buf, j)
      keys.push(utf8(buf, k, n))
      i = k + n
    } else if (wt === 2 && f === 4) {
      const [n, k] = readVarint(buf, j)
      values.push(readValue(buf, k, k + n))
      i = k + n
    } else if (wt === 0 && f === 5) {
      const [v, k] = readVarint(buf, j)
      extent = v
      i = k
    } else i = skip(buf, wt, j)
  }
  for (const feat of raw) {
    const props: Props = {}
    for (let t = 0; t + 1 < feat.tags.length; t += 2) {
      props[keys[feat.tags[t]]!] = values[feat.tags[t + 1]]!
    }
    features.push({ type: feat.type, props, rings: decodeGeom(feat.geom) })
  }
  return { name, extent, features }
}

function parseTile(buf: Uint8Array) {
  const layers: ReturnType<typeof parseLayer>[] = []
  let i = 0
  while (i < buf.length) {
    const [f, wt, j] = readKey(buf, i)
    if (wt === 2 && f === 3) {
      const [n, k] = readVarint(buf, j)
      layers.push(parseLayer(buf, k, k + n))
      i = k + n
    } else i = skip(buf, wt, j)
  }
  return layers
}

async function gunzip(buf: Uint8Array) {
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf
  const { gunzipSync } = await import('fflate')
  return gunzipSync(buf)
}

async function planetUrl() {
  if (tileTemplate) return tileTemplate
  const res = await fetch(PLANET)
  const json = (await res.json()) as { tiles: string[] }
  tileTemplate = json.tiles[0]
  return tileTemplate
}

const tileCache = new Map<string, ReturnType<typeof parseLayer>[]>()

async function loadTile(z: number, x: number, y: number) {
  const key = `${z}/${x}/${y}`
  const hit = tileCache.get(key)
  if (hit) return hit
  const n = 2 ** z
  if (x < 0 || y < 0 || x >= n || y >= n) return []
  const tmpl = await planetUrl()
  const url = tmpl
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
  const res = await fetch(url)
  if (!res.ok) return []
  const layers = parseTile(
    await gunzip(new Uint8Array(await res.arrayBuffer()))
  )
  tileCache.set(key, layers)
  return layers
}

function distToSeg(
  p: [number, number],
  ax: number,
  ay: number,
  bx: number,
  by: number
) {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  if (!l2) return Math.hypot(p[0] - ax, p[1] - ay)
  let t = ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(p[0] - (ax + t * dx), p[1] - (ay + t * dy))
}

function rdp(pts: [number, number][], eps: number): [number, number][] {
  if (pts.length <= 3) return pts
  const closed =
    pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]
  const inner = closed ? pts.slice(0, -1) : pts
  const rec = (a: number, b: number): [number, number][] => {
    let max = 0
    let idx = -1
    const ax = inner[a][0]
    const ay = inner[a][1]
    const bx = inner[b][0]
    const by = inner[b][1]
    for (let i = a + 1; i < b; i++) {
      const d = distToSeg(inner[i], ax, ay, bx, by)
      if (d > max) {
        max = d
        idx = i
      }
    }
    if (max > eps && idx >= 0) {
      const left = rec(a, idx)
      const right = rec(idx, b)
      return left.concat(right.slice(1))
    }
    return [inner[a], inner[b]]
  }
  const out = rec(0, inner.length - 1)
  if (closed) out.push([out[0][0], out[0][1]])
  return out
}

function pathFrom(
  rings: Ring[],
  extent: number,
  ox: number,
  oy: number,
  viewW: number,
  viewH: number,
  tilePx: number,
  close: boolean,
  eps: number
) {
  const k = tilePx / extent
  let d = ''
  for (const ring of rings) {
    const pts: [number, number][] = []
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of ring) {
      const x = p[0] * k + ox
      const y = p[1] * k + oy
      pts.push([x, y])
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    if (maxX < -12 || maxY < -12 || minX > viewW + 12 || minY > viewH + 12)
      continue
    let simp = rdp(pts, eps)
    if (!close && simp.length > 64) {
      const step = (simp.length - 1) / 63
      const capped: [number, number][] = []
      for (let i = 0; i < 64; i++) capped.push(simp[Math.round(i * step)])
      simp = capped
    }
    if (simp.length < 2) continue
    let last = ''
    for (let i = 0; i < simp.length; i++) {
      const p = simp[i][0].toFixed(2) + ' ' + simp[i][1].toFixed(2)
      if (p === last) continue
      last = p
      d += (i ? 'L' : 'M') + p
    }
    if (close) d += 'Z'
  }
  return d.length > 8 ? d : ''
}

function keepRoad(cls: string, zoom: number) {
  if (cls === 'motorway' || cls === 'trunk') return zoom >= 5
  if (cls === 'primary') return zoom >= 6
  if (cls === 'secondary' || cls === 'tertiary') return zoom >= 8
  if (cls === 'minor' || cls === 'street' || cls === 'street_limited')
    return zoom >= 12
  if (cls === 'path' || cls === 'pedestrian') return zoom >= 13
  if (cls === 'service' || cls === 'track') return zoom >= 15
  if (cls === 'rail' || cls === 'transit') return zoom >= 13
  return false
}

function zlin(z: number, a: number, wa: number, b: number, wb: number) {
  const t = Math.max(0, Math.min(1, (z - a) / (b - a)))
  return wa + (wb - wa) * t
}

function roadPaint(cls: string, zoom: number) {
  if (cls === 'motorway')
    return {
      stroke: '#fc8',
      width: zlin(zoom, 5, 0.4, 14, 1.6),
      casing: '#e9ac77',
      caseW: 0.35,
    }
  if (cls === 'trunk' || cls === 'primary')
    return {
      stroke: '#fea',
      width: zlin(zoom, 6, 0.35, 14, 1.4),
      casing: '#e9ac77',
      caseW: 0.3,
    }
  if (cls === 'secondary' || cls === 'tertiary')
    return {
      stroke: '#fea',
      width: zlin(zoom, 8, 0.3, 14, 1.1),
      casing: zoom >= 10 ? '#e9ac77' : undefined,
      caseW: 0.25,
    }
  if (cls === 'path' || cls === 'pedestrian')
    return { stroke: '#fff', width: 0.5, dash: '1 0.7' }
  if (cls === 'rail' || cls === 'transit') return { stroke: '#bbb', width: 0.4 }
  if (cls === 'minor' || cls === 'street' || cls === 'street_limited')
    return {
      stroke: '#fff',
      width: zlin(zoom, 12, 0.4, 14, 0.9),
      casing: zoom >= 12 ? '#cfcdca' : undefined,
      caseW: 0.25,
    }
  return { stroke: '#fff', width: 0.45 }
}

function fillPaint(layer: string, props: Props) {
  if (layer === 'water') return { fill: 'rgb(158,189,255)' }
  if (layer === 'park') return { fill: '#d8e8c8', opacity: 0.7 }
  if (layer === 'landcover') {
    if (props.class === 'wood') return { fill: 'hsla(98,61%,72%,0.7)' }
    if (props.class === 'grass') return { fill: 'rgba(176,213,154,0.3)' }
    if (props.class === 'sand') return { fill: 'rgb(247,239,195)' }
    if (props.class === 'ice') return { fill: 'rgba(224,236,236,0.8)' }
  }
  if (layer === 'landuse') {
    if (props.class === 'residential')
      return { fill: 'hsla(35,57%,88%,0.7)', opacity: 0.7 }
    if (props.class === 'hospital') return { fill: '#fde' }
    if (props.class === 'school') return { fill: 'rgb(236,238,204)' }
    if (props.class === 'cemetery') return { fill: 'hsl(75,37%,81%)' }
    if (props.class === 'pitch' || props.class === 'track')
      return { fill: '#DEE3CD' }
  }
  if (layer === 'building')
    return { fill: 'hsl(35,8%,85%)', stroke: 'hsl(35,6%,79%)' }
  return null
}

function xml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function ringArea(ring: Ring) {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
  }
  return a
}

/** MVT: first ring is outer; same winding = new outer; opposite = hole. */
function polygonGroups(rings: Ring[]) {
  const groups: Ring[][] = []
  let cur: Ring[] = []
  let outerSign = 0
  for (const ring of rings) {
    if (ring.length < 3) continue
    const sign = ringArea(ring) >= 0 ? 1 : -1
    if (!cur.length) {
      cur = [ring]
      outerSign = sign
    } else if (sign !== outerSign) {
      cur.push(ring)
    } else {
      groups.push(cur)
      cur = [ring]
    }
  }
  if (cur.length) groups.push(cur)
  return groups
}

function placeName(props: Props) {
  const v =
    props.name_en || props['name:en'] || props.name || props['name:latin']
  return typeof v === 'string' ? v : ''
}

function placeRank(cls: string) {
  if (cls === 'city') return 0
  if (cls === 'town') return 1
  if (cls === 'village') return 2
  if (cls === 'suburb' || cls === 'neighbourhood' || cls === 'quarter') return 3
  if (cls === 'hamlet' || cls === 'island' || cls === 'isolated_dwelling')
    return 4
  return 9
}

function keepPlace(cls: string, z: number) {
  const ml = z - 1
  if (cls === 'city') return ml >= 3
  if (cls === 'town') return ml >= 6
  if (cls === 'village') return ml >= 9
  if (
    cls === 'suburb' ||
    cls === 'neighbourhood' ||
    cls === 'quarter' ||
    cls === 'hamlet' ||
    cls === 'island' ||
    cls === 'isolated_dwelling'
  )
    return ml >= 8
  return false
}

function lerpStops(z: number, stops: [number, number][], base = 1) {
  if (z <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    const [z0, a] = stops[i - 1]
    const [z1, b] = stops[i]
    if (z > z1) continue
    const t =
      base === 1
        ? (z - z0) / (z1 - z0)
        : (base ** (z - z0) - 1) / (base ** (z1 - z0) - 1)
    return a + t * (b - a)
  }
  return stops[stops.length - 1][1]
}

function labelSize(cls: string, ml: number) {
  if (cls === 'city')
    return lerpStops(
      ml,
      [
        [4, 11],
        [7, 13],
        [11, 18],
      ],
      1.2
    )
  if (cls === 'town')
    return lerpStops(
      ml,
      [
        [7, 12],
        [11, 14],
      ],
      1.2
    )
  if (cls === 'village')
    return lerpStops(
      ml,
      [
        [7, 10],
        [11, 12],
      ],
      1.2
    )
  return lerpStops(ml, [
    [8, 9],
    [12, 10],
  ])
}

function labelOther(cls: string) {
  return (
    cls === 'suburb' ||
    cls === 'neighbourhood' ||
    cls === 'quarter' ||
    cls === 'hamlet' ||
    cls === 'island' ||
    cls === 'isolated_dwelling'
  )
}

function pointPx(
  rings: Ring[],
  extent: number,
  ox: number,
  oy: number,
  tilePx: number
) {
  const p = rings[0]?.[0]
  if (!p) return null
  const k = tilePx / extent
  return [p[0] * k + ox, p[1] * k + oy] as [number, number]
}

type PlaceLabel = {
  name: string
  x: number
  y: number
  rank: number
  cls: string
}

let labelFont: opentype.Font | undefined

function loadLabelFont() {
  if (labelFont) return labelFont
  const files = [
    join(process.cwd(), 'test', 'assets', 'Roboto-Regular.ttf'),
    join(process.cwd(), '..', 'test', 'assets', 'Roboto-Regular.ttf'),
    join(process.cwd(), 'playground', 'public', 'geist-700-normal.ttf'),
    join(process.cwd(), 'public', 'geist-700-normal.ttf'),
  ]
  const file = files.find((f) => existsSync(f))
  if (!file) return undefined
  try {
    const buf = readFileSync(file)
    labelFont = opentype.parse(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    )
    return labelFont
  } catch {
    return undefined
  }
}

function paintLabels(raw: PlaceLabel[], w: number, h: number, z: number) {
  const ml = z - 1
  const font = loadLabelFont()
  const seen = new Set<string>()
  const sorted = raw
    .slice()
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
  type Box = PlaceLabel & { size: number; text: string; tw: number; th: number }
  const kept: Box[] = []
  const pad = 4
  for (const L of sorted) {
    if (L.x < pad || L.y < pad || L.x > w - pad || L.y > h - pad) continue
    const key = L.name.toLowerCase()
    if (seen.has(key)) continue
    const other = labelOther(L.cls)
    const size = labelSize(L.cls, ml)
    const text = other ? L.name.toUpperCase() : L.name
    const tw = font
      ? font.getAdvanceWidth(text, size)
      : text.length * size * 0.55
    const th = size
    const padBox = other ? 16 : 8
    const hit = kept.some((k) => {
      const dx = Math.abs(k.x - L.x)
      const dy = Math.abs(k.y - L.y)
      if (dx < (k.tw + tw) / 2 + padBox && dy < (k.th + th) / 2 + padBox)
        return true
      const min = other || labelOther(k.cls) ? 64 : 36
      return Math.hypot(k.x - L.x, k.y - L.y) < min
    })
    if (hit) continue
    seen.add(key)
    kept.push({ ...L, size, text, tw, th })
  }
  return kept
    .map((L) => {
      const fill =
        L.cls === 'city' || L.cls === 'town' || L.cls === 'village'
          ? '#000'
          : '#333'
      const attr = xml(L.name)
      if (font) {
        const path = font.getPath(
          L.text,
          L.x - L.tw / 2,
          L.y + L.size * 0.35,
          L.size
        )
        const d = path.toPathData(2)
        const italic = labelOther(L.cls)
          ? ` transform="translate(${L.x.toFixed(1)} ${L.y.toFixed(
              1
            )}) skewX(-12) translate(${(-L.x).toFixed(1)} ${(-L.y).toFixed(
              1
            )})"`
          : ''
        return `<g data-label="${attr}"${italic}><path d="${d}" fill="none" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><path d="${d}" fill="${fill}"/></g>`
      }
      const extra = labelOther(L.cls)
        ? ' font-style="italic" letter-spacing="0.1em"'
        : ''
      return `<text x="${L.x.toFixed(1)}" y="${L.y.toFixed(
        1
      )}" text-anchor="middle" font-size="${L.size.toFixed(
        1
      )}" fill="${fill}" stroke="#fff" stroke-width="1" paint-order="stroke fill"${extra}>${xml(
        L.text
      )}</text>`
    })
    .join('')
}

type GeoFeature = {
  type: 'Feature'
  geometry: { type: string; coordinates: unknown }
  properties?: { radius?: number; subType?: string; color?: string } | null
}
type Geo = { type: 'FeatureCollection'; features: GeoFeature[] } | GeoFeature

function circlePath(
  lng: number,
  lat: number,
  meters: number,
  z: number,
  ox: number,
  oy: number
) {
  const cx = lngToX(lng, z) - ox
  const cy = latToY(lat, z) - oy
  const rx = metersToPx(lat, meters, z)
  const ry = rx
  let d = ''
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2
    const x = (cx + Math.cos(a) * rx).toFixed(1)
    const y = (cy + Math.sin(a) * ry).toFixed(1)
    d += (i ? 'L' : 'M') + x + ' ' + y
  }
  return d + 'Z'
}

function featuresOf(geo: Geo | undefined) {
  if (!geo) return [] as GeoFeature[]
  return geo.type === 'FeatureCollection'
    ? geo.features
    : geo.type === 'Feature'
    ? [geo]
    : []
}

function circlesOf(geo: Geo | undefined) {
  const out: { lng: number; lat: number; meters: number; color?: string }[] = []
  for (const f of featuresOf(geo)) {
    if (!f || f.type !== 'Feature') continue
    const g = f.geometry
    const props = f.properties || {}
    if (
      g &&
      g.type === 'Point' &&
      (props.subType === 'Circle' || props.radius) &&
      typeof props.radius === 'number'
    ) {
      const [lng, lat] = g.coordinates as [number, number]
      out.push({ lng, lat, meters: props.radius, color: props.color })
    }
  }
  return out
}

/** Zoom so the largest circle sits inside the map, with margin. */
export function zoomToFitCircle(
  lat: number,
  meters: number,
  width: number,
  height: number
) {
  return leafletZoomToFitMeters(lat, meters, width, height)
}

function geoPaths(
  circles: { lng: number; lat: number; meters: number; color?: string }[],
  z: number,
  ox: number,
  oy: number,
  color: string
) {
  let out = ''
  for (const c of circles) {
    const fill = xml(c.color || color)
    const d = circlePath(c.lng, c.lat, c.meters, z, ox, oy)
    out += `<path d="${d}" fill="${fill}" fill-opacity="0.22" stroke="${fill}" stroke-width="2"/>`
  }
  return out
}

export type MapQuery = {
  lat: number
  lng: number
  zoom: number
  width: number
  height: number
  color: string
  geojson?: Geo
  label?: string
  /** When false, omit painted labels so the host can draw real text. */
  rasterLabels?: boolean
}

export async function renderMapSvg(q: MapQuery) {
  selfCheck()
  const circles = circlesOf(q.geojson)
  let z = Math.max(0, Math.min(22, q.zoom))
  if (circles.length) {
    z = Math.min(
      ...circles.map((c) => zoomToFitCircle(c.lat, c.meters, q.width, q.height))
    )
  }
  const cx = lngToX(q.lng, z)
  const cy = latToY(q.lat, z)
  const ox = cx - q.width / 2
  const oy = cy - q.height / 2
  const zFetch = Math.min(14, Math.floor(z) + 1)
  const tilePx = TILE * 2 ** (z - zFetch)
  const x0 = Math.floor(ox / tilePx)
  const y0 = Math.floor(oy / tilePx)
  const x1 = Math.floor((ox + q.width) / tilePx)
  const y1 = Math.floor((oy + q.height) / tilePx)
  const fills: string[] = []
  const waterFills: string[] = []
  const casings: string[] = []
  const lines: string[] = []
  const places: PlaceLabel[] = []
  const tiles: Promise<void>[] = []
  const polyDs = (
    rings: Ring[],
    extent: number,
    dx: number,
    dy: number,
    eps: number
  ) =>
    polygonGroups(rings)
      .map((g) =>
        pathFrom(g, extent, dx, dy, q.width, q.height, tilePx, true, eps)
      )
      .filter(Boolean)
  const line = (
    rings: Ring[],
    extent: number,
    dx: number,
    dy: number,
    eps: number
  ) => pathFrom(rings, extent, dx, dy, q.width, q.height, tilePx, false, eps)
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const dx = tx * tilePx - ox
      const dy = ty * tilePx - oy
      tiles.push(
        loadTile(zFetch, tx, ty).then((layers) => {
          const by = Object.fromEntries(layers.map((l) => [l.name, l]))
          const fillLayers = ['landcover', 'landuse', 'park']
          if (z >= 13) fillLayers.push('building')
          for (const name of fillLayers) {
            const layer = by[name]
            if (!layer) continue
            for (const feat of layer.features) {
              if (feat.type !== 3) continue
              if (
                name === 'landuse' &&
                feat.props.class === 'residential' &&
                z >= 13
              )
                continue
              const paint = fillPaint(name, feat.props)
              if (!paint) continue
              const op =
                paint.opacity != null ? ` fill-opacity="${paint.opacity}"` : ''
              const st = paint.stroke
                ? ` stroke="${paint.stroke}" stroke-width="0.25"`
                : ''
              const eps = name === 'building' ? 0.08 : 0.3
              for (const d of polyDs(feat.rings, layer.extent, dx, dy, eps)) {
                fills.push(
                  `<path d="${d}" fill="${paint.fill}" fill-rule="nonzero"${op}${st}/>`
                )
              }
            }
          }
          const water = by.water
          if (water) {
            for (const feat of water.features) {
              if (feat.type !== 3) continue
              if (feat.props.brunnel === 'tunnel') continue
              for (const d of polyDs(feat.rings, water.extent, dx, dy, 0.04)) {
                waterFills.push(
                  `<path d="${d}" fill="rgb(158,189,255)" fill-rule="nonzero"/>`
                )
              }
            }
          }
          const waterway = by.waterway
          if (waterway) {
            for (const feat of waterway.features) {
              if (feat.type !== 2) continue
              if (z >= 12 && feat.props.class !== 'river') continue
              const d = line(feat.rings, waterway.extent, dx, dy, 0.3)
              if (d)
                lines.push(
                  `<path d="${d}" fill="none" stroke="#a0c8f0" stroke-width="${
                    feat.props.class === 'river' ? 1.1 : 0.6
                  }" stroke-linecap="round"/>`
                )
            }
          }
          const roads = by.transportation
          if (roads) {
            for (const feat of roads.features) {
              if (feat.type !== 2) continue
              const cls = String(feat.props.class || '')
              if (!keepRoad(cls, z)) continue
              const d = line(feat.rings, roads.extent, dx, dy, 0.28)
              if (!d) continue
              const p = roadPaint(cls, z)
              const dash = p.dash ? ` stroke-dasharray="${p.dash}"` : ''
              if (p.casing)
                casings.push(
                  `<path d="${d}" fill="none" stroke="${
                    p.casing
                  }" stroke-width="${
                    p.width + (p.caseW || 0.5)
                  }" stroke-linecap="round" stroke-linejoin="round"/>`
                )
              lines.push(
                `<path d="${d}" fill="none" stroke="${p.stroke}" stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`
              )
            }
          }
          const place = by.place
          if (place) {
            for (const feat of place.features) {
              if (feat.type !== 1) continue
              const cls = String(feat.props.class || '')
              if (!keepPlace(cls, z)) continue
              const name = placeName(feat.props)
              if (!name) continue
              const pt = pointPx(feat.rings, place.extent, dx, dy, tilePx)
              if (!pt) continue
              places.push({
                name,
                x: pt[0],
                y: pt[1],
                rank: placeRank(cls),
                cls,
              })
            }
          }
        })
      )
    }
  }
  await Promise.all(tiles)
  const bakeLabels = q.rasterLabels !== false
  const overlay = geoPaths(circles, z, ox, oy, q.color)
  const labels = bakeLabels ? paintLabels(places, q.width, q.height, z) : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${q.width}" height="${
    q.height
  }" viewBox="0 0 ${q.width} ${q.height}"><rect x="0" y="0" width="${
    q.width
  }" height="${q.height}" fill="#f8f4f0"/>${fills.join('')}${waterFills.join(
    ''
  )}${casings.join('')}${lines.join('')}${overlay}${labels}</svg>`
}

export const LIBERTY_STYLE = STYLE
