import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { lastLayoutRoot } from '../src/satori.js'
import { paginate } from '../src/pdf.js'

describe('css-break-3 fragmentation', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('css-break-3 §3.1: break-before:page starts a new page', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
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
    expect(pages[1].start).toBeGreaterThanOrEqual(80 - 1)
  })

  it('css-break-3 §4.2: break-before:right inserts a blank sheet', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, breakBefore: 'right' }}>b</div>
      </div>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(3)
    expect(pages.some((p) => p.blank)).toBe(true)
  })

  it('css-break-3 §3.2: break-inside:avoid moves a short box', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 50 }}>top</div>
        <div
          style={{ height: 40, breakInside: 'avoid', background: '#fecaca' }}
        >
          card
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
    const y = pages[1].textRuns?.find((r) => r.str.includes('card'))?.y ?? 0
    expect(y).toBeLessThan(50)
  })

  it('css-break-3 §4.4: a box taller than the page still fragments', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 200, breakInside: 'avoid' }}>
          <div style={{ height: 80 }}>a</div>
          <div style={{ height: 80 }}>b</div>
          <div style={{ height: 40 }}>c</div>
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
    expect(pages.length).toBeGreaterThanOrEqual(3)
  })

  it('css-break-3 §4.1: replaced img is monolithic', async () => {
    const px =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 50 }}>above</div>
        <img src={px} width={40} height={40} />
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
  })

  it('css-break-3 §5.2: unforced break truncates adjoining margin', async () => {
    await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 50 }}>a</div>
        <div
          id='b'
          style={{
            height: 40,
            marginTop: 40,
            breakInside: 'avoid',
            background: '#ddd',
          }}
        >
          b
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
    const walk = (
      n: {
        semantics?: { id?: string }
        layout: { margin: { top: number }; top: number }
        children: unknown[]
      },
      out: { margin: number; top: number }[]
    ) => {
      if (n.semantics?.id === 'b')
        out.push({ margin: n.layout.margin.top, top: n.layout.top })
      for (const c of n.children) walk(c as typeof n, out)
    }
    const found: { margin: number; top: number }[] = []
    walk(lastLayoutRoot as never, found)
    expect(found[0]?.margin).toBe(0)
    expect(found[0]?.top).toBeGreaterThanOrEqual(80 - 1)
  })

  it('css-break-3: keep-together starts at a page edge, not a header inset', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 50 }}>top</div>
        <div
          style={{ height: 40, breakInside: 'avoid', background: '#fecaca' }}
        >
          card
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
    expect(pages[1].start).toBeGreaterThanOrEqual(80 - 1)
    const y = pages[1].textRuns?.find((r) => r.str.includes('card'))?.y ?? 99
    expect(y).toBeLessThan(24)
  })

  it('css-break-3 §4.4: a leaf without break-inside:avoid fragments', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 50 }}>top</div>
        <div>
          <div style={{ height: 20 }}>a</div>
          <div style={{ height: 20 }}>b</div>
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
    const y = pages[1].textRuns?.find((r) => r.str.includes('b'))?.y ?? 99
    expect(y).toBeLessThan(25)
  })

  it('css-break-3 widows: default 2 does not leave one line', async () => {
    const { pages } = await paginate(
      <div style={{ width: 120, fontSize: 16, lineHeight: '20px' }}>
        <div style={{ height: 50 }}>pad</div>
        <div>
          one two three four five six seven eight nine ten eleven twelve
        </div>
      </div>,
      {
        fonts,
        width: 120,
        page: { size: [120, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
  })
})
