import { it, describe, expect } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

// `element(#id)` in background-image and mask-image.
describe('element()', () => {
  let fonts
  initFonts((f) => (fonts = f))

  it('should tile and scale another element as a background', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 300,
          height: 200,
          background: '#f4f1ea',
        }}
      >
        <div
          id='tile'
          style={{
            position: 'absolute',
            left: -400,
            top: 0,
            display: 'flex',
            padding: 2,
            fontSize: 14,
            color: '#1b2a6b',
          }}
        >
          RUN·
        </div>
        <div
          style={{
            position: 'absolute',
            left: 10,
            top: 10,
            width: 280,
            height: 90,
            backgroundImage: 'element(#tile)',
          }}
        />
        <div
          id='word'
          style={{
            position: 'absolute',
            left: 10,
            top: 110,
            display: 'flex',
            fontSize: 70,
            lineHeight: 1,
            color: '#e5322b',
          }}
        >
          LOOP
        </div>
        <div
          style={{
            position: 'absolute',
            left: 220,
            top: 120,
            width: 70,
            height: 70,
            backgroundImage: 'element(#word)',
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
          }}
        />
      </div>,
      { width: 300, height: 200, fonts }
    )
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('should mask with the alpha of another element', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 300,
          height: 120,
          background: '#f4f1ea',
        }}
      >
        <div
          id='mask'
          style={{
            position: 'absolute',
            left: -600,
            top: 0,
            display: 'flex',
            fontSize: 100,
            lineHeight: 1,
            color: '#000',
          }}
        >
          MASK
        </div>
        <div
          style={{
            position: 'absolute',
            left: 10,
            top: 10,
            width: 280,
            height: 100,
            background:
              'repeating-linear-gradient(45deg, #1b2a6b 0 6px, #e5322b 6px 12px)',
            maskImage: 'element(#mask)',
            maskSize: '100% 100%',
            maskRepeat: 'no-repeat',
          }}
        />
      </div>,
      { width: 300, height: 120, fonts }
    )
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('css-images-4: an off-image element() source does not grow the SVG', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 200,
          height: 100,
          background: '#120c1c',
        }}
      >
        <div
          id='word'
          style={{
            position: 'absolute',
            top: 100,
            left: 0,
            width: 200,
            height: 80,
            color: '#000',
            fontSize: 40,
          }}
        >
          Summit
        </div>
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 0,
            width: 200,
            height: 80,
            background: '#7b3f61',
            maskImage: 'element(#word)',
            maskRepeat: 'no-repeat',
          }}
        />
      </div>,
      { width: 200, height: 100, fonts }
    )
    expect(svg).toMatch(/height="100"/)
    expect(svg).not.toMatch(/height="180"/)
  })

  it('should throw for an element that does not exist', async () => {
    await expect(
      satori(
        <div
          style={{
            display: 'flex',
            width: 100,
            height: 100,
            backgroundImage: 'element(#nothing)',
          }}
        />,
        { width: 100, height: 100, fonts }
      )
    ).rejects.toThrow('#nothing')
  })

  it('should not write ids with quotes or brackets into the markup', async () => {
    const id = 'a"onload="alert(1)"<b>&c'.replace(/[()]/g, '')
    const svg = await satori(
      <div style={{ display: 'flex', width: 100, height: 100 }}>
        <div
          id={id}
          style={{ display: 'flex', width: 20, height: 20, background: 'red' }}
        />
        <div
          style={{
            width: 60,
            height: 60,
            backgroundImage: `element(#${id})`,
          }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(svg).not.toMatch(/onload\s*=/)
    expect(svg).not.toContain('<b>')
    expect(svg).not.toContain('data-satori-element')
    const group = /<g id="(satori_el-[^"]+)"/.exec(svg)?.[1]
    expect(group).toMatch(/^satori_el-[\w-]+$/)
    expect(svg).toContain(`href="#${group}"`)
  })

  it('should keep ids apart that differ only in escaped characters', async () => {
    const svg = await satori(
      <div style={{ display: 'flex', width: 100, height: 100 }}>
        <div id='a.b' style={{ width: 10, height: 10, background: 'red' }} />
        <div id='a_b' style={{ width: 10, height: 10, background: 'blue' }} />
        <div
          style={{ width: 40, height: 40, backgroundImage: 'element(#a.b)' }}
        />
        <div
          style={{ width: 40, height: 40, backgroundImage: 'element(#a_b)' }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    const groups = [...svg.matchAll(/<g id="(satori_el-[^"]+)"/g)].map(
      (m) => m[1]
    )
    expect(new Set(groups).size).toBe(2)
  })
})
