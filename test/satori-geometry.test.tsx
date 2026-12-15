import { it, describe, expect } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { toImage } from './utils.js'
import satori from '../src/index.js'

// The Satori extensions that change shapes: --satori-long-shadow,
// --satori-warp and --satori-text-path (spec/index.html).
const fonts = ['Regular', 'Bold'].map((style) => ({
  name: 'Roboto',
  data: readFileSync(
    join(process.cwd(), 'test', 'assets', `Roboto-${style}.ttf`)
  ),
  weight: style === 'Bold' ? (700 as const) : (400 as const),
  style: 'normal' as const,
}))

async function render(
  element: JSX.Element,
  name: string,
  width = 300,
  height = 160
) {
  const svg = await satori(element, { width, height, fonts })
  // DUMP_SVG=<dir> writes the SVG, to compare renderers.
  if (process.env.DUMP_SVG)
    writeFileSync(join(process.env.DUMP_SVG, `${name}.svg`), svg)
  return toImage(svg, width)
}

const card = (style: Record<string, string | number>, text = 'LONG') => (
  <div
    style={{
      display: 'flex',
      width: 300,
      height: 160,
      background: '#e5462f',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <div style={{ fontSize: 72, fontWeight: 700, color: '#fff4e0', ...style }}>
      {text}
    </div>
  </div>
)

describe('--satori-long-shadow', () => {
  it('should cast a solid shadow from the glyph outlines', async () => {
    expect(
      await render(
        card({ '--satori-long-shadow': '200px 45deg #9c2a1b' }),
        'long-shadow'
      )
    ).toMatchImageSnapshot()
  })

  it('should fade a shadow along its length', async () => {
    expect(
      await render(
        card({ '--satori-long-shadow': '120px 30deg #5a1208 fade' }),
        'long-shadow-fade'
      )
    ).toMatchImageSnapshot()
  })

  it('should draw several shadows, the first on top', async () => {
    expect(
      await render(
        card({
          '--satori-long-shadow': '12px 90deg #1b2a6b, 60px 135deg #f4c542',
        }),
        'long-shadow-several'
      )
    ).toMatchImageSnapshot()
  })

  it('should cast the shadow in the coordinates of a transformed element', async () => {
    expect(
      await render(
        card({
          '--satori-long-shadow': '80px 0deg #9c2a1b',
          transform: 'rotate(-12deg)',
        }),
        'long-shadow-rotated'
      )
    ).toMatchImageSnapshot()
  })

  it('should inherit like text-shadow', async () => {
    const svg = await satori(
      <div
        style={
          { display: 'flex', '--satori-long-shadow': '20px 45deg #000' } as any
        }
      >
        <span style={{ fontSize: 40 }}>Hi</span>
      </div>,
      { width: 100, height: 60, fonts }
    )
    // The shadow is drawn in its color from the span's inherited property.
    expect(svg).toContain('fill="#000"')
  })

  it('should reject invalid values', async () => {
    await expect(
      satori(card({ '--satori-long-shadow': '45deg red' }), {
        width: 300,
        height: 160,
        fonts,
      })
    ).rejects.toThrow('--satori-long-shadow')
  })
})

describe('--satori-long-shadow on boxes', () => {
  it('should cast a shadow from the box where the property is set', async () => {
    expect(
      await render(
        <div
          style={{
            display: 'flex',
            width: 300,
            height: 160,
            background: '#f4f1ea',
            alignItems: 'center',
            gap: 30,
            paddingLeft: 30,
          }}
        >
          <div
            style={{
              width: 80,
              height: 80,
              background: '#e5322b',
              '--satori-long-shadow': '60px 45deg #111',
            }}
          />
          <div
            style={{
              display: 'flex',
              width: 80,
              height: 80,
              borderRadius: 40,
              background: '#1b2a6b',
              transform: 'rotate(15deg)',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontSize: 28,
              fontWeight: 700,
              '--satori-long-shadow': '50px 135deg #f4c542 fade',
            }}
          >
            <div style={{ display: 'flex', '--satori-long-shadow': 'none' }}>
              GO
            </div>
          </div>
        </div>,
        'long-shadow-box'
      )
    ).toMatchImageSnapshot()
  })
})

describe('--satori-warp', () => {
  // A banner: a rounded box with a border and a headline, so the warp shows
  // on text, a background and a border.
  const banner = (
    warp: string,
    extra: Record<string, string | number> = {}
  ) => (
    <div
      style={{
        display: 'flex',
        width: 300,
        height: 160,
        background: '#f4f1ea',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 240,
          height: 64,
          background: '#1b2a6b',
          border: '3px solid #e5322b',
          borderRadius: 10,
          color: '#fff',
          fontSize: 40,
          fontWeight: 700,
          '--satori-warp': warp,
          ...extra,
        }}
      >
        WARPED
      </div>
    </div>
  )

  const cases: [string, string][] = [
    ['arc', 'arc(60deg)'],
    ['arc downwards', 'arc(-45deg)'],
    ['arch', 'arch(50deg)'],
    ['wave', 'wave(8px 120px)'],
    ['bulge', 'bulge(0.5)'],
    ['pinch', 'bulge(-0.4)'],
    ['perspective', 'perspective(0deg -40deg)'],
    ['twist', 'twist(25deg)'],
    ['two functions', 'arc(40deg) wave(4px 60px)'],
  ]
  for (const [name, warp] of cases) {
    it(`should warp with ${name}`, async () => {
      expect(
        await render(banner(warp), `warp-${name.replace(/ /g, '-')}`)
      ).toMatchImageSnapshot()
    })
  }

  it('should warp in the coordinates of a transformed element', async () => {
    expect(
      await render(
        banner('arc(60deg)', { transform: 'rotate(-10deg)' }),
        'warp-rotated'
      )
    ).toMatchImageSnapshot()
  })

  it('should warp a long shadow with its text', async () => {
    expect(
      await render(
        card({
          '--satori-warp': 'arc(50deg)',
          '--satori-long-shadow': '60px 45deg #9c2a1b',
        }),
        'warp-long-shadow'
      )
    ).toMatchImageSnapshot()
  })

  it('should warp positioned descendants', async () => {
    // Like a transform, a warp makes a stacking context, so positioned
    // descendants are drawn with the element, and warped with it.
    const svg = await satori(
      <div style={{ display: 'flex', width: 200, height: 100 }}>
        <div
          style={
            {
              display: 'flex',
              width: 200,
              height: 100,
              '--satori-warp': 'arc(90deg)',
            } as any
          }
        >
          <div
            style={{
              position: 'absolute',
              left: 20,
              top: 20,
              width: 60,
              height: 40,
              backgroundColor: 'blue',
            }}
          />
        </div>
      </div>,
      { width: 200, height: 100, fonts }
    )
    expect(svg).toMatch(/<path fill="blue"/)
    expect(svg).not.toMatch(/<rect[^>]*fill="blue"/)
  })

  it("shouldn't be inherited", async () => {
    // A warped parent bends its child once, not twice.
    const svg = await satori(
      <div
        style={
          {
            display: 'flex',
            width: 200,
            height: 80,
            '--satori-warp': 'arc(40deg)',
          } as any
        }
      >
        <div
          style={{ display: 'flex', width: 200, height: 80, background: 'red' }}
        />
      </div>,
      { width: 200, height: 80, fonts }
    )
    const once = await satori(
      <div
        style={
          {
            display: 'flex',
            width: 200,
            height: 80,
            '--satori-warp': 'arc(40deg)',
            background: 'red',
          } as any
        }
      />,
      { width: 200, height: 80, fonts }
    )
    expect(svg.match(/ d="([^"]+)"/)![1]).toBe(once.match(/ d="([^"]+)"/)![1])
  })

  it('should reject invalid values', async () => {
    await expect(
      satori(banner('curl(2)'), { width: 300, height: 160, fonts })
    ).rejects.toThrow('curl()')
  })
})

describe('--satori-text-path', () => {
  const seal = (style: Record<string, string | number>, text: string) => (
    <div
      style={{
        display: 'flex',
        width: 240,
        height: 240,
        background: '#1d3557',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 200,
          height: 200,
          fontSize: 20,
          fontWeight: 700,
          color: '#f1faee',
          whiteSpace: 'nowrap',
          ...style,
        }}
      >
        {text}
      </div>
    </div>
  )
  const arc = (
    style: Record<string, string | number>,
    text = 'Hello curves'
  ) => (
    <div
      style={{
        display: 'flex',
        width: 300,
        height: 160,
        background: '#e5462f',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 300,
          height: 160,
          fontSize: 40,
          fontWeight: 700,
          color: '#fff4e0',
          textAlign: 'center',
          justifyContent: 'center',
          '--satori-text-path': 'path("M 20 140 Q 150 -20 280 140")',
          '--satori-text-path-start': '50%',
          ...style,
        }}
      >
        {text}
      </div>
    </div>
  )

  it('should set text around a circle, centered at the top', async () => {
    expect(
      await render(
        seal(
          {
            letterSpacing: 4,
            textAlign: 'center',
            '--satori-text-path': 'circle(85px)',
          },
          'SATORI · VECTOR TYPE · 2026 ·'
        ),
        'text-path-circle',
        240,
        240
      )
    ).toMatchImageSnapshot()
  })

  it('should run the other way with side: right', async () => {
    expect(
      await render(
        seal(
          {
            textAlign: 'center',
            '--satori-text-path': 'circle(85px)',
            '--satori-text-path-side': 'right',
            '--satori-text-path-start': '50%',
          },
          'BOTTOM TEXT'
        ),
        'text-path-side',
        240,
        240
      )
    ).toMatchImageSnapshot()
  })

  it('should set text along an ellipse from the top', async () => {
    expect(
      await render(
        seal(
          {
            fontWeight: 400,
            fontSize: 16,
            '--satori-text-path': 'ellipse(farthest-side 70px)',
          },
          'Around the ellipse, starting at the top'
        ),
        'text-path-ellipse',
        240,
        240
      )
    ).toMatchImageSnapshot()
  })

  it('should set text along a path relative to the element', async () => {
    expect(
      await render(arc({ whiteSpace: 'nowrap' }), 'text-path-path')
    ).toMatchImageSnapshot()
  })

  it('should keep the lines of wrapped text apart', async () => {
    expect(
      await render(
        arc({ fontSize: 28, width: 200 }, 'Two lines of curved text'),
        'text-path-lines'
      )
    ).toMatchImageSnapshot()
  })

  it('should cast long shadows from the glyphs on the path', async () => {
    expect(
      await render(
        arc({
          whiteSpace: 'nowrap',
          '--satori-long-shadow': '80px 45deg #9c2a1b',
        }),
        'text-path-long-shadow'
      )
    ).toMatchImageSnapshot()
  })

  it("shouldn't be inherited", async () => {
    const element = (style: Record<string, string>) => (
      <div style={{ display: 'flex', width: 200, height: 80, ...style }}>
        <div style={{ display: 'flex', fontSize: 20 }}>Straight</div>
      </div>
    )
    const svg = await satori(
      element({ '--satori-text-path': 'path("M0 40 Q100 0 200 40")' }),
      { width: 200, height: 80, fonts }
    )
    expect(svg).toBe(
      await satori(element({}), { width: 200, height: 80, fonts })
    )
  })

  const frame = (style: Record<string, string | number>) => (
    <div
      style={{
        display: 'flex',
        width: 300,
        height: 180,
        background: '#1b2a6b',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 300,
          height: 180,
          fontSize: 16,
          fontWeight: 700,
          color: '#f4c542',
          whiteSpace: 'nowrap',
          ...style,
        }}
      >
        ONE · TWO · THREE · FOUR · FIVE · SIX · SEVEN
      </div>
    </div>
  )

  it('should set text around an inset rectangle', async () => {
    expect(
      await render(
        frame({ '--satori-text-path': 'inset(24px 30px)' }),
        'text-path-inset',
        300,
        180
      )
    ).toMatchImageSnapshot()
  })

  it('should keep words off corners with corners: avoid', async () => {
    expect(
      await render(
        frame({
          '--satori-text-path': 'rect(24px 270px 156px 30px round 16px)',
          '--satori-text-path-corners': 'avoid',
        }),
        'text-path-corners',
        300,
        180
      )
    ).toMatchImageSnapshot()
  })

  it('should set text around the outline of another element, offset', async () => {
    expect(
      await render(
        <div
          style={{
            display: 'flex',
            width: 300,
            height: 200,
            background: '#f4f1ea',
          }}
        >
          <div
            id='big'
            style={{
              position: 'absolute',
              left: 90,
              top: -10,
              fontSize: 200,
              fontWeight: 700,
              lineHeight: 1,
              color: '#e5322b',
            }}
          >
            O
          </div>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: 300,
              height: 200,
              display: 'flex',
              fontSize: 12,
              fontWeight: 700,
              color: '#1b2a6b',
              whiteSpace: 'nowrap',
              '--satori-text-path': 'outline(#big)',
              '--satori-text-path-offset': '5px',
            }}
          >
            AROUND THE LETTER · AROUND THE LETTER · AROUND
          </div>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: 300,
              height: 200,
              display: 'flex',
              fontSize: 10,
              fontWeight: 700,
              color: '#f4f1ea',
              whiteSpace: 'nowrap',
              '--satori-text-path': 'outline(#big contour 2)',
              '--satori-text-path-side': 'right',
              '--satori-text-path-offset': '-4px',
            }}
          >
            INSIDE · INSIDE · INSIDE
          </div>
        </div>,
        'text-path-outline',
        300,
        200
      )
    ).toMatchImageSnapshot()
  })

  it('should reject invalid values', async () => {
    const options = { width: 300, height: 160, fonts }
    await expect(
      satori(arc({ '--satori-text-path': 'outline(#missing)' }), options)
    ).rejects.toThrow('#missing')
    await expect(
      satori(arc({ '--satori-text-path': 'polygon(0 0, 10px 10px)' }), options)
    ).rejects.toThrow('polygon()')
    await expect(
      satori(arc({ '--satori-text-path': 'circle(nope)' }), options)
    ).rejects.toThrow('--satori-text-path')
  })
})
