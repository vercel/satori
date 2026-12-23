import { describe, expect, it } from 'vitest'
import Sharp from 'sharp'
import { initFonts, toImage } from './utils.js'
import { lastLayoutRoot } from '../src/satori.js'
import { paginate } from '../src/pdf.js'

describe('css-overflow-3 / css-page-3 paged media', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('css-overflow-3: overflow:hidden and height:100vh does not paint on page 2', async () => {
    const pageH = 100
    const { pages } = await paginate(
      <div style={{ width: 80, background: '#ffffff' }}>
        <div
          style={{
            float: 'right',
            width: 30,
            height: '100vh',
            overflow: 'hidden',
            background: '#9d174d',
          }}
        >
          <div style={{ height: 300, background: '#9d174d' }}>side</div>
        </div>
        <div style={{ height: 250, background: '#ffffff' }}>body</div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, pageH], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    const png = await toImage(pages[1].svg, 80)
    const { data, info } = await Sharp(png)
      .raw()
      .toBuffer({ resolveWithObject: true })
    const x = info.width - 4
    const i = (2 * info.width + x) * info.channels
    expect(data[i]).toBeGreaterThan(140)
    expect(data[i + 1]).toBeGreaterThan(140)
  })

  it('css-break-3 §5.5: overflow:visible in-flow paint continues on page 2', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, overflow: 'visible' }}>
        <div
          style={{
            height: 40,
            overflow: 'visible',
            background: '#ffffff',
          }}
        >
          <div style={{ height: 160, background: '#2563eb' }}>spill</div>
        </div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    const png = await toImage(pages[1].svg, 80)
    const { data, info } = await Sharp(png)
      .raw()
      .toBuffer({ resolveWithObject: true })
    const i = (4 * info.width + 8) * info.channels
    expect(data[i + 2]).toBeGreaterThan(100)
  })

  it('css-page-3 §3: 100vh equals the first page area', async () => {
    const pageH = 120
    await paginate(
      <div style={{ width: 80 }}>
        <div
          id='vh'
          style={{ height: '100vh', width: 40, background: '#111' }}
        />
        <div style={{ height: 80 }} />
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, pageH], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const walk = (
      n: {
        semantics?: { id?: string }
        layout: { height: number }
        children: unknown[]
      },
      out: number[]
    ) => {
      if (n.semantics?.id === 'vh') out.push(n.layout.height)
      for (const c of n.children) walk(c as typeof n, out)
    }
    const heights: number[] = []
    walk(lastLayoutRoot as never, heights)
    expect(heights[0]).toBeCloseTo(pageH, 0)
  })

  it('css-overflow-3: engine root overflow is visible in paged media', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, overflow: 'visible' }}>
        <div style={{ height: 40, background: '#fff' }}>
          <div style={{ height: 140, background: '#16a34a' }}>out</div>
        </div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[1].svg).toMatch(/16a34a|#16a34a|rgb\(22,\s*163,\s*74\)/)
  })

  it('pdf page clip uses the full fragmentainer height', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, overflow: 'visible' }}>
        <div style={{ height: 40, background: '#fff' }}>
          <div style={{ height: 140, background: '#16a34a' }}>out</div>
        </div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[1].end - pages[1].start).toBeCloseTo(80, 0)
    expect(pages[1].svg).toMatch(/viewBox="0 [^"]+ 80"/)
  })
})
