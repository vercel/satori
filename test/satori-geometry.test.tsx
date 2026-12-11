import { it, describe, expect } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { toImage } from './utils.js'
import satori from '../src/index.js'

// The Satori extensions that change shapes: --satori-long-shadow and
// --satori-warp (spec/index.html).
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
