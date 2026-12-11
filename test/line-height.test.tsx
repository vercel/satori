import { it, describe, expect } from 'vitest'

import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

describe('line-height', () => {
  let fonts
  initFonts((f) => (fonts = f))
  it('should work correctly', async () => {
    const svgs = await Promise.all(
      [1, '1'].map((lineHeight) =>
        satori(
          <div
            style={{
              margin: 0,
              padding: 0,
              fontSize: '30px',
              width: '100px',
              height: '100px',
              background: 'white',
              lineHeight,
            }}
          >
            Hello I am some text that is here.
          </div>,
          { width: 100, height: 100, fonts, embedFont: true }
        )
      )
    )

    for (const svg of svgs) {
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    }
  })

  it('should round the metrics of the font for line-height: normal', async () => {
    let height = 0
    await satori(
      <div style={{ display: 'flex', fontSize: 16, lineHeight: 'normal' }}>
        <div key='text'>Text</div>
      </div>,
      {
        width: 100,
        height: 100,
        fonts,
        onNodeDetected: (node) => {
          if (node.key) height = node.height
        },
      }
    )
    // Like Chrome, the ascent of Roboto, 14.84px, and its descent, 3.91px,
    // are rounded.
    expect(height).toBe(19)
  })
})
