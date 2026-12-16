import { buildXMLString } from '../utils.js'
import { createShapeParser } from '../parser/shape.js'

export function genClipPathId(id: string) {
  return `satori_cp-${id}`
}
export function genClipPath(id: string) {
  return `url(#${genClipPathId(id)})`
}

export function buildClipPath(
  v: {
    left: number
    top: number
    width: number
    height: number
    path: string
    matrix: string | undefined
    id: string
    currentClipPath: string | string
    src?: string
  },
  style: Record<string, string | number>,
  inheritedStyle: Record<string, string | number>
) {
  if (style.clipPath === 'none') return ''

  const parser = createShapeParser(v, style, inheritedStyle)
  const clipPath = style.clipPath as string

  let tmp: { type: string; [p: string]: string | number } = { type: '' }

  for (const k of Object.keys(parser)) {
    tmp = parser[k](clipPath)
    if (tmp) break
  }

  if (tmp) {
    const { type, ...rest } = tmp
    return buildXMLString(
      'clipPath',
      {
        id: genClipPathId(v.id),
        'clip-path': v.currentClipPath,
      },
      buildXMLString(type, {
        ...rest,
        // The shape is in the coordinates of the element, which are
        // transformed with it. The transform is on the shape, as renderers
        // like librsvg would also apply one of the clip path to the clip
        // paths of the ancestors.
        transform: `${v.matrix ? v.matrix + ' ' : ''}translate(${v.left}, ${
          v.top
        })`,
      })
    )
  }
  return ''
}

// Elements that only define what other elements reference, and draw nothing.
const DEFINITIONS = new Set([
  'defs',
  'clipPath',
  'mask',
  'filter',
  'linearGradient',
  'radialGradient',
  'pattern',
  'marker',
  'symbol',
])

/** The most groups `nestClipChains()` wraps elements in. */
const MAX_CLIP_WRAPPERS = 20000

/**
 * The clip of an element inside clipping ancestors is chained to theirs with
 * `clip-path` on its `<clipPath>`. librsvg ignores `clip-path` there (and on
 * the shapes inside a `<clipPath>`), so in it descendants were only clipped by
 * their own innermost clip and escaped every ancestor's. Where a chained clip
 * is used, the element is also wrapped in groups clipped by each ancestor's
 * clip: renderers that follow the chain intersect the same clips again, and
 * librsvg gets the right result. Elements with their own `transform` keep the
 * chain alone, since a wrapper would clip in their parent's coordinates.
 */
export function nestClipChains(svg: string): string {
  if (!svg.includes('<clipPath ')) return svg
  const parent = new Map<string, string>()
  for (const m of svg.matchAll(/<clipPath\b([^>]*)>/g)) {
    const id = /\sid="([^"]+)"/.exec(m[1])?.[1]
    const up = /\sclip-path="url\(#([^)"]+)\)"/.exec(m[1])?.[1]
    if (id && up) parent.set(id, up)
  }
  if (!parent.size) return svg

  const chains = new Map<string, string[]>()
  const ancestors = (id: string) => {
    let chain = chains.get(id)
    if (!chain) {
      chain = []
      const seen = new Set<string>()
      for (let p = parent.get(id); p && !seen.has(p); p = parent.get(p)) {
        seen.add(p)
        chain.push(p)
      }
      chains.set(id, chain)
    }
    return chain
  }

  // Shapes side by side under the same chain, like the rects and spans of an
  // element, share one set of wrappers, with the definitions between them,
  // which draw nothing, left inside as they are. Past a budget of wrappers,
  // elements keep the chain alone, which only librsvg doesn't follow.
  let budget = MAX_CLIP_WRAPPERS
  let out = ''
  let last = 0
  let inClip = 0
  // Inside definitions kept in a shared wrapper, nothing is wrapped.
  let kept = 0
  const closers: { close: string; kept: boolean }[] = []
  let shared: { key: string; close: string } | undefined
  const flush = () => {
    if (shared) out += shared.close
    shared = undefined
  }
  const tag = /<(\/?)([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g
  for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
    const [whole, end, name, attrs, selfClosing] = m
    const gap = svg.slice(last, m.index)
    if (gap.trim() && !kept) flush()
    out += gap
    last = m.index + whole.length
    if (end) {
      if (name === 'clipPath') inClip--
      const closer = closers.pop()
      if (closer?.kept) kept--
      else if (!kept) flush()
      out += whole + (closer?.close ?? '')
      continue
    }
    if (kept || (shared && DEFINITIONS.has(name))) {
      out += whole
      if (!selfClosing) {
        if (name === 'clipPath') inClip++
        kept++
        closers.push({ close: '', kept: true })
      }
      continue
    }
    const used =
      !inClip &&
      name !== 'clipPath' &&
      !/\stransform="/.test(attrs) &&
      /\sclip-path="url\(#([^)"]+)\)"/.exec(attrs)?.[1]
    let chain = used ? ancestors(used) : []
    const key = chain.join(' ')
    if (selfClosing && chain.length && shared?.key === key) {
      out += whole
      continue
    }
    flush()
    if (chain.length > budget) chain = []
    budget -= chain.length
    let open = ''
    for (let i = chain.length - 1; i >= 0; i--) {
      open += `<g clip-path="url(#${chain[i]})">`
    }
    const close = '</g>'.repeat(chain.length)
    if (selfClosing) {
      out += open + whole
      if (chain.length) shared = { key, close }
    } else {
      if (name === 'clipPath') inClip++
      out += open + whole
      closers.push({ close, kept: false })
    }
  }
  flush()
  return out + svg.slice(last)
}
