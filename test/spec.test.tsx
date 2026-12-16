import { it, describe, expect } from 'vitest'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import Sharp from 'sharp'
import satori from '../src/index.js'
import { SATORI_FILTER_FUNCTIONS } from '../src/parser/backdrop-filter.js'
import { LONG_SHADOW } from '../src/geometry/long-shadow.js'
import { WARP } from '../src/geometry/warp.js'
import {
  TEXT_PATH,
  TEXT_PATH_CORNERS,
  TEXT_PATH_OFFSET,
  TEXT_PATH_SIDE,
  TEXT_PATH_START,
} from '../src/geometry/text-path.js'

// spec/index.html specifies every Satori extension. It marks each implemented
// filter function with `<dfn data-function="name">`, and its example images
// with `<img data-filter="…" src="images/….jpg">`: the images are rendered by
// Satori from the filter written there, so they can't drift from the code.
// `UPDATE_SPEC=1` writes them; otherwise they're compared.
const SPEC = join(process.cwd(), 'spec')
const spec = readFileSync(join(SPEC, 'index.html'), 'utf8')

const balloon = `data:image/jpeg;base64,${readFileSync(
  join(process.cwd(), 'test', 'assets', 'balloon.jpg')
).toString('base64')}`

// The example subject: a photo, bold type, a disc and a tonal strip on paper,
// with the filter applied to everything but the paper (or to the paper too).
const subject = (filter: string, paper = false) => (
  <div
    style={{ display: 'flex', width: 360, height: 200, background: '#f4f1ea' }}
  >
    <div
      style={{
        display: 'flex',
        width: 360,
        height: 200,
        alignItems: 'center',
        padding: '0 22px',
        gap: 22,
        filter: filter || undefined,
        background: paper ? '#f4f1ea' : undefined,
      }}
    >
      <img
        src={balloon}
        width={110}
        height={150}
        style={{ objectFit: 'cover' }}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          flexGrow: 1,
        }}
      >
        <div
          style={{
            fontSize: 46,
            fontWeight: 700,
            color: '#1b2a6b',
            lineHeight: 1,
          }}
        >
          Satori
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              background: '#e5322b',
            }}
          />
          <div
            style={{
              width: 96,
              height: 28,
              backgroundImage: 'linear-gradient(90deg, #000, #fff)',
            }}
          />
        </div>
      </div>
    </div>
  </div>
)

const decode = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const fonts = ['Regular', 'Bold'].map((style) => ({
  name: 'Roboto',
  data: readFileSync(
    join(process.cwd(), 'test', 'assets', `Roboto-${style}.ttf`)
  ),
  weight: style === 'Bold' ? (700 as const) : (400 as const),
  style: 'normal' as const,
}))

/** CSS declarations ("a: b; --c: d") as a style object, property names camel-cased except custom ones. */
function declarations(css: string): Record<string, string> {
  const style: Record<string, string> = {}
  for (const declaration of css.split(/;(?![^(]*\))/)) {
    const colon = declaration.indexOf(':')
    if (colon < 0) continue
    const name = declaration.slice(0, colon).trim()
    const key = name.startsWith('--')
      ? name
      : name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    style[key] = declaration.slice(colon + 1).trim()
  }
  return style
}

// Subjects for the examples of properties, each given the example's style on
// the element the property applies to.
const SUBJECTS: Record<string, (style: Record<string, string>) => JSX.Element> =
  {
    // A headline on a colored field, for type effects such as long shadows.
    headline: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#e5462f',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{ fontSize: 84, fontWeight: 700, color: '#fff4e0', ...style }}
        >
          Satori
        </div>
      </div>
    ),
    // A banner: a rounded, bordered box with a headline and a photo, for warps.
    banner: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#f4f1ea',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '0 18px',
            width: 290,
            height: 84,
            background: '#1b2a6b',
            border: '4px solid #e5322b',
            borderRadius: 14,
            color: '#fff',
            fontSize: 50,
            fontWeight: 700,
            ...style,
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              background: '#f4c542',
            }}
          />
          Satori
        </div>
      </div>
    ),
    // A round badge with a line of text, for text on a circle.
    seal: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#1d3557',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 180,
            height: 180,
            borderRadius: 90,
            border: '3px solid #f1faee',
            color: '#f1faee',
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: 3,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            ...style,
          }}
        >
          SATORI · VECTOR TYPE · EST. 2022 ·
        </div>
      </div>
    ),
    // A line of text across the image, for text on a path.
    caption: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#e5462f',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            width: 360,
            height: 200,
            color: '#fff4e0',
            fontSize: 44,
            fontWeight: 700,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            ...style,
          }}
        >
          Hello, curves
        </div>
      </div>
    ),
    // Two planes of color on paper, for long shadows of boxes.
    planes: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#f4f1ea',
          alignItems: 'center',
          gap: 26,
          paddingLeft: 40,
        }}
      >
        <div
          style={{
            width: 110,
            height: 110,
            background: '#e5322b',
            ...style,
          }}
        />
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            background: '#f4c542',
            ...style,
          }}
        />
      </div>
    ),
    // A frame of text around a rectangle, for text along a box.
    frame: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#1b2a6b',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 360,
            height: 200,
            color: '#f4c542',
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: 2,
            whiteSpace: 'nowrap',
            ...style,
          }}
        >
          SATORI · TEXT ALONG A BOX · NO WORD SPLIT AT A CORNER ·
        </div>
      </div>
    ),
    // A big numeral with a line of text set around its outline.
    // A clear capsule over the example subject, for backdrop filters.
    glass: (style) => (
      <div style={{ display: 'flex', width: 360, height: 200 }}>
        {subject('')}
        <div
          style={{
            position: 'absolute',
            left: 70,
            top: 62,
            width: 250,
            height: 76,
            borderRadius: 38,
            border: '1px solid rgba(255,255,255,0.8)',
            boxShadow:
              'inset 1px 2px 3px rgba(255,255,255,0.8), 0 6px 14px rgba(0,0,0,0.15)',
            ...style,
          }}
        />
      </div>
    ),
    // Narrow vertical strips over the example subject, like fluted glass.
    fluted: (style) => (
      <div style={{ display: 'flex', width: 360, height: 200 }}>
        {subject('')}
        <div
          style={{
            position: 'absolute',
            left: 150,
            top: 0,
            width: 210,
            height: 200,
            display: 'flex',
          }}
        >
          {Array.from({ length: 7 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 30,
                height: 200,
                borderLeft: '1px solid rgba(255,255,255,0.5)',
                ...style,
              }}
            />
          ))}
        </div>
      </div>
    ),
    // Light type on a dark screen, for glows and scanlines.
    screen: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#f4f1ea',
          padding: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            width: 332,
            height: 172,
            padding: '0 26px',
            borderRadius: 18,
            background: '#11130f',
            color: '#ffb000',
            gap: 6,
            ...style,
          }}
        >
          <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>
            SATORI
          </div>
          <div style={{ fontSize: 15, letterSpacing: 1 }}>
            {'> RENDER CARD.TSX'}
          </div>
          <div style={{ fontSize: 15, letterSpacing: 1 }}>
            {'OK 1200 x 630'}
          </div>
        </div>
      </div>
    ),
    numeral: (style) => (
      <div
        style={{
          display: 'flex',
          width: 360,
          height: 200,
          background: '#f4f1ea',
        }}
      >
        <div
          id='numeral'
          style={{
            position: 'absolute',
            left: 120,
            top: -6,
            fontSize: 200,
            fontWeight: 700,
            lineHeight: 1,
            color: '#e5322b',
          }}
        >
          0
        </div>
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            width: 360,
            height: 200,
            color: '#1b2a6b',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1,
            whiteSpace: 'nowrap',
            ...style,
          }}
        >
          TEXT SET AROUND THE OUTLINE OF A NUMERAL · SATORI ·
        </div>
      </div>
    ),
  }

describe('spec', () => {
  it('should specify exactly the implemented filter functions', () => {
    const specified = [...spec.matchAll(/<dfn data-function="([a-z-]+)">/g)]
      .map((match) => match[1])
      .sort()
    expect(specified).toEqual([...SATORI_FILTER_FUNCTIONS].sort())
  })

  it('should specify exactly the implemented properties', () => {
    const specified = [...spec.matchAll(/<dfn data-property="([a-z-]+)">/g)]
      .map((match) => `--satori-${match[1]}`)
      .sort()
    expect(specified).toEqual(
      [
        LONG_SHADOW,
        WARP,
        TEXT_PATH,
        TEXT_PATH_START,
        TEXT_PATH_SIDE,
        TEXT_PATH_CORNERS,
        TEXT_PATH_OFFSET,
      ].sort()
    )
  })

  it('should name every extension with the --satori- prefix', () => {
    // A single dash would be a vendor prefix, which Satori doesn't use.
    expect(spec).not.toMatch(/(?<![-\w])-satori-/)
  })

  // An example is an `<img>` of a JPG under images/ with either
  // `data-filter="…"` (the filter subject, `data-paper` to filter its paper
  // too, for effects that need an opaque element) or `data-subject="name"` and
  // `data-css="…"` (declarations for a subject of SUBJECTS).
  const examples = [
    ...spec.matchAll(/<img ([^>]*?)src="(images\/[a-z0-9-]+)\.jpg"/g),
  ]
    .map((match) => {
      const attributes = Object.fromEntries(
        [...match[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [
          a[1],
          decode(a[2] ?? ''),
        ])
      )
      return {
        filter: attributes['data-filter'],
        paper: 'data-paper' in attributes,
        subject: attributes['data-subject'],
        css: attributes['data-css'],
        // The page shows the resvg JPG; the SVG beside it is what's compared.
        file: `${match[2]}.svg`,
      }
    })
    .filter((e) => e.filter !== undefined || e.subject !== undefined)

  it('should have an example for every filter function', () => {
    for (const name of SATORI_FILTER_FUNCTIONS) {
      expect(
        examples.some((e) => e.filter?.includes(`--satori-${name}(`))
      ).toBe(true)
    }
  })

  for (const { filter, paper, subject: name, css, file } of examples) {
    it(`should render the example ${file}`, async () => {
      const element =
        name !== undefined
          ? SUBJECTS[name](declarations(css || ''))
          : subject(filter || '', paper)
      const svg = await satori(element, {
        width: 360,
        height: 200,
        fonts,
      })
      const path = join(SPEC, file)
      // Each example also as a JPG drawn by resvg at 2x, shown beside the SVG
      // since renderers differ. Its bytes depend on the platform, so only the
      // SVG is compared; the JPG has to exist.
      const jpg = path.replace(/\.svg$/, '.jpg')
      if (process.env.UPDATE_SPEC) {
        mkdirSync(join(SPEC, 'images'), { recursive: true })
        writeFileSync(path, svg)
        const png = new Resvg(svg, {
          fitTo: { mode: 'width', value: 720 },
        })
          .render()
          .asPng()
        writeFileSync(
          jpg,
          await Sharp(png)
            .flatten({ background: '#ffffff' })
            .jpeg({ quality: 86 })
            .toBuffer()
        )
      } else {
        expect(
          existsSync(path),
          `${file} is missing: run with UPDATE_SPEC=1`
        ).toBe(true)
        expect(
          svg === readFileSync(path, 'utf8'),
          `${file} is out of date: run with UPDATE_SPEC=1`
        ).toBe(true)
        expect(
          existsSync(jpg),
          `${file.replace(/\.svg$/, '.jpg')} is missing: run with UPDATE_SPEC=1`
        ).toBe(true)
      }
    })
  }
})
