import { it, describe, expect } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

describe('writingMode', () => {
  let fonts
  initFonts((f) => (fonts = f))

  it('should turn the content of vertical and sideways elements', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 300,
          height: 200,
          background: '#fff',
          gap: 8,
          padding: 8,
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            writingMode: 'vertical-rl',
            fontSize: 20,
            background: '#dde',
          }}
        >
          VERTICAL RL
        </div>
        <div
          style={{
            display: 'flex',
            writingMode: 'sideways-lr',
            fontSize: 20,
            background: '#edd',
          }}
        >
          SIDEWAYS LR
        </div>
        <div
          style={{
            display: 'flex',
            writingMode: 'vertical-rl',
            height: 150,
            padding: 6,
            fontSize: 16,
            background: '#ded',
          }}
        >
          Lines of text that wrap in the height
        </div>
        <div style={{ display: 'flex', fontSize: 14 }}>after</div>
      </div>,
      { width: 300, height: 200, fonts }
    )
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('should size the element by its turned content', async () => {
    const sizes: Record<string, [number, number]> = {}
    await satori(
      <div style={{ display: 'flex', width: 300, height: 200 }}>
        <div
          key='vertical'
          style={{ display: 'flex', writingMode: 'vertical-rl', fontSize: 20 }}
        >
          <div style={{ display: 'flex', width: 120, height: 30 }} />
        </div>
      </div>,
      {
        width: 300,
        height: 200,
        fonts,
        onNodeDetected: (node) => {
          if (node.key) sizes[node.key as string] = [node.width, node.height]
        },
      }
    )
    expect(sizes.vertical).toEqual([30, 120])
  })
})
