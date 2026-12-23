import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { paginate } from '../src/pdf.js'

describe('css-break-3 §5.4 box-decoration-break', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('slice: no extra padding at the broken edge', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, padding: 24, boxDecorationBreak: 'slice' }}>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, breakBefore: 'page' }}>b</div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBe(2)
    const y = pages[1].textRuns?.find((r) => r.str.includes('b'))?.y ?? 99
    expect(y).toBeLessThan(24)
  })

  it('clone: each fragment has padding at the block-start', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, padding: 24, boxDecorationBreak: 'clone' }}>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, breakBefore: 'page' }}>b</div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBe(2)
    const y = pages[1].textRuns?.find((r) => r.str.includes('b'))?.y ?? 0
    expect(y).toBeGreaterThanOrEqual(20)
  })

  it('css-break-3 §5.2: clone does not add block margin as page chrome', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, marginTop: 40 }}>
        <div style={{ padding: 24, boxDecorationBreak: 'clone' }}>
          <div style={{ height: 20 }}>a</div>
          <div style={{ height: 20, breakBefore: 'page' }}>b</div>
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
    expect(pages.length).toBe(2)
    const y = pages[1].textRuns?.find((r) => r.str.includes('b'))?.y ?? 0
    expect(y).toBeGreaterThanOrEqual(20)
  })
})
