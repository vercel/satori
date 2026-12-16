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

  const ancestors = (id: string) => {
    const chain: string[] = []
    for (let p = parent.get(id); p && !chain.includes(p); p = parent.get(p)) {
      chain.push(p)
    }
    return chain
  }

  let out = ''
  let last = 0
  let inClip = 0
  const closers: string[] = []
  const tag = /<(\/?)([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g
  for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
    const [whole, end, name, attrs, selfClosing] = m
    out += svg.slice(last, m.index)
    last = m.index + whole.length
    if (end) {
      if (name === 'clipPath') inClip--
      out += whole + (closers.pop() ?? '')
      continue
    }
    let open = ''
    let close = ''
    const used =
      !inClip &&
      name !== 'clipPath' &&
      !/\stransform="/.test(attrs) &&
      /\sclip-path="url\(#([^)"]+)\)"/.exec(attrs)?.[1]
    if (used) {
      const chain = ancestors(used)
      for (let i = chain.length - 1; i >= 0; i--) {
        open += `<g clip-path="url(#${chain[i]})">`
      }
      close = '</g>'.repeat(chain.length)
    }
    if (selfClosing) {
      out += open + whole + close
    } else {
      if (name === 'clipPath') inClip++
      out += open + whole
      closers.push(close)
    }
  }
  return out + svg.slice(last)
}
