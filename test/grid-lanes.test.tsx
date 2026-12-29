import { it, describe, expect } from 'vitest'

import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

declare module 'react' {
  interface CSSProperties {
    flowTolerance?: string | number
    /** Taffy / older drafts. CSS Grid 3 uses `flow-tolerance`. */
    fitTolerance?: string | number
  }
}

const colors = [
  '#e11d48',
  '#2563eb',
  '#16a34a',
  '#9333ea',
  '#ea580c',
  '#0891b2',
]

function Cell({ i = 0, height, style, children }: any) {
  return (
    <div
      style={{
        background: colors[i % colors.length],
        color: 'white',
        fontSize: 14,
        padding: 4,
        height,
        ...style,
      }}
    >
      {children ?? String(i + 1)}
    </div>
  )
}

describe('grid-lanes', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const render = async (element: any, width = 200, height = 200) =>
    toImage(await satori(element, { width, height, fonts }), width)

  it('should pack mixed-height items into column lanes', async () => {
    const heights = [40, 80, 50, 30, 70, 45]
    const image = await render(
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 8,
          padding: 8,
          background: '#eee',
        }}
      >
        {heights.map((height, i) => (
          <Cell key={i} i={i} height={height} />
        ))}
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should pack into row lanes when only rows are defined', async () => {
    const widths = [40, 80, 50, 30, 70, 45]
    const image = await render(
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateRows: '1fr 1fr',
          gap: 8,
          padding: 8,
          background: '#eee',
        }}
      >
        {widths.map((width, i) => (
          <Cell key={i} i={i} style={{ width, height: '100%' }} />
        ))}
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should honor spanning items', async () => {
    const image = await render(
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 6,
          padding: 6,
          background: '#ddd',
        }}
      >
        <Cell i={0} height={40} style={{ gridColumn: 'span 2' }} />
        <Cell i={1} height={60} />
        <Cell i={2} height={30} />
        <Cell i={3} height={50} />
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should pack densely when grid-auto-flow is dense', async () => {
    const image = await render(
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateColumns: '1fr 1fr 1fr',
          gridAutoFlow: 'dense',
          gap: 6,
          padding: 6,
          background: '#ddd',
        }}
      >
        <Cell i={0} height={80} style={{ gridColumn: 'span 2' }} />
        <Cell i={1} height={30} />
        <Cell i={2} height={30} />
        <Cell i={3} height={40} />
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should apply flow-tolerance: infinite as in-order placement', async () => {
    const heights = [40, 80, 50, 30]
    const image = await render(
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateColumns: '1fr 1fr 1fr',
          flowTolerance: 'infinite',
          gap: 8,
          padding: 8,
          background: '#eee',
        }}
      >
        {heights.map((height, i) => (
          <Cell key={i} i={i} height={height} />
        ))}
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should treat fit-tolerance as flow-tolerance', async () => {
    const heights = [40, 80, 50, 30]
    const withFlow = (tolerance: {
      flowTolerance?: string
      fitTolerance?: string
    }) => (
      <div
        style={{
          display: 'grid-lanes',
          width: '100%',
          height: '100%',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 8,
          padding: 8,
          background: '#eee',
          ...tolerance,
        }}
      >
        {heights.map((height, i) => (
          <Cell key={i} i={i} height={height} />
        ))}
      </div>
    )
    const a = await render(withFlow({ flowTolerance: 'infinite' }))
    const b = await render(withFlow({ fitTolerance: 'infinite' }))
    expect(a).toEqual(b)
  })

  it('should support inline-grid-lanes', async () => {
    const image = await render(
      <div style={{ width: '100%', height: '100%', background: '#f8f8f8' }}>
        <div
          style={{
            display: 'inline-grid-lanes',
            gridTemplateColumns: '60px 60px',
            gap: 4,
          }}
        >
          <Cell i={0} height={30} />
          <Cell i={1} height={50} />
          <Cell i={2} height={20} />
        </div>
      </div>
    )
    expect(image).toMatchImageSnapshot()
  })

  it('should apply @supports (display: grid-lanes)', async () => {
    const svg = await satori(
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
        }}
      >
        <style>{`@supports (display: grid-lanes) { .ok { color: red } }`}</style>
        <div className='ok'>lanes</div>
      </div>,
      { width: 100, height: 40, fonts }
    )
    expect(svg).toContain('fill="red"')
  })
})
