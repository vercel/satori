import { it, describe, expect } from 'vitest'

import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

describe('clipPath', () => {
  let fonts
  initFonts((f) => (fonts = f))

  it.each([
    ['right center', 180, 50],
    ['top center', 90, 0],
    ['bottom center', 90, 100],
    ['center 20px', 90, 20],
    ['20px center', 20, 50],
    ['center right', 180, 50],
    ['center top', 90, 0],
  ])(
    'should resolve center in %s on the correct axis',
    async (position, x, y) => {
      for (const shape of ['circle(20px', 'ellipse(20px 10px']) {
        const svg = await satori(
          <div
            style={{
              width: 180,
              height: 100,
              backgroundColor: 'red',
              clipPath: `${shape} at ${position})`,
            }}
          />,
          { width: 180, height: 100, fonts }
        )
        expect(svg).toContain(`cx="${x}" cy="${y}"`)
      }
    }
  )

  it('should render clip-path', async () => {
    const svgs = await Promise.all(
      [
        'circle(20px)',
        'circle(20% at bottom left)',
        'ellipse(10px 0.625em at 10% 20%)',
        'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
        `path('M 0 200 L 0,75 A 5,5 0,0,1 150,75 L 200 200 z')`,
        'inset(10px 20px)',
        'inset(0.5rem round 20% 1em 1rem 2px)',
      ].map((clipPath) =>
        satori(
          <div
            style={{
              height: '100%',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#fff',
              clipPath,
              fontSize: 32,
              fontWeight: 600,
            }}
          >
            <div style={{ marginTop: 40 }}>Hello, World</div>
          </div>,
          {
            width: 100,
            height: 100,
            fonts,
          }
        )
      )
    )

    for (const svg of svgs) expect(await toImage(svg)).toMatchImageSnapshot()
  })

  it('should make clip-path compatible with overflow', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#fff',
          overflow: 'hidden',
          clipPath: 'circle(60px)',
          fontSize: 32,
          fontWeight: 600,
        }}
      >
        <div>Lynnnnnnnnnnnnnnnnnnnnn</div>
      </div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )

    expect(await toImage(svg)).toMatchImageSnapshot()
  })

  it('should respect the position value', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#fff',
          clipPath: 'circle(30px at 20px 30%)',
          fontSize: 32,
          fontWeight: 600,
        }}
      >
        <div>Lynnnnnnnnnnnnnnnnnnnnn</div>
      </div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )

    expect(await toImage(svg)).toMatchImageSnapshot()
  })

  it('should respect left and top', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#ee7621',
          fontSize: 32,
          fontWeight: 600,
        }}
      >
        <div
          style={{
            height: 20,
            width: 20,
            clipPath: 'circle(5px at 5px 5px)',
            background: 'red',
          }}
        ></div>
      </div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )

    expect(await toImage(svg)).toMatchImageSnapshot()
  })

  it('should not reference itself', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 100,
          height: 100,
          background: '#111',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 80,
            height: 80,
            clipPath: 'circle(40px)',
          }}
        >
          <svg width='80' height='80' viewBox='0 0 80 80'>
            <rect width='80' height='80' fill='#0af' />
          </svg>
        </div>
      </div>,
      { width: 100, height: 100, fonts }
    )

    // Renderers like librsvg drop clip paths that reference themselves, and
    // the clip paths that reference those.
    for (const [, id, reference] of svg.matchAll(
      /<clipPath id="([^"]+)"[^>]*?clip-path="url\(#([^)]+)\)"/g
    )) {
      expect(reference).not.toBe(id)
    }
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should support math functions in polygons', async () => {
    const render = (clipPath: string) =>
      satori(
        <div
          style={{ width: 100, height: 100, background: 'red', clipPath }}
        />,
        { width: 100, height: 100, fonts }
      )
    expect(
      await render(
        'polygon(0 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%)'
      )
    ).toBe(await render('polygon(0 0, 100% 0, 100% 80px, 80px 100%, 0 100%)'))
  })

  it('should clip with clip-path in elements that clip their content', async () => {
    const svg = await satori(
      <div
        style={{ display: 'flex', width: 100, height: 100, overflow: 'hidden' }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            background: 'red',
            transform: 'rotate(90deg)',
            clipPath: 'polygon(0 0, 100% 0, 0 100%)',
          }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should also clip descendants of nested clipping groups in groups', async () => {
    // librsvg ignores `clip-path` on a <clipPath>, so the ancestors' clips are
    // applied with groups where a chained clip is used.
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 100,
          height: 100,
          overflow: 'hidden',
          clipPath: 'circle(40px)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            display: 'flex',
            width: 100,
            height: 100,
            overflow: 'hidden',
          }}
        >
          <div style={{ width: 100, height: 100, background: 'red' }} />
        </div>
      </div>,
      { width: 100, height: 100, fonts }
    )
    const chained = [
      ...svg.matchAll(/<clipPath id="([^"]+)" clip-path="url\(#([^)]+)\)"/g),
    ]
    expect(chained.length).toBeGreaterThan(0)
    let used = 0
    for (const [, id, parent] of chained) {
      const uses = [
        ...svg.matchAll(
          new RegExp(`<[a-z]+[^>]*clip-path="url\\(#${id}\\)"`, 'g')
        ),
      ]
      used += uses.length
      for (const use of uses) {
        expect(svg.slice(0, use.index)).toMatch(
          new RegExp(`<g clip-path="url\\(#${parent}\\)">$`)
        )
      }
    }
    expect(used).toBeGreaterThan(0)
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })
})
