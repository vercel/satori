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
})
