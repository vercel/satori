import type { BackdropFilter } from '../parser/backdrop-filter.js'
import { buildXMLString } from '../utils.js'

export function backdropFilter({
  id,
  left,
  top,
  width,
  height,
  path,
  type,
  matrix,
  currentClipPath,
  mask,
  filters,
}: {
  id: string
  left: number
  top: number
  width: number
  height: number
  path: string
  type: 'rect' | 'path'
  matrix: string | undefined
  currentClipPath: string | undefined
  mask: string | undefined
  filters: BackdropFilter[]
}) {
  if (!filters.length) return ['', ''] as const

  const filterId = `satori_bf-${id}`
  const clipId = `satori_bfc-${id}`
  const expansion = getExpansion(filters)

  // The filter runs on a copy of what's drawn behind the element, in the
  // image's coordinates (see `resolveBackdrops()`), so its region is the
  // bounding box of the transformed element, with what the filter reads
  // around it.
  const box = transformedBox({ x: left, y: top, width, height }, matrix)
  const scale = Math.max(Math.hypot(box.a, box.b), Math.hypot(box.c, box.d))
  const x0 = box.x - expansion.left * scale
  const y0 = box.y - expansion.top * scale
  const x1 = box.x + box.width + expansion.right * scale
  const y1 = box.y + box.height + expansion.bottom * scale
  const placement: FilterPlacement = {
    region: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
  }
  let input = 'SourceGraphic'
  let primitives = ''
  filters.forEach((filter, index) => {
    const result = `${filterId}-${index}`
    primitives += buildFilterPrimitive(filter, input, result, true, placement)
    input = result
  })

  const definitions =
    buildXMLString(
      'filter',
      {
        id: filterId,
        x: x0,
        y: y0,
        width: x1 - x0,
        height: y1 - y0,
        filterUnits: 'userSpaceOnUse',
        'color-interpolation-filters': 'sRGB',
      },
      primitives
    ) +
    buildXMLString(
      'clipPath',
      {
        id: clipId,
        'clip-path': currentClipPath,
      },
      buildXMLString(type, {
        x: left,
        y: top,
        width,
        height,
        d: path || undefined,
        transform: matrix || undefined,
      })
    )

  // A placeholder, replaced by the backdrop once everything is drawn, with the
  // region it reads.
  const shape = buildXMLString(
    'g',
    {
      [BACKDROP]: [x0, y0, x1, y1].map((v) => Math.round(v)).join(' '),
      filter: `url(#${filterId})`,
      'clip-path': `url(#${clipId})`,
      mask,
    },
    ''
  )

  return [definitions, shape] as const
}

const BACKDROP = 'data-satori-backdrop'
const RESOLVED = 'data-satori-backdrop-region'
// What a resolved backdrop costs to draw, in backdrops, while resolving.
const COST = 'data-satori-backdrop-cost'

/** The most backdrops of an image. */
const MAX_BACKDROPS = 64
/** The most backdrops that drawing one backdrop draws, itself included. */
const MAX_BACKDROP_COST = 64
/** The most elements that the backdrops of an image draw again in all. */
const MAX_BACKDROP_USES = 20000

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

const TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g

/**
 * Fills in the backdrops of `backdrop-filter`. SVG has no portable way to
 * read what's already drawn (`BackgroundImage` works in few renderers), so
 * each backdrop draws again what's drawn before it in its backdrop root,
 * filtered and clipped to the element. The backdrop root is the image, or the
 * closest group with a filter, opacity, a mask image or blending around the
 * element. https://drafts.fxtf.org/filter-effects-2/#BackdropRoot
 *
 * The elements drawn before get an `id`, and the backdrop draws them with
 * `<use>`, so the image doesn't grow with each backdrop. Shapes carry their
 * own transforms, so they're drawn in place, inside the same groups as the
 * backdrop. Earlier backdrops that don't overlap the region it reads are left
 * out, so that each doesn't draw all the others again.
 *
 * Backdrops that read nothing of the image, given its size, are left out:
 * they draw nothing, and librsvg fails to render an image with a filter that
 * has an `feImage` and a region entirely outside of it.
 */
export function resolveBackdrops(
  svg: string,
  image?: { width: number; height: number }
) {
  if (!svg.includes(BACKDROP)) return svg
  const marker = new RegExp(`<g ${BACKDROP}="([^"]*)"([^>]*?)(?:/>|></g>)`, 'g')
  const resolvedRegion = new RegExp(`\\s${RESOLVED}="([^"]*)"`)
  const costs = new RegExp(`\\s${COST}="(\\d+)"`, 'g')
  let count = 0
  let resolvedCount = 0
  let totalUses = 0
  let match: RegExpExecArray | null
  while ((match = marker.exec(svg))) {
    const [text, region, attributes] = match
    const [x0, y0, x1, y1] = region.split(' ').map(Number)
    const overlaps = (other: string) => {
      const [a0, b0, a1, b1] = other.split(' ').map(Number)
      return a0 < x1 && a1 > x0 && b0 < y1 && b1 > y0
    }

    if (
      (image && !(x0 < image.width && x1 > 0 && y0 < image.height && y1 > 0)) ||
      resolvedCount >= MAX_BACKDROPS
    ) {
      svg = svg.slice(0, match.index) + svg.slice(match.index + text.length)
      marker.lastIndex = match.index
      continue
    }

    // Elements that need an `id`, by position. Each backdrop drawn again
    // draws the backdrops it reads again too, so what an element costs to
    // draw is counted, and elements that would take a backdrop over the
    // budget are left out of it.
    const ids: [number, string][] = []
    let uses = ''
    let cost = 1
    for (const element of getElementsBehind(svg, match.index)) {
      if (DEFINITIONS.has(element.name)) continue
      const resolved = resolvedRegion.exec(element.attributes)
      if (resolved && !overlaps(resolved[1])) continue
      let elementCost = 0
      for (const [, n] of svg
        .slice(element.start, element.end)
        .matchAll(costs)) {
        elementCost += Number(n)
      }
      if (cost + elementCost > MAX_BACKDROP_COST) continue
      if (totalUses >= MAX_BACKDROP_USES) break
      cost += elementCost
      totalUses++
      let id = /\sid="([^"]*)"/.exec(element.attributes)?.[1]
      if (!id) {
        id = `satori_bd-${count++}`
        ids.push([element.nameEnd, id])
      }
      uses += `<use href="#${id}"/>`
    }
    resolvedCount++
    // From the last one, so that the positions of the others don't move.
    let head = svg.slice(0, match.index)
    for (const [position, id] of ids.reverse()) {
      head = head.slice(0, position) + ` id="${id}"` + head.slice(position)
    }
    const group = uses
      ? `<g ${RESOLVED}="${region}" ${COST}="${cost}"${attributes}>${uses}</g>`
      : ''
    svg = head + group + svg.slice(match.index + text.length)
    marker.lastIndex = head.length + group.length
  }
  return svg.replace(costs, '')
}

function isBackdropRoot(attributes: string) {
  return (
    /\sfilter="/.test(attributes) ||
    /\sopacity="/.test(attributes) ||
    /\smask="url\(#satori_mi-/.test(attributes) ||
    /mix-blend-mode|isolation:isolate/.test(attributes)
  )
}

/**
 * The elements drawn before the backdrop at `end`, from the start of its
 * backdrop root: the children of each group it's in, before the next one.
 */
function getElementsBehind(svg: string, end: number) {
  // The elements that are open at the backdrop, from the outermost.
  const open: { start: number; contentStart: number; attributes: string }[] = []
  const tags = new RegExp(TAG.source, 'g')
  let tag: RegExpExecArray | null
  while ((tag = tags.exec(svg)) && tag.index < end) {
    if (tag[4]) continue
    if (tag[1]) open.pop()
    else
      open.push({
        start: tag.index,
        contentStart: tag.index + tag[0].length,
        attributes: tag[3],
      })
  }
  // `svg` is the content of the image, so without such a group, the image is
  // the backdrop root.
  let root = -1
  for (let i = open.length - 1; i >= 0; i--) {
    if (isBackdropRoot(open[i].attributes)) {
      root = i
      break
    }
  }

  const elements: {
    name: string
    attributes: string
    nameEnd: number
    start: number
    end: number
  }[] = []
  for (let i = root; i < open.length; i++) {
    const start = i < 0 ? 0 : open[i].contentStart
    const stop = i + 1 < open.length ? open[i + 1].start : end
    let depth = 0
    tags.lastIndex = start
    while ((tag = tags.exec(svg)) && tag.index < stop) {
      const [whole, closing, name, attributes, selfClosing] = tag
      const tagEnd = tag.index + whole.length
      if (closing) {
        depth--
        if (depth === 0) elements[elements.length - 1].end = tagEnd
        continue
      }
      if (depth === 0) {
        elements.push({
          name,
          attributes,
          nameEnd: tag.index + 1 + name.length,
          start: tag.index,
          end: tagEnd,
        })
      }
      if (!selfClosing) depth++
    }
  }
  return elements
}

/**
 * The SVG filter primitives of a filter function. The shadow of `drop-shadow()`
 * is cast by the input, or by the part of it inside the source graphic with
 * `clipToSource`, for backdrops.
 */
/** A rectangle in the image's coordinates. */
export interface FilterArea {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The bounding box of a box transformed by an SVG `matrix(…)`, if any, with
 * the matrix's linear part.
 */
export function transformedBox(box: FilterArea, matrix: string | undefined) {
  const values = matrix?.match(/-?[\d.]+(?:e[-+]?\d+)?/g)?.map(Number)
  const [a, b, c, d, e, f] =
    values && values.length === 6 ? values : [1, 0, 0, 1, 0, 0]
  const corners = [
    [box.x, box.y],
    [box.x + box.width, box.y],
    [box.x, box.y + box.height],
    [box.x + box.width, box.y + box.height],
  ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f])
  const xs = corners.map(([x]) => x)
  const ys = corners.map(([, y]) => y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
    a,
    b,
    c,
    d,
  }
}

/**
 * Where a filter runs: its region, and the box of the element it's on, which
 * Satori filter functions that draw images (gradients, screens) need, since
 * those are drawn in the image's coordinates rather than tiled from pixels.
 */
export interface FilterPlacement {
  region: FilterArea
  box: FilterArea
}

export function buildFilterPrimitive(
  filter: BackdropFilter,
  input: string,
  result: string,
  clipToSource = true,
  placement?: FilterPlacement
) {
  if (filter.type === 'blur') {
    return buildXMLString('feGaussianBlur', {
      in: input,
      stdDeviation:
        filter.y === undefined ? filter.value : `${filter.value} ${filter.y}`,
      result,
    })
  }

  const satori = buildSatoriPrimitives(filter, input, result, placement)
  if (satori !== undefined) return satori

  if (filter.type === 'hue-rotate') {
    return buildXMLString('feColorMatrix', {
      in: input,
      type: 'hueRotate',
      values: filter.value,
      result,
    })
  }

  if (filter.type === 'saturate' || filter.type === 'grayscale') {
    return buildXMLString('feColorMatrix', {
      in: input,
      type: 'saturate',
      values: filter.type === 'grayscale' ? 1 - filter.value : filter.value,
      result,
    })
  }

  if (filter.type === 'sepia') {
    const amount = filter.value
    const inverse = 1 - amount
    return buildXMLString('feColorMatrix', {
      in: input,
      type: 'matrix',
      values: [
        inverse + 0.393 * amount,
        0.769 * amount,
        0.189 * amount,
        0,
        0,
        0.349 * amount,
        inverse + 0.686 * amount,
        0.168 * amount,
        0,
        0,
        0.272 * amount,
        0.534 * amount,
        inverse + 0.131 * amount,
        0,
        0,
        0,
        0,
        0,
        1,
        0,
      ].join(' '),
      result,
    })
  }

  if (filter.type === 'drop-shadow') {
    // Built from primitives instead of `feDropShadow`, which resvg draws with
    // the wrong color when `color-interpolation-filters` is `sRGB`.
    const shadowInput = clipToSource ? `${result}-input` : input
    return (
      (clipToSource
        ? buildXMLString('feComposite', {
            in: input,
            in2: 'SourceAlpha',
            operator: 'in',
            result: shadowInput,
          })
        : '') +
      buildXMLString('feFlood', {
        'flood-color': filter.color,
        result: `${result}-flood`,
      }) +
      buildXMLString('feComposite', {
        in: `${result}-flood`,
        in2: shadowInput,
        operator: 'in',
        result: `${result}-shape`,
      }) +
      buildXMLString('feGaussianBlur', {
        in: `${result}-shape`,
        stdDeviation: filter.blurRadius,
        result: `${result}-blur`,
      }) +
      buildXMLString('feOffset', {
        in: `${result}-blur`,
        dx: filter.offsetX,
        dy: filter.offsetY,
        result: `${result}-shadow`,
      }) +
      buildXMLString(
        'feMerge',
        { result },
        buildXMLString('feMergeNode', { in: `${result}-shadow` }) +
          buildXMLString('feMergeNode', { in: shadowInput })
      )
    )
  }

  if (!('value' in filter)) return ''
  const amount = filter.value
  const attributes =
    filter.type === 'brightness'
      ? { slope: amount }
      : filter.type === 'contrast'
      ? { slope: amount, intercept: 0.5 - 0.5 * amount }
      : filter.type === 'invert'
      ? { slope: 1 - 2 * amount, intercept: amount }
      : { slope: amount }
  const channels = filter.type === 'opacity' ? ['A'] : ['R', 'G', 'B']

  return buildXMLString(
    'feComponentTransfer',
    { in: input, result },
    channels
      .map((channel) =>
        buildXMLString(`feFunc${channel}`, {
          type: 'linear',
          ...attributes,
        })
      )
      .join('')
  )
}

const LUMINANCE = [0.2126, 0.7152, 0.0722]

/**
 * A color matrix that writes one weighted sum of R, G and B, plus an offset,
 * into all three color channels, keeping alpha.
 */
function grayMatrix(weights: number[], offset = 0) {
  const row = [...weights, 0, offset].join(' ')
  return `${row} ${row} ${row} 0 0 0 1 0`
}

/** A color matrix that keeps one color channel (0 red, 1 green, 2 blue) and alpha. */
function channelMatrix(channel: number) {
  const rows = [0, 1, 2].map((row) =>
    [0, 1, 2, 3, 4]
      .map((col) => (row === channel && col === channel ? 1 : 0))
      .join(' ')
  )
  return `${rows.join(' ')} 0 0 0 1 0`
}

const round = (value: number, digits = 3) => +value.toFixed(digits)

/**
 * The primitives of a Satori filter function (`--satori-*`, see
 * `SatoriFilter`), or `undefined` for standard functions.
 */
function buildSatoriPrimitives(
  filter: BackdropFilter,
  input: string,
  result: string,
  placement: FilterPlacement = {
    region: { x: 0, y: 0, width: 0, height: 0 },
    box: { x: 0, y: 0, width: 0, height: 0 },
  }
): string | undefined {
  const n = (suffix: string) => `${result}-${suffix}`
  const { region, box } = placement

  switch (filter.type) {
    case 'noise': {
      // Monochrome grain of about `size`, overlaid on the element where it's
      // painted, then mixed in by amount. It averages two layers of fractal
      // noise a golden ratio apart in frequency, so neither's lattice shows
      // as worm-like runs, then subtracts its blur: noise this fine has
      // detail past what pixels hold, which folds back as blotches a few
      // grains wide. The blur is at least 2px, below which renderers blur
      // differently or not at all. Every step is opaque grey (the inverted
      // blur is made opaque again, undoing what it blurs in at the region's
      // edges), so the difference is a sum with positive weights whose alpha
      // stays 1, scaled to a spread of about a quarter. Frequencies aren't
      // simple fractions of a pixel, which would put every pixel on the
      // lattice, where noise is zero.
      const gray = (gain: number, offset: number) =>
        [0, 1, 2]
          .map(() => `${gain} 0 0 0 ${offset}`)
          .concat('0 0 0 0 1')
          .join(' ')
      const gain = 3.25
      const layer = (scale: number, seed: number, name: string) =>
        buildXMLString('feTurbulence', {
          type: 'fractalNoise',
          baseFrequency: round((0.913 * scale) / filter.size, 4),
          numOctaves: 2,
          seed,
          result: n(`${name}-noise`),
        }) +
        buildXMLString('feColorMatrix', {
          in: n(`${name}-noise`),
          type: 'matrix',
          values: gray(1, 0),
          result: n(name),
        })
      return (
        layer(1 / 1.272, filter.seed, 'coarse') +
        layer(1.272, filter.seed + 1000, 'fine') +
        buildXMLString('feComposite', {
          in: n('coarse'),
          in2: n('fine'),
          operator: 'arithmetic',
          k2: 0.5,
          k3: 0.5,
          result: n('gray'),
        }) +
        buildXMLString('feGaussianBlur', {
          in: n('gray'),
          stdDeviation: round(Math.max(2, filter.size)),
          result: n('blur'),
        }) +
        buildXMLString('feColorMatrix', {
          in: n('blur'),
          type: 'matrix',
          values: gray(-1, 1),
          result: n('low'),
        }) +
        buildXMLString('feComposite', {
          in: n('gray'),
          in2: n('low'),
          operator: 'arithmetic',
          k2: gain,
          k3: gain,
          k4: 0.5 - gain,
          result: n('grain'),
        }) +
        buildXMLString('feBlend', {
          in: n('grain'),
          in2: input,
          mode: 'overlay',
          result: n('blend'),
        }) +
        buildXMLString('feComposite', {
          in: n('blend'),
          in2: input,
          operator: 'in',
          result: n('clip'),
        }) +
        buildXMLString('feComposite', {
          in: n('clip'),
          in2: input,
          operator: 'arithmetic',
          k2: filter.amount,
          k3: round(1 - filter.amount, 4),
          result,
        })
      )
    }

    case 'motion-blur': {
      // The average of copies stepped along the line (in user units, so it
      // doesn't change with resolution like a convolution kernel would),
      // smoothed by a blur across the gaps between the steps. Copies are
      // averaged in pairs, level by level, so 8-bit rounding doesn't build up
      // as it would in a running average.
      if (!filter.length)
        return buildXMLString('feOffset', { in: input, result })
      const steps = Math.min(
        32,
        2 ** Math.max(1, Math.ceil(Math.log2(filter.length / 1.5)))
      )
      const radians = (filter.angle * Math.PI) / 180
      const dx = Math.cos(radians)
      const dy = Math.sin(radians)
      let primitives = ''
      let level: string[] = []
      for (let i = 0; i < steps; i++) {
        const t = (i / (steps - 1) - 0.5) * filter.length
        primitives += buildXMLString('feOffset', {
          in: input,
          dx: round(dx * t),
          dy: round(dy * t),
          result: n(`o${i}`),
        })
        level.push(n(`o${i}`))
      }
      for (let depth = 0; level.length > 1; depth++) {
        const next: string[] = []
        for (let i = 0; i < level.length; i += 2) {
          const name = n(`m${depth}-${i / 2}`)
          primitives += buildXMLString('feComposite', {
            in: level[i],
            in2: level[i + 1],
            operator: 'arithmetic',
            k2: 0.5,
            k3: 0.5,
            result: name,
          })
          next.push(name)
        }
        level = next
      }
      const gap = (filter.length / (steps - 1)) * 0.6
      return (
        primitives +
        buildXMLString('feGaussianBlur', {
          in: level[0],
          stdDeviation: `${round(Math.abs(dx) * gap)} ${round(
            Math.abs(dy) * gap
          )}`,
          result,
        })
      )
    }

    case 'gradient-map': {
      // Lightness, then each channel looked up in the gradient's colors.
      const table = (channel: number) =>
        filter.colors.map((color) => round(color[channel] / 255, 4)).join(' ')
      return (
        buildXMLString('feColorMatrix', {
          in: input,
          type: 'matrix',
          values: grayMatrix(LUMINANCE),
          result: n('gray'),
        }) +
        buildXMLString(
          'feComponentTransfer',
          { in: n('gray'), result },
          ['R', 'G', 'B']
            .map((channel, i) =>
              buildXMLString(`feFunc${channel}`, {
                type: 'table',
                tableValues: table(i),
              })
            )
            .join('')
        )
      )
    }

    case 'halftone': {
      // A screen field drawn over the region, highest at the middle of each
      // dot (or line), and ink wherever the element's darkness plus the
      // field exceeds one. The darkness is first remapped so the share of
      // ink equals it, as on a calibrated press.
      // About a pixel of soft edge: the field's slope is about 2.2 / cell
      // for dots and 3.1 / cell for lines.
      const sharpness = round(
        Math.max(2, filter.cell * (filter.shape === 'line' ? 0.32 : 0.45))
      )
      // The field starts at 1 / sharpness instead of 0, so solid black inks
      // everything and white nothing, and the tone carries the half edge
      // that centres each dot's soft edge on its exact outline.
      const floor = 1 / sharpness
      const screen = halftoneScreen(
        filter.cell,
        filter.angle,
        filter.shape,
        floor,
        region
      )
      const base = halftoneTone(filter.shape)
      const tone = base.map((value, i) =>
        i === 0
          ? 0
          : i === base.length - 1
          ? 1
          : round(Math.min(1, (1 - floor) * value + 0.5 / sharpness))
      )
      return (
        onPaper(input, n, n('paper')) +
        buildXMLString('feColorMatrix', {
          in: n('paper'),
          type: 'matrix',
          values: grayMatrix(
            LUMINANCE.map((w) => -w),
            1
          ),
          result: n('dark'),
        }) +
        buildXMLString(
          'feComponentTransfer',
          { in: n('dark'), result: n('tone') },
          ['feFuncR', 'feFuncG', 'feFuncB']
            .map((fn) =>
              buildXMLString(fn, {
                type: 'table',
                tableValues: tone.join(' '),
              })
            )
            .join('')
        ) +
        regionImage(screen, region, n('field')) +
        buildXMLString('feComposite', {
          in: n('tone'),
          in2: n('field'),
          operator: 'arithmetic',
          k2: sharpness,
          k3: sharpness,
          k4: -sharpness,
          result: n('over'),
        }) +
        buildXMLString('feColorMatrix', {
          in: n('over'),
          type: 'matrix',
          values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0',
          result: n('mask'),
        }) +
        buildXMLString('feFlood', {
          'flood-color': filter.color,
          result: n('ink'),
        }) +
        buildXMLString('feComposite', {
          in: n('ink'),
          in2: n('mask'),
          operator: 'in',
          result: n('dots'),
        }) +
        buildXMLString('feComposite', {
          in: n('dots'),
          in2: input,
          operator: 'in',
          result,
        })
      )
    }

    case 'chromatic-aberration': {
      // Red shifted one way and blue the other, green in place, added back
      // together: the color fringes of a lens.
      const radians = (filter.angle * Math.PI) / 180
      const dx = round(Math.cos(radians) * filter.spread)
      const dy = round(Math.sin(radians) * filter.spread)
      return (
        buildXMLString('feColorMatrix', {
          in: input,
          type: 'matrix',
          values: channelMatrix(0),
          result: n('r'),
        }) +
        buildXMLString('feOffset', {
          in: n('r'),
          dx: -dx,
          dy: -dy,
          result: n('rs'),
        }) +
        buildXMLString('feColorMatrix', {
          in: input,
          type: 'matrix',
          values: channelMatrix(1),
          result: n('g'),
        }) +
        buildXMLString('feColorMatrix', {
          in: input,
          type: 'matrix',
          values: channelMatrix(2),
          result: n('b'),
        }) +
        buildXMLString('feOffset', { in: n('b'), dx, dy, result: n('bs') }) +
        buildXMLString('feComposite', {
          in: n('rs'),
          in2: n('g'),
          operator: 'arithmetic',
          k2: 1,
          k3: 1,
          result: n('rg'),
        }) +
        buildXMLString('feComposite', {
          in: n('rg'),
          in2: n('bs'),
          operator: 'arithmetic',
          k2: 1,
          k3: 1,
          result,
        })
      )
    }

    case 'erode':
    case 'dilate': {
      // A round brush rather than feMorphology's square one, which would
      // square off round shapes and the joins of type: the disc is the union
      // of rectangles with corners on its edge, each applied by feMorphology,
      // so the result is the maximum (dilate) or minimum (erode) of theirs.
      // Rectangles are at most about a pixel apart along the edge. The ones
      // along the axes are half a pixel thick rather than flat, since a zero
      // radius turns the primitive off.
      const { radius } = filter
      const rects: [number, number][] = []
      if (radius <= 0.75) {
        rects.push([radius, radius])
      } else {
        const start = Math.atan2(0.5, radius)
        const arc = Math.PI / 2 - 2 * start
        const count = Math.min(10, Math.max(2, Math.ceil(radius * arc) + 1))
        for (let i = 0; i < count; i++) {
          const angle = start + (i / (count - 1)) * arc
          rects.push(
            i === 0
              ? [radius, 0.5]
              : i === count - 1
              ? [0.5, radius]
              : [radius * Math.cos(angle), radius * Math.sin(angle)]
          )
        }
      }
      const morphology = ([rx, ry]: [number, number], out: string) =>
        buildXMLString('feMorphology', {
          in: input,
          operator: filter.type,
          radius: rx === ry ? round(rx) : `${round(rx)} ${round(ry)}`,
          result: out,
        })
      if (rects.length === 1) return morphology(rects[0], result)
      // Lighten and darken take the exact maximum and minimum of opaque
      // images, but join alphas like `over`, which would build up through
      // translucent areas. So each rectangle's result is split into its
      // premultiplied colors, laid over opaque black, and its alpha as an
      // opaque grey; each is combined on its own, as feMorphology does per
      // premultiplied channel, and the two are put back together exactly:
      // the colors less a black of the joined alpha's complement.
      const mode = filter.type === 'dilate' ? 'lighten' : 'darken'
      let primitives = buildXMLString('feFlood', {
        'flood-color': '#000',
        result: n('black'),
      })
      let colors = ''
      let alpha = ''
      rects.forEach((rect, i) => {
        const brush = n(`brush${i}`)
        primitives +=
          morphology(rect, brush) +
          buildXMLString('feComposite', {
            in: brush,
            in2: n('black'),
            operator: 'over',
            result: n(`colors${i}`),
          }) +
          buildXMLString('feColorMatrix', {
            in: brush,
            type: 'matrix',
            values: '0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 1',
            result: n(`alpha${i}`),
          })
        if (i) {
          for (const [name, previous] of [
            ['colors', colors],
            ['alpha', alpha],
          ]) {
            primitives += buildXMLString('feBlend', {
              in: previous,
              in2: n(`${name}${i}`),
              mode,
              result: n(`${name}-joined${i}`),
            })
          }
        }
        colors = n(i ? `colors-joined${i}` : 'colors0')
        alpha = n(i ? `alpha-joined${i}` : 'alpha0')
      })
      return (
        primitives +
        buildXMLString('feColorMatrix', {
          in: alpha,
          type: 'matrix',
          values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 0 0 0 1',
          result: n('clear'),
        }) +
        buildXMLString('feComposite', {
          in: colors,
          in2: n('clear'),
          operator: 'arithmetic',
          k2: 1,
          k3: -1,
          result,
        })
      )
    }

    case 'posterize': {
      const steps = Array.from({ length: filter.levels }, (_, i) =>
        round(i / (filter.levels - 1), 4)
      ).join(' ')
      return buildXMLString(
        'feComponentTransfer',
        { in: input, result },
        ['R', 'G', 'B']
          .map((channel) =>
            buildXMLString(`feFunc${channel}`, {
              type: 'discrete',
              tableValues: steps,
            })
          )
          .join('')
      )
    }

    case 'threshold': {
      // Lightness pushed to black or white around the level by a steep slope.
      const slope = 255
      return buildXMLString('feColorMatrix', {
        in: input,
        type: 'matrix',
        values: grayMatrix(
          LUMINANCE.map((w) => w * slope),
          round(-filter.level * slope)
        ),
        result,
      })
    }

    case 'misregister': {
      // The element's shape flooded with the plate's color, offset, then the
      // element multiplied over it, like two inks.
      const radians = (filter.angle * Math.PI) / 180
      return (
        buildXMLString('feFlood', {
          'flood-color': filter.color,
          result: n('flood'),
        }) +
        buildXMLString('feComposite', {
          in: n('flood'),
          in2: input,
          operator: 'in',
          result: n('plate'),
        }) +
        buildXMLString('feOffset', {
          in: n('plate'),
          dx: round(Math.cos(radians) * filter.offset),
          dy: round(Math.sin(radians) * filter.offset),
          result: n('shifted'),
        }) +
        buildXMLString('feBlend', {
          in: input,
          in2: n('shifted'),
          mode: 'multiply',
          result,
        })
      )
    }

    case 'roughen': {
      // Noise about the size of `scale` moves each pixel by about `amount`,
      // so edges fray while flat areas stay flat. Fractal noise is centered on
      // 0.5, so the shape doesn't move as a whole, and rarely goes past a
      // quarter from it, so the map is scaled by 4.
      return (
        buildXMLString('feTurbulence', {
          type: 'fractalNoise',
          baseFrequency: round(1 / filter.scale, 4),
          numOctaves: 2,
          seed: filter.seed,
          result: n('turbulence'),
        }) +
        buildXMLString('feDisplacementMap', {
          in: input,
          in2: n('turbulence'),
          scale: round(filter.amount * 4),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result,
        })
      )
    }

    case 'pixelate':
      return pixelate(
        input,
        oddPixels(filter.size),
        oddPixels(filter.height),
        n,
        result,
        region
      )

    case 'palette':
      return palette(filter.colors, filter.dither, input, n, result, region)

    case 'lens':
      return lens(filter.depth, filter.edge, input, n, result, region, box)

    case 'scanlines': {
      // A line profile like a CRT's beam: bright in the middle of each line,
      // darkest between lines, as a smooth repeating gradient (so it scales
      // smoothly in browsers), multiplied onto the element.
      const stops = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12
        const level = Math.round(
          (1 - (filter.strength * (1 - Math.cos(2 * Math.PI * t))) / 2) * 255
        )
        return `<stop offset="${round(
          t
        )}" stop-color="rgb(${level},${level},${level})"/>`
      }).join('')
      const lines =
        `<linearGradient id="s" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="0" y1="${round(
          -filter.period / 2
        )}" x2="0" y2="${round(filter.period / 2)}">${stops}</linearGradient>` +
        regionRect(region, 'url(#s)')
      return (
        regionImage(lines, region, n('lines')) +
        buildXMLString('feComposite', {
          in: input,
          in2: n('lines'),
          operator: 'arithmetic',
          k1: 1,
          result,
        })
      )
    }

    case 'glow': {
      // The element blurred, or its shape blurred in the color, added onto
      // it: light spreading from bright parts, like phosphor or neon. Dark
      // parts add no light.
      if (!filter.radius || !filter.amount)
        return buildXMLString('feOffset', { in: input, result })
      const blur = buildXMLString('feGaussianBlur', {
        in: input,
        stdDeviation: filter.radius,
        result: n('blur'),
      })
      // The light is the blur weighted by its brightness, so dark parts
      // neither glow nor cast dark halos.
      const light =
        buildXMLString('feColorMatrix', {
          in: n('blur'),
          type: 'matrix',
          values: `1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 ${LUMINANCE.join(' ')} 0 0`,
          result: n('bright'),
        }) +
        buildXMLString('feComposite', {
          in: n('bright'),
          in2: n('blur'),
          operator: 'in',
          result: n('light'),
        })
      const tint = filter.color
        ? buildXMLString('feFlood', {
            'flood-color': filter.color,
            result: n('color'),
          }) +
          buildXMLString('feComposite', {
            in: n('color'),
            in2: n('light'),
            operator: 'in',
            result: n('tinted'),
          })
        : ''
      return (
        blur +
        light +
        tint +
        buildXMLString('feComposite', {
          in: input,
          in2: filter.color ? n('tinted') : n('light'),
          operator: 'arithmetic',
          k2: 1,
          k3: filter.amount,
          result,
        })
      )
    }

    case 'dither': {
      // An 8×8 Bayer matrix of thresholds, each a square of `cell`, tiled.
      // Cells of 3px and more take the average of their area first, so each
      // is all ink or none.
      const cell =
        filter.cell < 3
          ? Math.max(1, Math.round(filter.cell))
          : oddPixels(filter.cell)
      const source = cell >= 3 ? n('pixels') : input
      const primitives =
        (cell >= 3 ? pixelate(input, cell, cell, n, n('pixels'), region) : '') +
        bayerField(cell, n, n('field'), region)
      const { levels } = filter
      if (levels) {
        // Each color channel is snapped to one of `levels` steps after the
        // threshold t moves it: floor(c · (levels − 1) + t), in bins of
        // 1 / levels, so colors between two steps become a pattern of both.
        // Arithmetic compositing works on premultiplied colors, so the
        // colors are made opaque first (feColorMatrix works on straight
        // ones), and the element's alpha is put back at the end.
        return (
          primitives +
          buildXMLString('feColorMatrix', {
            in: source,
            type: 'matrix',
            values: '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1',
            result: n('straight'),
          }) +
          buildXMLString('feComposite', {
            in: n('straight'),
            in2: n('field'),
            operator: 'arithmetic',
            k2: round((levels - 1) / levels, 6),
            k3: round(1 / levels, 6),
            result: n('moved'),
          }) +
          buildXMLString(
            'feComponentTransfer',
            { in: n('moved'), result: n('snapped') },
            ['feFuncR', 'feFuncG', 'feFuncB']
              .map((fn) =>
                buildXMLString(fn, {
                  type: 'discrete',
                  tableValues: Array.from({ length: levels }, (_, k) =>
                    round(k / (levels - 1), 4)
                  ).join(' '),
                })
              )
              .join('')
          ) +
          buildXMLString('feComposite', {
            in: n('snapped'),
            in2: source,
            operator: 'in',
            result,
          })
        )
      }
      // Otherwise ink wherever the element is darker than the threshold
      // there. Transparent areas count as paper.
      return (
        primitives +
        onPaper(source, n, n('paper')) +
        buildXMLString('feColorMatrix', {
          in: n('paper'),
          type: 'matrix',
          values: grayMatrix(
            LUMINANCE.map((w) => -w * TONE.scale),
            TONE.offset
          ),
          result: n('dark'),
        }) +
        buildXMLString('feComposite', {
          in: n('dark'),
          in2: n('field'),
          operator: 'arithmetic',
          k2: 1,
          k3: 1,
          k4: -1,
          result: n('over'),
        }) +
        buildXMLString('feColorMatrix', {
          in: n('over'),
          type: 'matrix',
          values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 255 0 0 0 0',
          result: n('mask'),
        }) +
        buildXMLString('feFlood', {
          'flood-color': filter.color,
          result: n('ink'),
        }) +
        buildXMLString('feComposite', {
          in: n('ink'),
          in2: n('mask'),
          operator: 'in',
          result,
        })
      )
    }

    case 'ascii': {
      // Each cell's average darkness picks a character of the ramp: one layer
      // per character, its glyph tiled over the cells of its band. A ramp
      // from dense to sparse is light on dark: brightness picks instead, and
      // transparent areas count as black rather than paper.
      const { width, height } = asciiCell(filter.cell)
      const chars = [...filter.ramp]
      const glyphs = filter.glyphs || {}
      const inkOf = (char: string) => glyphs[char]?.ink ?? 0
      const inverted = inkOf(chars[0]) > inkOf(chars[chars.length - 1])
      const bands = asciiBands(chars, inkOf, inverted)
      let primitives =
        pixelate(input, width, height, n, n('pixels'), region) +
        onPaper(n('pixels'), n, n('paper'), inverted ? '#000' : '#fff') +
        buildXMLString('feColorMatrix', {
          in: n('paper'),
          type: 'matrix',
          values: `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${LUMINANCE.map(
            (w) => -w * TONE.scale
          ).join(' ')} 0 ${TONE.offset}`,
          result: n('dark'),
        })
      const layers: string[] = []
      new Set(bands).forEach((char) => {
        if (!glyphs[char]?.path) return
        const i = layers.length
        const tile = pattern(
          'g',
          width,
          height,
          `<path d="${glyphs[char].path}" fill="${filter.color}" shape-rendering="geometricPrecision"/>`,
          region
        )
        primitives +=
          buildXMLString(
            'feComponentTransfer',
            { in: n('dark'), result: n(`band${i}`) },
            buildXMLString('feFuncA', {
              type: 'discrete',
              tableValues: bands.map((c) => (c === char ? 1 : 0)).join(' '),
            })
          ) +
          regionImage(tile, region, n(`field${i}`)) +
          buildXMLString('feComposite', {
            in: n(`field${i}`),
            in2: n(`band${i}`),
            operator: 'in',
            result: n(`layer${i}`),
          })
        layers.push(n(`layer${i}`))
      })
      if (!layers.length) {
        return (
          primitives + buildXMLString('feFlood', { 'flood-opacity': 0, result })
        )
      }
      return (
        primitives +
        buildXMLString(
          'feMerge',
          { result: filter.colored ? n('glyphs') : result },
          layers
            .map((layer) => buildXMLString('feMergeNode', { in: layer }))
            .join('')
        ) +
        // In color, the glyphs take the colors of their cells.
        (filter.colored
          ? buildXMLString('feComposite', {
              in: n('pixels'),
              in2: n('glyphs'),
              operator: 'in',
              result,
            })
          : '')
      )
    }

    case 'vignette': {
      // A radial gradient from clear in the middle to the color at the
      // corners of the element's box, multiplied onto the element.
      const { x, y, width, height } = boxAttributes(box)
      const image =
        `<radialGradient id="v" cx="50%" cy="50%" r="71%"><stop offset="0.35" stop-color="${filter.color}" stop-opacity="0"/><stop offset="1" stop-color="${filter.color}" stop-opacity="${filter.amount}"/></radialGradient>` +
        regionRect(region, '#fff') +
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#v)"/>`
      return (
        regionImage(image, region, n('shade')) +
        buildXMLString('feBlend', {
          in: input,
          in2: n('shade'),
          mode: 'multiply',
          result: n('blend'),
        }) +
        buildXMLString('feComposite', {
          in: n('blend'),
          in2: input,
          operator: 'in',
          result,
        })
      )
    }

    case 'glitch': {
      // Noise that only changes from top to bottom, cut into steps, shifts
      // rows sideways: most steps stay put, some jump by up to `amount`.
      const random = seeded(filter.seed)
      const offsets = Array.from({ length: 24 }, () =>
        random() < 0.55 ? 0.5 : round(random(), 3)
      ).join(' ')
      return (
        buildXMLString('feTurbulence', {
          type: 'fractalNoise',
          baseFrequency: `0 ${round(1 / (filter.band * 4), 5)}`,
          numOctaves: 2,
          seed: filter.seed,
          result: n('noise'),
        }) +
        buildXMLString(
          'feComponentTransfer',
          { in: n('noise'), result: n('rows') },
          buildXMLString('feFuncR', {
            type: 'discrete',
            tableValues: offsets,
          }) +
            buildXMLString('feFuncG', {
              type: 'discrete',
              tableValues: '0.5',
            })
        ) +
        buildXMLString('feDisplacementMap', {
          in: input,
          in2: n('rows'),
          scale: round(filter.amount * 2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result,
        })
      )
    }

    case 'progressive-blur': {
      // Blurs of growing radius, each mixed in along its stretch of a linear
      // gradient across the element's box, so the blur grows smoothly.
      // Beyond the box, the gradient's ends continue.
      if (!filter.radius)
        return buildXMLString('feOffset', { in: input, result })
      const steps = 4
      const radians = (filter.angle * Math.PI) / 180
      const dx = Math.sin(radians) / 2
      const dy = -Math.cos(radians) / 2
      let primitives = ''
      let current = input
      for (let i = 1; i <= steps; i++) {
        const image =
          `<linearGradient id="p" gradientUnits="userSpaceOnUse" x1="${round(
            box.x + (0.5 - dx) * box.width
          )}" y1="${round(box.y + (0.5 - dy) * box.height)}" x2="${round(
            box.x + (0.5 + dx) * box.width
          )}" y2="${round(box.y + (0.5 + dy) * box.height)}">` +
          `<stop offset="${round(
            (i - 1) / steps
          )}" stop-opacity="0"/><stop offset="${round(
            i / steps
          )}" stop-opacity="1"/></linearGradient>` +
          regionRect(region, 'url(#p)')
        const next = i === steps ? result : n(`mix${i}`)
        primitives +=
          buildXMLString('feGaussianBlur', {
            in: input,
            stdDeviation: round((filter.radius * i) / steps),
            result: n(`blur${i}`),
          }) +
          regionImage(image, region, n(`mask${i}`)) +
          buildXMLString('feComposite', {
            in: n(`blur${i}`),
            in2: n(`mask${i}`),
            operator: 'in',
            result: n(`in${i}`),
          }) +
          buildXMLString('feComposite', {
            in: current,
            in2: n(`mask${i}`),
            operator: 'out',
            result: n(`out${i}`),
          }) +
          buildXMLString('feComposite', {
            in: n(`in${i}`),
            in2: n(`out${i}`),
            operator: 'arithmetic',
            k2: 1,
            k3: 1,
            result: next,
          })
        current = next
      }
      return primitives
    }
  }
  return undefined
}

/**
 * Darkness, one minus luminance, is stretched so the lightest tenth counts as
 * paper and the darkest tenth as solid ink: near-white paper stays clean and
 * near-black type solid. d' = 1.25 · (d − 0.1).
 */
const TONE = { scale: 1.25, offset: 1.125 }

/** The cell of `--satori-ascii()` of a width: odd sizes, 4/3 as tall. */
export function asciiCell(cell: number) {
  return { width: oddPixels(cell), height: oddPixels((cell * 4) / 3) }
}

/**
 * The character for each of 64 bands of darkness: the one whose ink, as a
 * share of the most inked character's, is nearest the band's darkness, so
 * the ramp is matched to the glyphs of the font. Light on dark, the bands
 * are of brightness.
 */
function asciiBands(
  chars: string[],
  inkOf: (char: string) => number,
  inverted: boolean
) {
  const unique = [...new Set(chars)].sort((a, b) => inkOf(a) - inkOf(b))
  const most = inkOf(unique[unique.length - 1]) || 1
  const bands = Array.from({ length: 64 }, (_, k) => {
    const darkness = (k + 0.5) / 64
    let best = unique[0]
    for (const char of unique) {
      if (
        Math.abs(inkOf(char) / most - darkness) <
        Math.abs(inkOf(best) / most - darkness)
      ) {
        best = char
      }
    }
    return best
  })
  return inverted ? bands.reverse() : bands
}

/** A whole, odd number of pixels, at least one: a cell with a middle pixel. */
function oddPixels(value: number) {
  return Math.max(1, 2 * Math.round((value - 1) / 2) + 1)
}

/** The attributes that place a primitive's subregion on an area. */
function boxAttributes(area: FilterArea) {
  return {
    x: round(area.x),
    y: round(area.y),
    width: round(area.width),
    height: round(area.height),
  }
}

/** A rectangle that covers the region, in an image drawn by `regionImage`. */
function regionRect(region: FilterArea, fill: string, extra = '') {
  const { x, y, width, height } = boxAttributes(region)
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"${extra}/>`
}

/**
 * An `feImage` of SVG content drawn in the image's coordinates over the whole
 * filter region, which `region` must be. Renderers draw it as vectors at their resolution, so
 * patterns and gradients in it stay aligned to the image at any scale, which
 * small tiles repeated by `feTile` don't: browsers filter at device pixels,
 * where tiles get rounded sizes and leave seams.
 */
function regionImage(content: string, region: FilterArea, result: string) {
  const { x, y, width, height } = boxAttributes(region)
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">${content}</svg>`
  // The image is placed by the default subregion, the filter region: librsvg
  // fails to render an `feImage` with an explicit size of more than about
  // 185px.
  return buildXMLString('feImage', {
    href: `data:image/svg+xml;utf8,${encodeURIComponent(image)}`,
    preserveAspectRatio: 'none',
    result,
  })
}

/**
 * Refraction at the rim of `box`: `feDisplacementMap` by a map that's neutral
 * in the middle and rises towards each side within `edge`, in red across and
 * green down. Each channel is a gradient over the box drawn by `feImage`, so
 * it scales smoothly in browsers; the two are added. The profile is steepest
 * at the rim and flat where it meets the middle, so the bend has no seam.
 */
function lens(
  depth: number,
  edge: number | undefined,
  input: string,
  n: (suffix: string) => string,
  result: string,
  region: FilterArea,
  box: FilterArea
) {
  const band = Math.min(
    edge ?? Math.min(box.width, box.height) / 4,
    box.width / 2,
    box.height / 2
  )
  if (!depth || !(band > 0)) {
    return buildXMLString('feOffset', { in: input, result })
  }
  const STEPS = 8
  const channel = (axis: 'x' | 'y') => {
    const size = axis === 'x' ? box.width : box.height
    const color = (level: number) => {
      const value = Math.round(255 * level)
      return axis === 'x' ? `rgb(${value},0,0)` : `rgb(0,${value},0)`
    }
    // Sampling `depth` inwards at the rim, nothing at the band's inner edge.
    const near: string[] = []
    const far: string[] = []
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS
      const bend = 0.5 * (1 - t) ** 2
      const at = (t * band) / size
      near.push(
        `<stop offset="${round(at, 5)}" stop-color="${color(0.5 + bend)}"/>`
      )
      far.unshift(
        `<stop offset="${round(1 - at, 5)}" stop-color="${color(0.5 - bend)}"/>`
      )
    }
    const id = n(`lens-${axis}`)
    const { x, y, width, height } = boxAttributes(box)
    const [x2, y2] = axis === 'x' ? [x + width, y] : [x, y + height]
    return regionImage(
      regionRect(region, color(0.5)) +
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}">${near.join(
          ''
        )}${far.join('')}</linearGradient>` +
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${id})"/>`,
      region,
      n(`lens-${axis}`)
    )
  }
  return (
    channel('x') +
    channel('y') +
    buildXMLString('feComposite', {
      in: n('lens-x'),
      in2: n('lens-y'),
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      result: n('lens-map'),
    }) +
    buildXMLString('feDisplacementMap', {
      in: input,
      in2: n('lens-map'),
      scale: round(depth * 2),
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result,
    })
  )
}

/** A pattern of `content` repeated from the image's top left, over the region. */
function pattern(
  id: string,
  width: number,
  height: number,
  content: string,
  region: FilterArea
) {
  return (
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${width}" height="${height}" shape-rendering="crispEdges">${content}</pattern>` +
    regionRect(region, `url(#${id})`)
  )
}

/**
 * A pattern over the region of blocks of `size` along the axis, each colored
 * by `color(index)` for its index modulo `count`.
 */
function stripes(
  id: string,
  size: number,
  count: number,
  axis: 'x' | 'y',
  color: (index: number) => string,
  region: FilterArea
) {
  // Across the stripes, the tile is long: librsvg draws nothing for a
  // pattern whose tile is smaller than a pixel, e.g. 1px drawn at half size.
  const across = 64
  let rects = ''
  for (let i = 0; i < count; i++) {
    const at = i * size
    rects +=
      axis === 'x'
        ? `<rect x="${at}" width="${size}" height="${across}" fill="${color(
            i
          )}"/>`
        : `<rect y="${at}" width="${across}" height="${size}" fill="${color(
            i
          )}"/>`
  }
  return pattern(
    id,
    axis === 'x' ? size * count : across,
    axis === 'y' ? size * count : across,
    rects,
    region
  )
}

/**
 * Makes the channels of an image of hard-edged stripes (see `stripes()`) all
 * or nothing again. Chrome draws `feImage` at CSS pixels and scales it up to
 * device pixels smoothly, which blurs hard edges by a pixel; halfway between
 * two stripes is still exactly their edge.
 */
function sharpen(input: string, result: string) {
  return buildXMLString(
    'feComponentTransfer',
    { in: input, result },
    ['feFuncR', 'feFuncG', 'feFuncB']
      .map((fn) => buildXMLString(fn, { type: 'discrete', tableValues: '0 1' }))
      .join('')
  )
}

/**
 * Blocks of `width` × `height` from the top left of the image, each the
 * average color of its area. The element is blurred by a Gaussian with a
 * box's variance (size² / 12), then every pixel is moved by
 * `feDisplacementMap` to sample the middle of its block, so this works at any resolution (browsers run filters
 * at device pixels), and whole pixels are moved, so translucent samples keep
 * their exact alpha.
 *
 * The map is a sawtooth across each block, in red for x and green for y.
 * Since Chrome scales `feImage` up smoothly from CSS pixels, a drawn sawtooth
 * would be smeared where it jumps, so it's made of what survives that: a
 * triangle wave rising across even blocks and falling across odd ones, which
 * has no jumps, and stripes marking the odd blocks, made hard again by
 * `sharpen()`. The sawtooth is the triangle in odd blocks and its inverse in
 * even ones.
 */
function pixelate(
  input: string,
  width: number,
  height: number,
  n: (suffix: string) => string,
  result: string,
  region: FilterArea
) {
  if (width <= 1 && height <= 1)
    return buildXMLString('feOffset', { in: input, result })
  // feColorMatrix works on unpremultiplied colors, so setting alpha to one
  // gives the average color of the opaque parts only: blocks straddling the
  // element's edge don't fade into what's outside. Alpha is the union of the
  // average's and the pixel's own, a + b − ab, so opaque areas stay opaque,
  // then doubled: blocks mostly over the element are opaque too, and thin
  // shapes on transparent become blocks twice as opaque as their coverage.
  const alphaOnly = '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'
  const average =
    buildXMLString('feGaussianBlur', {
      in: input,
      stdDeviation: `${round(width / Math.sqrt(12))} ${round(
        height / Math.sqrt(12)
      )}`,
      result: n('avg'),
    }) +
    buildXMLString('feColorMatrix', {
      in: n('avg'),
      type: 'matrix',
      values: '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1',
      result: n('avgColor'),
    }) +
    buildXMLString('feColorMatrix', {
      in: n('avg'),
      type: 'matrix',
      values: alphaOnly,
      result: n('avgAlpha'),
    }) +
    buildXMLString('feColorMatrix', {
      in: input,
      type: 'matrix',
      values: alphaOnly,
      result: n('ownAlpha'),
    }) +
    buildXMLString('feComposite', {
      in: n('avgAlpha'),
      in2: n('ownAlpha'),
      operator: 'arithmetic',
      k1: -1,
      k2: 1,
      k3: 1,
      result: n('union'),
    }) +
    buildXMLString(
      'feComponentTransfer',
      { in: n('union'), result: n('alpha') },
      buildXMLString('feFuncA', { type: 'table', tableValues: '0 1 1' })
    ) +
    buildXMLString('feComposite', {
      in: n('avgColor'),
      in2: n('alpha'),
      operator: 'in',
      result: n('averaged'),
    })
  input = n('averaged')
  // The displacement is scale × (channel − 0.5), so a channel falling from
  // 0.5 + length / 2scale to 0.5 − length / 2scale across a block moves its
  // pixels from up to half a block after the middle to half a block before.
  // The sample is a little past the middle, so it isn't on the edge of a
  // pixel at common device pixel ratios, where the map's rounding to 8 bits
  // would sample pixels on both sides of it.
  const scale = Math.max(width, height)
  const nudge = 0.1
  const axisMap = (length: number, axis: 'x' | 'y') => {
    const name = (suffix: string) => n(`${axis}${suffix}`)
    const triangle =
      `<linearGradient id="t" gradientUnits="userSpaceOnUse" spreadMethod="reflect" x1="0" y1="0" x2="${
        axis === 'x' ? length : 0
      }" y2="${axis === 'y' ? length : 0}">` +
      '<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>' +
      regionRect(region, 'url(#t)')
    const odd = stripes(
      'p',
      length,
      2,
      axis,
      (i) => (i ? '#f00' : '#000'),
      region
    )
    // From the sawtooth u, from 1 to 0 across each block, to the channel.
    const a = round(length / scale, 6)
    const b = round(0.5 + nudge / scale - length / (2 * scale), 6)
    const row = `0 0 0 0 0`
    const value = `${a} 0 0 0 ${b}`
    return (
      regionImage(triangle, region, name('t')) +
      regionImage(odd, region, name('o')) +
      sharpen(name('o'), name('odd')) +
      // u = 1 − t − odd + 2 · t · odd: 1 − t in even blocks, t in odd ones.
      buildXMLString('feComposite', {
        in: name('t'),
        in2: name('odd'),
        operator: 'arithmetic',
        k1: 2,
        k2: -1,
        k3: -1,
        k4: 1,
        result: name('u'),
      }) +
      buildXMLString('feColorMatrix', {
        in: name('u'),
        type: 'matrix',
        values: `${axis === 'x' ? value : row} ${
          axis === 'y' ? value : row
        } ${row} 0 0 0 0 1`,
        result: name('map'),
      })
    )
  }
  return (
    average +
    axisMap(width, 'x') +
    axisMap(height, 'y') +
    buildXMLString('feComposite', {
      in: n('xmap'),
      in2: n('ymap'),
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      result: n('map'),
    }) +
    buildXMLString('feDisplacementMap', {
      in: input,
      in2: n('map'),
      scale,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result: n('once'),
    }) +
    // Next to the edges of blocks, Chrome's smooth scaling of the triangle's
    // corners moves pixels up to a quarter pixel off the middle, which can
    // pick a different device pixel there. Moved again, every pixel samples
    // the inside of its block, which is already its block's color.
    buildXMLString('feDisplacementMap', {
      in: n('once'),
      in2: n('map'),
      scale,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result,
    })
  )
}

/**
 * The thresholds of an 8×8 Bayer matrix of cells of `cell` from the top left
 * of the image, inverted: 1 − (threshold + 0.5) / 64. The matrix is computed
 * from the bits of each cell's column and row, i and j: with a = i XOR j and
 * b = i, the threshold is 32a₀ + 16b₀ + 8a₁ + 4b₁ + 2a₂ + b₂. The bits are
 * drawn as stripes, made hard by `sharpen()`, so the cells stay square at any
 * resolution.
 */
function bayerField(
  cell: number,
  n: (suffix: string) => string,
  result: string,
  region: FilterArea
) {
  const bits = (index: number) =>
    `rgb(${[0, 1, 2].map((k) => ((index >> k) & 1) * 255).join(',')})`
  return (
    regionImage(stripes('x', cell, 8, 'x', bits, region), region, n('cx')) +
    regionImage(stripes('y', cell, 8, 'y', bits, region), region, n('cy')) +
    sharpen(n('cx'), n('bx')) +
    sharpen(n('cy'), n('by')) +
    // The bits of NOT (i XOR j), 1 − i − j + 2ij, which keeps alpha at one.
    buildXMLString('feComposite', {
      in: n('bx'),
      in2: n('by'),
      operator: 'arithmetic',
      k1: 2,
      k2: -1,
      k3: -1,
      k4: 1,
      result: n('same'),
    }) +
    // (32n₀ + 8n₁ + 2n₂) / 64, where n = 1 − a.
    buildXMLString('feColorMatrix', {
      in: n('same'),
      type: 'matrix',
      values: [0, 1, 2]
        .map(() => `0.5 0.125 0.03125 0 0`)
        .concat('0 0 0 0 1')
        .join(' '),
      result: n('ga'),
    }) +
    // 1 − (16b₀ + 4b₁ + b₂) / 64.
    buildXMLString('feColorMatrix', {
      in: n('by'),
      type: 'matrix',
      values: [0, 1, 2]
        .map(() => `-0.25 -0.0625 -0.015625 0 1`)
        .concat('0 0 0 0 1')
        .join(' '),
      result: n('gb'),
    }) +
    // 1 − (42 − (32n₀ + 8n₁ + 2n₂) + 16b₀ + 4b₁ + b₂ + 0.5) / 64.
    buildXMLString('feComposite', {
      in: n('ga'),
      in2: n('gb'),
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      k4: round(-42.5 / 64, 6),
      result,
    })
  )
}

/**
 * Palette distances are measured between colors as luma and two color
 * differences, Y, B − Y and R − Y, with the differences weighted less, so
 * grays snap to grays before they snap to pale colors. The transform is
 * linear, so which of two colors is nearer is still a side of a plane.
 */
const PALETTE_TRANSFORM = (() => {
  const y = [0.299, 0.587, 0.114]
  const c = Math.sqrt(0.7)
  return [
    y,
    [-y[0] * c, -y[1] * c, (1 - y[2]) * c],
    [(1 - y[0]) * c, -y[1] * c, -y[2] * c],
  ]
})()
const toPaletteSpace = (color: number[]) =>
  PALETTE_TRANSFORM.map((row) =>
    row.reduce((sum, v, k) => sum + v * color[k], 0)
  )

/**
 * The element's colors, each snapped to the nearest color of the palette,
 * by distances in `PALETTE_TRANSFORM`'s space.
 *
 * Which of two colors is nearer is a linear function of the color: the side
 * of the plane halfway between them. So each palette color is a mask, the
 * intersection of the sides facing it of the planes between it and its
 * neighbors, each a steep `feColorMatrix` into alpha, multiplied by `in`
 * composites. Neighbors are found by sampling colors, so only planes that
 * bound a color's region are drawn. The colors are added up in their masks,
 * so the antialiased edges between them blend exactly, and the element's
 * alpha is kept. With `dither`, a Bayer matrix offsets the colors before
 * they're snapped, by about the distance between palette colors.
 */
function palette(
  requested: [number, number, number][],
  dither: number,
  input: string,
  n: (suffix: string) => string,
  result: string,
  region: FilterArea
) {
  // Repeated colors, such as those shared by two palettes, would split
  // their region between them, with a plane between equal colors.
  const colors = requested.filter(
    (c, i) => requested.findIndex((o) => o.every((v, k) => v === c[k])) === i
  )
  const unit = colors.map((c) => c.map((v) => v / 255))
  const space = unit.map(toPaletteSpace)
  const distance = (a: number[], b: number[]) =>
    a.reduce((sum, v, k) => sum + (v - b[k]) ** 2, 0)
  // Neighbors: pairs that are the nearest and second nearest of some color.
  const neighbors = unit.map(() => new Set<number>())
  const steps = 16
  for (let r = 0; r <= steps; r++)
    for (let g = 0; g <= steps; g++)
      for (let b = 0; b <= steps; b++) {
        const p = toPaletteSpace([r / steps, g / steps, b / steps])
        let first = -1
        let second = -1
        space.forEach((c, i) => {
          const d = distance(p, c)
          if (first === -1 || d < distance(p, space[first])) {
            second = first
            first = i
          } else if (second === -1 || d < distance(p, space[second])) {
            second = i
          }
        })
        if (second === -1) continue
        neighbors[first].add(second)
        neighbors[second].add(first)
      }

  let primitives =
    // The colors without their alpha, opaque.
    buildXMLString('feColorMatrix', {
      in: input,
      type: 'matrix',
      values: '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1',
      result: n('opaque'),
    })
  let source = n('opaque')
  if (dither) {
    // Offsets of ±spread / 2 by the Bayer matrix, stored around 0.5.
    let nearest = 0
    unit.forEach((c, i) => {
      let d = Infinity
      unit.forEach((o, j) => {
        if (i !== j) d = Math.min(d, Math.hypot(...c.map((v, k) => v - o[k])))
      })
      nearest += d / unit.length
    })
    const spread = round(Math.min(1, nearest / Math.sqrt(3)), 4)
    const cell =
      dither < 3 ? Math.max(1, Math.round(dither)) : oddPixels(dither)
    const base = round(0.5 + spread / 2, 4)
    // The field is gray, so every channel reads its red.
    const row = `${-spread} 0 0 0 ${base}`
    primitives +=
      bayerField(cell, n, n('field'), region) +
      buildXMLString('feColorMatrix', {
        in: n('field'),
        type: 'matrix',
        // From the inverted thresholds f, the offset spread · (0.5 − f),
        // plus 0.5, in every channel.
        values: `${row} ${row} ${row} 0 0 0 0 1`,
        result: n('offset'),
      }) +
      buildXMLString('feComposite', {
        in: n('opaque'),
        in2: n('offset'),
        operator: 'arithmetic',
        k2: 1,
        k3: 1,
        k4: -0.5,
        result: n('dithered'),
      })
    source = n('dithered')
  }

  // The side of the plane between colors i and j that's nearer to i, in
  // alpha: steep, so it's all or nothing but within a 255th of the plane.
  const side = (i: number, j: number) => {
    const a = space[i]
    const b = space[j]
    // With q = Mp, d(q, b) − d(q, a) = 2q · (a − b) + |b|² − |a|², positive
    // nearer to a, which is 2 Mᵀ(a − b) · p + |b|² − |a|².
    const coefficients = [0, 1, 2].map((k) =>
      PALETTE_TRANSFORM.reduce(
        (sum, row, m) => sum + 2 * row[k] * (a[m] - b[m]),
        0
      )
    )
    const constant = b.reduce((sum, v, m) => sum + v * v - a[m] * a[m], 0)
    const scale = 255 / Math.max(1e-6, Math.hypot(...coefficients))
    const id = n(`side${i}-${j}`)
    primitives += buildXMLString('feColorMatrix', {
      in: source,
      type: 'matrix',
      values: `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${coefficients
        .map((c) => round(c * scale, 4))
        .join(' ')} 0 ${round(constant * scale + 0.5, 4)}`,
      result: id,
    })
    return id
  }

  let sum = ''
  unit.forEach((_, i) => {
    let mask = ''
    for (const j of neighbors[i]) {
      const s = side(i, j)
      if (!mask) {
        mask = s
        continue
      }
      const next = n(`mask${i}-${j}`)
      primitives += buildXMLString('feComposite', {
        in: s,
        in2: mask,
        operator: 'in',
        result: next,
      })
      mask = next
    }
    const [r, g, b] = colors[i].map(Math.round)
    const layer = n(`layer${i}`)
    primitives +=
      buildXMLString('feFlood', {
        'flood-color': `rgb(${r},${g},${b})`,
        result: n(`color${i}`),
      }) +
      (mask
        ? buildXMLString('feComposite', {
            in: n(`color${i}`),
            in2: mask,
            operator: 'in',
            result: layer,
          })
        : buildXMLString('feOffset', { in: n(`color${i}`), result: layer }))
    if (!sum) {
      sum = layer
    } else {
      const next = n(`sum${i}`)
      primitives += buildXMLString('feComposite', {
        in: sum,
        in2: layer,
        operator: 'arithmetic',
        k2: 1,
        k3: 1,
        result: next,
      })
      sum = next
    }
  })
  return (
    primitives +
    buildXMLString('feComposite', {
      in: sum,
      in2: input,
      operator: 'in',
      result,
    })
  )
}

/**
 * A halftone screen over the region: a square grid of dots (or parallel
 * lines) of the cell at the angle, from the image's top left, as a field
 * that's highest at the middle of each dot.
 *
 * The field is the average of two cosines across the grid's two directions,
 * each a repeating linear gradient: round dots in the light tones, joined in
 * a checkerboard at 50%, round holes in the dark tones. Lines use one.
 */
function halftoneScreen(
  cell: number,
  angle: number,
  shape: 'dot' | 'line',
  floor: number,
  region: FilterArea
) {
  const radians = (angle * Math.PI) / 180
  // Unit vectors along the grid and across it.
  const ux = Math.cos(radians)
  const uy = Math.sin(radians)
  const stops = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const level = Math.round(
      (floor + ((1 - floor) * (1 + Math.cos(2 * Math.PI * t))) / 2) * 255
    )
    return `<stop offset="${round(
      t
    )}" stop-color="rgb(${level},${level},${level})"/>`
  }).join('')
  const gradient = (id: string, dx: number, dy: number) =>
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="0" y1="0" x2="${round(
      dx * cell
    )}" y2="${round(dy * cell)}">${stops}</linearGradient>`
  // Lines run along the angle, so their field varies across it.
  return (
    gradient('a', -uy, ux) +
    (shape === 'dot' ? gradient('b', ux, uy) : '') +
    regionRect(region, 'url(#a)') +
    (shape === 'dot' ? regionRect(region, 'url(#b)', ' opacity="0.5"') : '')
  )
}

const halftoneTones: Record<string, number[]> = {}

/**
 * A transfer table from darkness to the level that, added to the screen
 * field, inks the same share of each cell: the field's distribution,
 * sampled over one cell and inverted.
 */
function halftoneTone(shape: 'dot' | 'line') {
  if (halftoneTones[shape]) return halftoneTones[shape]
  const samples = 96
  const values: number[] = []
  for (let i = 0; i < samples; i++) {
    const u = Math.cos((2 * Math.PI * (i + 0.5)) / samples)
    if (shape === 'line') {
      values.push((1 + u) / 2)
      continue
    }
    for (let j = 0; j < samples; j++) {
      const v = Math.cos((2 * Math.PI * (j + 0.5)) / samples)
      values.push((2 + u + v) / 4)
    }
  }
  values.sort((a, b) => a - b)
  const steps = 32
  halftoneTones[shape] = Array.from({ length: steps + 1 }, (_, k) => {
    const share = k / steps
    if (share <= 0) return 0
    if (share >= 1) return 1
    const threshold =
      values[
        Math.min(values.length - 1, Math.floor((1 - share) * values.length))
      ]
    return 1 - threshold
  })
  return halftoneTones[shape]
}

/** The input over white paper, so transparent areas count as light. */
function onPaper(
  input: string,
  n: (suffix: string) => string,
  result: string,
  paper = '#fff'
) {
  return (
    buildXMLString('feFlood', { 'flood-color': paper, result: n('white') }) +
    buildXMLString('feComposite', {
      in: input,
      in2: n('white'),
      operator: 'over',
      result,
    })
  )
}

/** A repeatable sequence of numbers in [0, 1) from a seed (mulberry32). */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * How far the filter functions draw outside of their input.
 */
export function getExpansion(filters: BackdropFilter[]) {
  let left = 0
  let top = 0
  let right = 0
  let bottom = 0

  for (const filter of filters) {
    if (filter.type === 'blur') {
      const grow = filter.value * 3
      const growY = (filter.y ?? filter.value) * 3
      left = Math.max(left, grow)
      top = Math.max(top, growY)
      right = Math.max(right, grow)
      bottom = Math.max(bottom, growY)
    } else if (
      filter.type === 'motion-blur' ||
      filter.type === 'chromatic-aberration' ||
      filter.type === 'dilate' ||
      filter.type === 'misregister' ||
      filter.type === 'roughen' ||
      filter.type === 'glitch' ||
      filter.type === 'progressive-blur' ||
      filter.type === 'glow' ||
      filter.type === 'lens'
    ) {
      const reach =
        filter.type === 'lens'
          ? Math.max(0, -filter.depth)
          : filter.type === 'glitch'
          ? filter.amount
          : filter.type === 'progressive-blur' || filter.type === 'glow'
          ? filter.radius * 3
          : filter.type === 'motion-blur'
          ? filter.length / 2 + 2
          : filter.type === 'chromatic-aberration'
          ? Math.abs(filter.spread)
          : filter.type === 'misregister'
          ? Math.abs(filter.offset)
          : filter.type === 'roughen'
          ? filter.amount
          : filter.radius
      left = Math.max(left, reach)
      top = Math.max(top, reach)
      right = Math.max(right, reach)
      bottom = Math.max(bottom, reach)
    } else if (filter.type === 'drop-shadow') {
      const grow = filter.blurRadius * 3
      left = Math.max(left, grow - filter.offsetX)
      top = Math.max(top, grow - filter.offsetY)
      right = Math.max(right, grow + filter.offsetX)
      bottom = Math.max(bottom, grow + filter.offsetY)
    }
  }

  return { left, top, right, bottom }
}
