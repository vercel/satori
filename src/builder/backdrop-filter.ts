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
  let input = 'BackgroundImage'
  let primitives = ''

  filters.forEach((filter, index) => {
    const result = `${filterId}-${index}`
    primitives += buildFilterPrimitive(filter, input, result)
    input = result
  })

  const definitions =
    buildXMLString(
      'filter',
      {
        id: filterId,
        x: left - expansion.left,
        y: top - expansion.top,
        width: width + expansion.left + expansion.right,
        height: height + expansion.top + expansion.bottom,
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

  const shape = buildXMLString(type, {
    x: left,
    y: top,
    width,
    height,
    d: path || undefined,
    fill: '#000',
    transform: matrix || undefined,
    filter: `url(#${filterId})`,
    'clip-path': `url(#${clipId})`,
    mask,
  })

  return [definitions, shape] as const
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
  }
  return undefined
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
      filter.type === 'dilate'
    ) {
      const reach =
        filter.type === 'motion-blur'
          ? filter.length / 2 + 2
          : filter.type === 'chromatic-aberration'
          ? Math.abs(filter.spread)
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
