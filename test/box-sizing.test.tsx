import { it, describe, expect } from 'vitest'

import { toImage } from './utils.js'
import satori from '../src/index.js'
import { lastLayoutRoot } from '../src/satori.js'

// A 40x20 image, red on the left and blue on the right.
const image =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="20" height="20" fill="#e33"/><rect x="20" width="20" height="20" fill="#33e"/></svg>'
  )

describe('box sizing', () => {
  it('should support border-box', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          height: '100%',
          width: '100%',
          backgroundColor: '#e2e2e2',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 50,
            height: 50,
            padding: 10,
            boxSizing: 'border-box',
            backgroundColor: 'purple',
          }}
        >
          <div
            style={{
              height: '100%',
              width: '100%',
              backgroundColor: 'white',
            }}
          />
        </div>
      </div>,
      { width: 100, height: 100, fonts: [] }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should support content-box', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          backgroundColor: '#e2e2e2',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 50,
            height: 50,
            padding: 10,
            boxSizing: 'content-box',
            backgroundColor: 'purple',
          }}
        >
          <div
            style={{
              height: '100%',
              width: '100%',
              backgroundColor: 'white',
            }}
          />
        </div>
      </div>,
      { width: 100, height: 100, fonts: [] }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should default to content-box, also for images', async () => {
    const box = {
      width: 60,
      height: 40,
      padding: 10,
      border: '5px solid black',
      background: 'orange',
    }
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          gap: 10,
          padding: 10,
          alignItems: 'flex-start',
        }}
      >
        <div style={box} />
        <div style={{ ...box, boxSizing: 'border-box' }} />
        <img
          src={image}
          width={60}
          style={{ padding: 6, border: '2px solid black' }}
        />
        <img
          src={image}
          width={60}
          style={{
            padding: 6,
            border: '2px solid black',
            boxSizing: 'border-box',
          }}
        />
        <div
          style={{ width: 40, aspectRatio: 1, padding: 5, background: 'teal' }}
        />
      </div>,
      { width: 400, height: 100, fonts: [] }
    )
    expect(await toImage(svg, 400)).toMatchImageSnapshot()
  })

  it('sizes a 100% child in the content box of a padded flex item', async () => {
    await satori(
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            width: 64,
            height: 64,
            padding: 4,
            backgroundColor: '#fff',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: '#0f172a',
            }}
          />
        </div>
      </div>,
      { width: 200, height: 200, fonts: [] }
    )
    const col = lastLayoutRoot!.children[0]
    const frame = col.children[0]
    const fill = frame.children[0]
    expect(frame.layout.width).toBe(72)
    expect(frame.layout.height).toBe(72)
    expect(frame.layout.padding.left).toBe(4)
    expect(fill.layout.width).toBe(64)
    expect(fill.layout.height).toBe(64)
    expect(fill.layout.left + fill.layout.width).toBeLessThanOrEqual(
      frame.layout.width - frame.layout.padding.right + 0.01
    )
    expect(fill.layout.top + fill.layout.height).toBeLessThanOrEqual(
      frame.layout.height - frame.layout.padding.bottom + 0.01
    )
  })

  it('keeps padding around a 100% child in a 100vh overflow flex column', async () => {
    await satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 262,
          height: '100%',
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: '38px 19px',
        }}
      >
        <div style={{ flex: 1 }} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              padding: 4,
              backgroundColor: '#fff',
              borderRadius: 8,
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                backgroundColor: '#0f172a',
              }}
            />
          </div>
        </div>
      </div>,
      { width: 262, height: 200, fonts: [] }
    )
    const walk = (
      n: {
        layout: { width: number; height: number; padding: { left: number } }
        children: any[]
      },
      acc: typeof n[]
    ) => {
      if (n.layout.padding.left === 4 && Math.abs(n.layout.width - 72) < 20)
        acc.push(n)
      for (const c of n.children) walk(c, acc)
      return acc
    }
    const frames = walk(lastLayoutRoot as never, [])
    const frame = frames[0]
    expect(frame).toBeTruthy()
    const fill = frame!.children[0]
    expect(fill.layout.width).toBe(64)
    expect(fill.layout.height).toBe(64)
    expect(fill.layout.left + fill.layout.width).toBeLessThanOrEqual(
      frame!.layout.width - frame!.layout.padding.right + 0.01
    )
    expect(fill.layout.top + fill.layout.height).toBeLessThanOrEqual(
      frame!.layout.height - frame!.layout.padding.bottom + 0.01
    )
  })
})
