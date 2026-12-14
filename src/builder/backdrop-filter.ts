import type { BackdropFilter } from '../parser/backdrop-filter.js'
import { buildXMLString } from '../utils.js'
import { ASCII_GLYPHS, buildAsciiGlyph } from './ascii-glyphs.js'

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
  let input = 'SourceGraphic'
  let primitives = ''

  filters.forEach((filter, index) => {
    const result = `${filterId}-${index}`
    primitives += buildFilterPrimitive(filter, input, result)
    input = result
  })

  // The filter runs on a copy of what's drawn behind the element, in the
  // image's coordinates (see `resolveBackdrops()`), so its region is the
  // bounding box of the transformed element, with what the filter reads
  // around it.
  const values = matrix?.match(/-?[\d.]+(?:e[-+]?\d+)?/g)?.map(Number)
  const [a, b, c, d, e, f] =
    values && values.length === 6 ? values : [1, 0, 0, 1, 0, 0]
  const corners = [
    [left, top],
    [left + width, top],
    [left, top + height],
    [left + width, top + height],
  ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f])
  const xs = corners.map(([x]) => x)
  const ys = corners.map(([, y]) => y)
  const scale = Math.max(Math.hypot(a, b), Math.hypot(c, d))
  const x0 = Math.min(...xs) - expansion.left * scale
  const y0 = Math.min(...ys) - expansion.top * scale
  const x1 = Math.max(...xs) + expansion.right * scale
  const y1 = Math.max(...ys) + expansion.bottom * scale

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
 */
export function resolveBackdrops(svg: string) {
  if (!svg.includes(BACKDROP)) return svg
  const marker = new RegExp(`<g ${BACKDROP}="([^"]*)"([^>]*?)(?:/>|></g>)`)
  const resolvedRegion = new RegExp(`\\s${RESOLVED}="([^"]*)"`)
  let count = 0
  let match: RegExpExecArray | null
  while ((match = marker.exec(svg))) {
    const [text, region, attributes] = match
    const [x0, y0, x1, y1] = region.split(' ').map(Number)
    const overlaps = (other: string) => {
      const [a0, b0, a1, b1] = other.split(' ').map(Number)
      return a0 < x1 && a1 > x0 && b0 < y1 && b1 > y0
    }

    // Elements that need an `id`, by position.
    const ids: [number, string][] = []
    let uses = ''
    for (const element of getElementsBehind(svg, match.index)) {
      if (DEFINITIONS.has(element.name)) continue
      const resolved = resolvedRegion.exec(element.attributes)
      if (resolved && !overlaps(resolved[1])) continue
      let id = /\sid="([^"]*)"/.exec(element.attributes)?.[1]
      if (!id) {
        id = `satori_bd-${count++}`
        ids.push([element.nameEnd, id])
      }
      uses += `<use href="#${id}"/>`
    }
    // From the last one, so that the positions of the others don't move.
    let head = svg.slice(0, match.index)
    for (const [position, id] of ids.reverse()) {
      head = head.slice(0, position) + ` id="${id}"` + head.slice(position)
    }
    svg =
      head +
      (uses ? `<g ${RESOLVED}="${region}"${attributes}>${uses}</g>` : '') +
      svg.slice(match.index + text.length)
  }
  return svg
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

  const elements: { name: string; attributes: string; nameEnd: number }[] = []
  for (let i = root; i < open.length; i++) {
    const start = i < 0 ? 0 : open[i].contentStart
    const stop = i + 1 < open.length ? open[i + 1].start : end
    let depth = 0
    tags.lastIndex = start
    while ((tag = tags.exec(svg)) && tag.index < stop) {
      const [, closing, name, attributes, selfClosing] = tag
      if (closing) {
        depth--
        continue
      }
      if (depth === 0) {
        elements.push({
          name,
          attributes,
          nameEnd: tag.index + 1 + name.length,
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
export function buildFilterPrimitive(
  filter: BackdropFilter,
  input: string,
  result: string,
  clipToSource = true
) {
  if (filter.type === 'blur') {
    return buildXMLString('feGaussianBlur', {
      in: input,
      stdDeviation:
        filter.y === undefined ? filter.value : `${filter.value} ${filter.y}`,
      result,
    })
  }

  const satori = buildSatoriPrimitives(filter, input, result)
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
  result: string
): string | undefined {
  const n = (suffix: string) => `${result}-${suffix}`

  switch (filter.type) {
    case 'noise':
      // Monochrome fractal noise, its contrast raised around the middle grey,
      // overlaid on the element where it's painted, then mixed in by amount.
      return (
        buildXMLString('feTurbulence', {
          type: 'fractalNoise',
          baseFrequency: round(0.65 / filter.size, 4),
          numOctaves: 3,
          seed: filter.seed,
          result: n('noise'),
        }) +
        buildXMLString('feColorMatrix', {
          in: n('noise'),
          type: 'matrix',
          values: '2.2 0 0 0 -0.6 2.2 0 0 0 -0.6 2.2 0 0 0 -0.6 0 0 0 0 1',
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
      // A dot field (dark at each dot's center, fading outwards) tiled over
      // the region, and ink wherever the element's darkness plus the field's
      // darkness exceeds one: dots that grow with the darkness. The grid is
      // square at 0° or diagonal at 45°, the angles a square tile repeats at;
      // other angles use the nearest of the two.
      const diagonal =
        Math.round((((filter.angle % 90) + 90) % 90) / 45) % 2 === 1
      // A whole number of pixels per tile: a fractional tile leaves seams at
      // its joins in some renderers (librsvg). The cell follows the tile.
      const size = Math.max(
        2,
        Math.round(diagonal ? filter.cell * Math.SQRT2 : filter.cell)
      )
      const cell = diagonal ? size / Math.SQRT2 : size
      const radius = round(cell * Math.SQRT1_2)
      const dot = (cx: number, cy: number) =>
        `<circle cx="${round(cx)}" cy="${round(
          cy
        )}" r="${radius}" fill="url(#g)"/>`
      const dots = diagonal
        ? [
            dot(0, 0),
            dot(size, 0),
            dot(0, size),
            dot(size, size),
            dot(size / 2, size / 2),
          ]
        : [dot(cell / 2, cell / 2)]
      const tile =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
        '<radialGradient id="g"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
        `<rect width="${size}" height="${size}" fill="#fff"/>${dots.join(
          ''
        )}</svg>`
      return (
        buildXMLString('feColorMatrix', {
          in: input,
          type: 'matrix',
          values: grayMatrix(
            LUMINANCE.map((w) => -w),
            1
          ),
          result: n('dark'),
        }) +
        buildXMLString('feImage', {
          href: `data:image/svg+xml;utf8,${encodeURIComponent(tile)}`,
          x: 0,
          y: 0,
          width: size,
          height: size,
          preserveAspectRatio: 'none',
          result: n('tile'),
        }) +
        buildXMLString('feTile', { in: n('tile'), result: n('field') }) +
        buildXMLString('feColorMatrix', {
          in: n('field'),
          type: 'matrix',
          values: grayMatrix(
            LUMINANCE.map((w) => -w),
            1
          ),
          result: n('fieldDark'),
        }) +
        buildXMLString('feComposite', {
          in: n('dark'),
          in2: n('fieldDark'),
          operator: 'arithmetic',
          k2: 1,
          k3: 1,
          k4: -1,
          result: n('over'),
        }) +
        buildXMLString('feColorMatrix', {
          in: n('over'),
          type: 'matrix',
          // A dot's edge about a pixel wide: the field falls from 1 to 0 over the radius.
          values: `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${round(
            Math.max(3, radius)
          )} 0 0 0 0`,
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
    case 'dilate':
      return buildXMLString('feMorphology', {
        in: input,
        operator: filter.type,
        radius: filter.radius,
        result,
      })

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

    case 'pixelate': {
      const size = oddPixels(filter.size)
      return pixelate(input, size, size, n, result)
    }

    case 'dither': {
      // An 8×8 Bayer matrix of thresholds, each a square of `cell`, tiled,
      // and ink wherever the element is darker than the threshold there.
      // Transparent areas count as paper. Cells of 3px and more sample the
      // element at their centers first, so each is all ink or none.
      const cell =
        filter.cell < 3
          ? Math.max(1, Math.round(filter.cell))
          : oddPixels(filter.cell)
      const size = cell * 8
      let rects = ''
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          // The tile holds the inverse of each threshold, so darkness plus
          // the tile minus one, which keeps alpha at one, is darkness minus
          // the threshold.
          const level = Math.round((1 - (BAYER[y][x] + 0.5) / 64) * 255)
          rects += `<rect x="${x * cell}" y="${
            y * cell
          }" width="${cell}" height="${cell}" fill="rgb(${level},${level},${level})"/>`
        }
      }
      const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${rects}</svg>`
      const source = cell >= 3 ? n('pixels') : input
      return (
        (cell >= 3 ? pixelate(input, cell, cell, n, n('pixels')) : '') +
        onPaper(source, n, n('paper')) +
        buildXMLString('feColorMatrix', {
          in: n('paper'),
          type: 'matrix',
          values: grayMatrix(
            LUMINANCE.map((w) => -w),
            1
          ),
          result: n('dark'),
        }) +
        buildXMLString('feImage', {
          href: `data:image/svg+xml;utf8,${encodeURIComponent(tile)}`,
          x: 0,
          y: 0,
          width: size,
          height: size,
          preserveAspectRatio: 'none',
          result: n('tile'),
        }) +
        buildXMLString('feTile', { in: n('tile'), result: n('field') }) +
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
      // Cells sampled at their centers, their darkness (transparent counts as
      // paper) picks a character of the ramp: one layer per character, its
      // glyph tiled over the cells of its band of darkness.
      const width = oddPixels(filter.cell)
      const height = oddPixels((filter.cell * 4) / 3)
      const chars = [...filter.ramp]
      let primitives =
        pixelate(input, width, height, n, n('pixels')) +
        onPaper(n('pixels'), n, n('paper')) +
        buildXMLString('feColorMatrix', {
          in: n('paper'),
          type: 'matrix',
          values: `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${LUMINANCE.map(
            (w) => -w
          ).join(' ')} 0 1`,
          result: n('dark'),
        })
      const layers: string[] = []
      chars.forEach((char, i) => {
        if (!ASCII_GLYPHS[char].length) return
        const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${buildAsciiGlyph(
          char,
          width,
          height,
          filter.color
        )}</svg>`
        primitives +=
          buildXMLString(
            'feComponentTransfer',
            { in: n('dark'), result: n(`band${i}`) },
            buildXMLString('feFuncA', {
              type: 'discrete',
              tableValues: chars.map((_, j) => (j === i ? 1 : 0)).join(' '),
            })
          ) +
          buildXMLString('feImage', {
            href: `data:image/svg+xml;utf8,${encodeURIComponent(tile)}`,
            x: 0,
            y: 0,
            width,
            height,
            preserveAspectRatio: 'none',
            result: n(`glyph${i}`),
          }) +
          buildXMLString('feTile', {
            in: n(`glyph${i}`),
            result: n(`field${i}`),
          }) +
          buildXMLString('feComposite', {
            in: n(`field${i}`),
            in2: n(`band${i}`),
            operator: 'in',
            result: n(`layer${i}`),
          })
        layers.push(n(`layer${i}`))
      })
      return (
        primitives +
        (layers.length
          ? buildXMLString(
              'feMerge',
              { result },
              layers
                .map((layer) => buildXMLString('feMergeNode', { in: layer }))
                .join('')
            )
          : buildXMLString('feFlood', { 'flood-opacity': 0, result }))
      )
    }

    case 'vignette': {
      // A radial gradient from clear in the middle to the color at the
      // corners, over the filter region, multiplied onto the element.
      const image =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">' +
        `<radialGradient id="v" cx="50%" cy="50%" r="71%"><stop offset="0.35" stop-color="${filter.color}" stop-opacity="0"/><stop offset="1" stop-color="${filter.color}" stop-opacity="${filter.amount}"/></radialGradient>` +
        '<rect width="100" height="100" fill="#fff"/><rect width="100" height="100" fill="url(#v)"/></svg>'
      return (
        buildXMLString('feImage', {
          href: `data:image/svg+xml;utf8,${encodeURIComponent(image)}`,
          preserveAspectRatio: 'none',
          result: n('shade'),
        }) +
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
      // gradient across the filter region, so the blur grows smoothly.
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
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none">' +
          `<linearGradient id="p" x1="${round(0.5 - dx)}" y1="${round(
            0.5 - dy
          )}" x2="${round(0.5 + dx)}" y2="${round(0.5 + dy)}">` +
          `<stop offset="${round(
            (i - 1) / steps
          )}" stop-opacity="0"/><stop offset="${round(
            i / steps
          )}" stop-opacity="1"/></linearGradient>` +
          '<rect width="1" height="1" fill="url(#p)"/></svg>'
        const next = i === steps ? result : n(`mix${i}`)
        primitives +=
          buildXMLString('feGaussianBlur', {
            in: input,
            stdDeviation: round((filter.radius * i) / steps),
            result: n(`blur${i}`),
          }) +
          buildXMLString('feImage', {
            href: `data:image/svg+xml;utf8,${encodeURIComponent(image)}`,
            preserveAspectRatio: 'none',
            result: n(`mask${i}`),
          }) +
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

/** A whole, odd number of pixels, at least one: a cell with a middle pixel. */
function oddPixels(value: number) {
  return Math.max(1, 2 * Math.round((value - 1) / 2) + 1)
}

/**
 * Blocks of `width` × `height` from the top left of the image, each the color
 * at its middle pixel: a pixel sampled per block, then spread over the block.
 */
function pixelate(
  input: string,
  width: number,
  height: number,
  n: (suffix: string) => string,
  result: string
) {
  if (width <= 1 && height <= 1)
    return buildXMLString('feOffset', { in: input, result })
  const rx = (width - 1) / 2
  const ry = (height - 1) / 2
  // Each sample is spread over its block by merging copies of the samples
  // shifted by doubling distances, not by `feMorphology`, whose kernel size
  // renderers round differently (resvg's is a pixel narrower), which leaves
  // seams. Copies never overlap, so translucent samples (at antialiased
  // edges) stay exact too: a length is made of spans of powers of two, side
  // by side.
  let primitives = ''
  let current = n('samples')
  let step = 0
  const shift = (from: string, by: number, axis: 'x' | 'y') => {
    const shifted = n(`s${step++}`)
    primitives += buildXMLString('feOffset', {
      in: from,
      dx: axis === 'x' ? by : 0,
      dy: axis === 'y' ? by : 0,
      result: shifted,
    })
    return shifted
  }
  const merge = (inputs: string[]) => {
    const merged = n(`m${step++}`)
    primitives += buildXMLString(
      'feMerge',
      { result: merged },
      inputs.map((i) => buildXMLString('feMergeNode', { in: i })).join('')
    )
    return merged
  }
  const spread = (length: number, axis: 'x' | 'y') => {
    // spans[k] covers 2^k pixels from the left (or top) of each block.
    const spans = [current]
    while (2 ** spans.length <= length) {
      const last = spans[spans.length - 1]
      const half = 2 ** (spans.length - 1)
      spans.push(merge([last, shift(last, half, axis)]))
    }
    const parts: string[] = []
    let offset = 0
    for (let k = spans.length - 1; k >= 0; k--) {
      if (!(length & (2 ** k))) continue
      parts.push(offset ? shift(spans[k], offset, axis) : spans[k])
      offset += 2 ** k
    }
    current = parts.length === 1 ? parts[0] : merge(parts)
  }
  spread(width, 'x')
  spread(height, 'y')
  return (
    // A sample at the top left pixel of each block; spread right and down.
    buildXMLString('feFlood', {
      'flood-color': '#fff',
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      result: n('dot'),
    }) +
    buildXMLString('feComposite', {
      in: n('dot'),
      in2: n('dot'),
      operator: 'over',
      x: 0,
      y: 0,
      width,
      height,
      result: n('cell'),
    }) +
    buildXMLString('feTile', { in: n('cell'), result: n('grid') }) +
    // Sampled at the middle of each block: the image shifted so that pixel
    // lands on the block's top left.
    buildXMLString('feOffset', {
      in: input,
      dx: -rx,
      dy: -ry,
      result: n('centered'),
    }) +
    buildXMLString('feComposite', {
      in: n('centered'),
      in2: n('grid'),
      operator: 'in',
      result: n('samples'),
    }) +
    primitives +
    buildXMLString('feOffset', { in: current, result })
  )
}

/** The input over white paper, so transparent areas count as light. */
function onPaper(input: string, n: (suffix: string) => string, result: string) {
  return (
    buildXMLString('feFlood', { 'flood-color': '#fff', result: n('white') }) +
    buildXMLString('feComposite', {
      in: input,
      in2: n('white'),
      operator: 'over',
      result,
    })
  )
}

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
]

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
      filter.type === 'progressive-blur'
    ) {
      const reach =
        filter.type === 'glitch'
          ? filter.amount
          : filter.type === 'progressive-blur'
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
