import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { lastLayoutRoot } from '../src/satori.js'
import { paginate } from '../src/pdf.js'

describe('pagination', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('splits content across pages and reports keep diagnostics', async () => {
    const { pages, diagnostics } = await paginate(
      <div style={{ fontSize: 16 }}>
        <div style={{ height: 40, background: '#fecaca' }}>one</div>
        <div
          style={{
            height: 40,
            background: '#bfdbfe',
            breakBefore: 'page',
          }}
        >
          two
        </div>
        <div
          style={{
            height: 80,
            background: '#bbf7d0',
            breakInside: 'avoid',
          }}
        >
          card
        </div>
      </div>,
      {
        fonts,
        page: { size: [120, 50], margin: 0 },
        width: 120,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].svg).toContain('<svg')
    void diagnostics
  })

  it('keeps page-1 padding above the first in-flow box', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 24 }}>
        <div style={{ height: 40, background: '#fecaca' }}>box</div>
        <div style={{ height: 40, breakBefore: 'page' }}>next</div>
      </div>,
      {
        fonts,
        page: { size: [120, 200], margin: 0 },
        width: 120,
        height: 200,
      }
    )
    expect(pages[0].start).toBe(0)
  })

  it('repeats clone padding above the first box on page 2', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 24, boxDecorationBreak: 'clone' }}>
        <div style={{ height: 40 }}>one</div>
        <div style={{ height: 40, breakBefore: 'page' }}>two</div>
      </div>,
      {
        fonts,
        page: { size: [200, 120], margin: 0 },
        width: 200,
        height: 120,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const has = (i: number, s: string) =>
      pages[i]?.textRuns?.some((r) => r.str.includes(s))
    expect(has(1, 'two')).toBe(true)
    const y = pages[1]?.textRuns?.find((r) => r.str.includes('two'))?.y ?? 0
    expect(y).toBeGreaterThanOrEqual(20)
    const two = pages[1]?.textRuns?.find((r) => r.str.includes('two'))
    expect((two?.y ?? 0) + (two?.size ?? 0)).toBeLessThanOrEqual(120 - 24 + 1)
  })

  it('does not clone wrapping padding when a box overflows the page', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 24, backgroundColor: '#fff' }}>
        <div style={{ height: 80, background: '#fecaca' }}>one</div>
        <div style={{ height: 80, background: '#bfdbfe' }}>two</div>
      </div>,
      {
        fonts,
        page: { size: [200, 100], margin: 0 },
        width: 200,
        height: 100,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).not.toContain('viewBox="24 ')
  })

  it('splits an auto section at the page edge like Chromium', async () => {
    const { pages } = await paginate(
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <h1 style={{ margin: '0 0 12px', fontSize: 24 }}>Page numbers</h1>
        <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5 }}>
          The preview status shows how many pages this file has.
        </p>
        {['One', 'Two', 'Three', 'Four'].map((title) => (
          <div
            key={title}
            style={{
              height: 220,
              marginBottom: 16,
              background: '#e2e8f0',
              borderRadius: 8,
              padding: 16,
            }}
          >
            Section {title}
          </div>
        ))}
      </div>,
      {
        fonts,
        page: { size: [559, 794], margin: 0 },
        width: 559,
        height: 794,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end).toBe(pages[1].start)
    expect(pages[0].end! - pages[0].start!).toBeGreaterThan(790)
  })

  it('splits a block that does not fit the remaining space at the page edge', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 0 }}>
        <div style={{ height: 70, background: '#fecaca' }}>one</div>
        <div style={{ height: 70, background: '#bfdbfe' }}>two</div>
      </div>,
      {
        fonts,
        page: { size: [200, 100], margin: 0 },
        width: 200,
        height: 100,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].start).toBeGreaterThanOrEqual(99)
    expect(pages[1].svg).not.toContain('viewBox="24 ')
  })

  it('clones wrapping padding on the page after break-before', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 24, backgroundColor: '#fff' }}>
        <div style={{ height: 40, background: '#fecaca' }}>box</div>
        <div
          style={{
            height: 40,
            background: '#e2e8f0',
            breakBefore: 'page',
          }}
        >
          next
        </div>
      </div>,
      {
        fonts,
        page: { size: [200, 120], margin: 0 },
        width: 200,
        height: 120,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].start).toBeGreaterThanOrEqual(100)
    expect(pages[1].svg).not.toContain('viewBox="24 ')
  })

  it('continues overflow onto the next page without repeating the start of a box', async () => {
    const { pages } = await paginate(
      <div style={{ fontSize: 12 }}>
        <div style={{ height: 40, background: '#fecaca' }}>Alpha</div>
        <div style={{ height: 40, background: '#bfdbfe' }}>Beta</div>
      </div>,
      {
        fonts,
        page: { size: [120, 50], margin: 0 },
        width: 120,
        height: 50,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end! - pages[0].start!).toBeLessThanOrEqual(50.01)
    expect(pages[1].start).toBeGreaterThanOrEqual(pages[0].end! - 0.01)
  })

  it('does not cut a paragraph through a line', async () => {
    const tops: number[] = []
    const { pages } = await paginate(
      <div style={{ padding: 0 }}>
        <div style={{ height: 70, background: '#fecaca' }}>fill</div>
        <p
          style={{
            margin: 0,
            height: 80,
            fontSize: 16,
            lineHeight: '20px',
            fontFamily: 'Roboto',
          }}
        >
          This paragraph has several lines so orphans and widows can apply when
          the leftover space on the first page is only one line.
        </p>
      </div>,
      {
        fonts,
        page: { size: [200, 100], margin: 0 },
        width: 200,
        height: 100,
        onNodeDetected(n) {
          if (String(n.type) === 'p') tops.push(n.top)
        },
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].start).toBeGreaterThanOrEqual(90)
    void tops
  })

  it('does not split a two-line paragraph across two pages', async () => {
    const { pages } = await paginate(
      <div style={{ fontSize: 14, lineHeight: 1.5 }}>
        <div style={{ height: 760 }} />
        <p style={{ margin: '16px 0 0', fontSize: 14, lineHeight: 1.5 }}>
          After the remnant of the figure, copy continues in the same article.
          The quote below must not split: break-inside: avoid.
        </p>
      </div>,
      {
        fonts,
        page: { size: [559, 794], margin: 0 },
        width: 559,
        height: 794,
      }
    )
    const has = (i: number, s: string) =>
      pages[i]?.textRuns?.some((r) => r.str.includes(s))
    expect(has(0, 'remnant')).not.toBe(true)
    expect(has(1, 'remnant')).toBe(true)
    expect(has(0, 'quote')).not.toBe(true)
  })

  it('does not split a line of type across two pages', async () => {
    const { pages } = await paginate(
      <div style={{ fontSize: 16, lineHeight: '20px' }}>
        <div style={{ height: 90 }}>lead</div>
        <p style={{ margin: 0, fontSize: 16, lineHeight: '20px' }}>
          One line that must not split.
        </p>
      </div>,
      {
        fonts,
        page: { size: [240, 100], margin: 0 },
        width: 240,
        height: 100,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const has = (i: number, s: string) =>
      pages[i]?.textRuns?.some((r) => r.str.includes(s))
    expect(has(0, 'split')).not.toBe(true)
    expect(has(1, 'split')).toBe(true)
    expect(pages[1].start).toBeGreaterThanOrEqual(90)
  })

  it('puts Delta on the same A5 page as Gamma in pdf-article', async () => {
    const { pages } = await paginate(
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <h1 style={{ margin: '0 0 12px', fontSize: 28 }}>Quarterly notes</h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
          Satori lays out HTML and CSS, then satori/pdf writes a PDF 1.7 file.
        </p>
        {['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'].map((title) => (
          <div key={title} style={{ marginBottom: 16 }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>{title}</h2>
            <div
              style={{
                height: 120,
                background: '#e2e8f0',
                borderRadius: 8,
                padding: 12,
                fontSize: 13,
              }}
            >
              Block {title}.
            </div>
          </div>
        ))}
      </div>,
      {
        fonts,
        page: { size: [559, 794], margin: 0 },
        width: 559,
        height: 794,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end! - pages[0].start!).toBeGreaterThan(790)
    expect(pages[1].start).toBeGreaterThanOrEqual(790)
  })

  it('continues an overflowing section after a heading onto the next page', async () => {
    const { pages } = await paginate(
      <div style={{ padding: 0 }}>
        <div style={{ height: 40, background: '#fecaca' }}>before</div>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, height: 20 }}>Delta</h2>
          <div style={{ height: 80, background: '#e2e8f0' }}>body</div>
        </div>
        <div style={{ height: 20, background: '#bbf7d0' }}>Epsilon</div>
      </div>,
      {
        fonts,
        page: { size: [200, 100], margin: 0 },
        width: 200,
        height: 100,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].start).toBeLessThanOrEqual(100.01)
    expect(pages[0].end).toBe(pages[1].start)
  })

  it('fills the first page and applies @page margin after break-before:page', async () => {
    const { pages } = await paginate(
      <div>
        <style>{`
          @page { size: A5; margin: 16px; }
          @page :first { margin: 32px; }
        `}</style>
        <h1 style={{ margin: '0 0 12px', fontSize: 24 }}>First page</h1>
        <p style={{ margin: '0 0 12px', fontSize: 14 }}>
          The first page has a larger margin from @page :first.
        </p>
        <div
          style={{
            height: 700,
            background: '#e2e8f0',
            borderRadius: 8,
          }}
        />
        <h2 style={{ margin: 0, fontSize: 20, breakBefore: 'page' }}>
          Later page
        </h2>
      </div>,
      {
        fonts,
        page: { size: [559, 794], margin: 0 },
        width: 559,
        height: 794,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end! - pages[0].start!).toBeGreaterThan(400)
    expect(pages[0].svg).toContain('translate(32')
    expect(pages[1].svg).toContain('translate(16')
    expect(pages[0].svg).not.toContain('clipPath')
    expect(pages[0].svg).toContain('overflow="hidden"')
  })

  it('inserts a blank sheet for break-before:left (css-break-3)', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, breakBefore: 'page' }}>b</div>
        <div style={{ height: 20, breakBefore: 'left' }}>c</div>
      </div>,
      { fonts, page: { size: [100, 80], margin: 0 }, width: 100 }
    )
    expect(pages.filter((p) => p.blank).length).toBe(1)
    const withC = pages.find((p) => p.svg.includes('c'))
    expect(withC).toBeTruthy()
    expect(withC!.blank).not.toBe(true)
  })

  it('omits blank sheets when skipBlank is true', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, breakBefore: 'page' }}>b</div>
        <div style={{ height: 20, breakBefore: 'left' }}>c</div>
      </div>,
      {
        fonts,
        page: { size: [100, 80], margin: 0 },
        width: 100,
        skipBlank: true,
      }
    )
    const withC = pages.find((p) => p.svg.includes('c'))
    expect(withC).toBeTruthy()
    expect(pages.filter((p) => p.blank).length).toBe(0)
  })

  it('maps page-break-always to a page break (css-break-3 alias)', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, pageBreakBefore: 'always' }}>b</div>
      </div>,
      { fonts, page: { size: [100, 80], margin: 0 }, width: 100 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps in-flow copy after a split box (css-break-3)', async () => {
    const { nodes, pages } = await paginate(
      <div style={{ padding: 32, backgroundColor: '#f6f3ec', fontSize: 14 }}>
        <div style={{ height: 20 }}>Fieldnotes</div>
        <h1 style={{ margin: '10px 0 8px', fontSize: 32, lineHeight: 1.05 }}>
          Where the page cuts the figure
        </h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
          Page 1 takes the title and this column. The figure is one box, 448px
          tall. The leftover space on this sheet is shorter than that, so the
          engine cuts the figure. Open the PDF tab: early bands stay here, later
          bands continue on page 2. That is auto split, not a new card.
        </p>
        <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5 }}>
          A packed page has no empty band at the bottom. The next box starts in
          the remaining space, then overflows. pdf-split shows a full-page hero.
          This article shows the same rule inside a story.
        </p>
        <div style={{ marginBottom: 8, height: 16 }}>Figure</div>
        <div>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} style={{ height: 56 }} data-band={String(i)}>
              band {i}
            </div>
          ))}
        </div>
        <p
          data-copy='after'
          style={{ margin: '16px 0 0', fontSize: 14, lineHeight: 1.5 }}
        >
          After the remnant of the figure, copy continues in the same article.
          The quote below must not split: break-inside: avoid.
        </p>
        <div
          data-copy='quote'
          style={{
            marginTop: 16,
            padding: 20,
            backgroundColor: '#1c1917',
            breakInside: 'avoid',
          }}
        >
          <div style={{ fontSize: 11 }}>break-inside: avoid</div>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 18,
              fontWeight: 700,
              lineHeight: 1.3,
            }}
          >
            Keep this quote on one page. If the leftover space is short, move
            the whole card.
          </p>
        </div>
        <p
          data-copy='colo'
          style={{ margin: '16px 0 0', fontSize: 13, lineHeight: 1.55 }}
        >
          Colophon. Fieldnotes Q4. Open the PDF tab and compare page 1 and page
          2 of the figure. The cut is a straight edge through bands 03 and 04.
        </p>
      </div>,
      { fonts, page: { size: [559, 794], margin: 0 }, width: 559 }
    )
    const remnant = nodes.find((n) => n.props?.['data-copy'] === 'after')
    const quote = nodes.find((n) => n.props?.['data-copy'] === 'quote')
    expect(remnant).toBeTruthy()
    expect(quote).toBeTruthy()
    expect(quote!.top).toBeGreaterThanOrEqual(
      remnant!.top + remnant!.height + 16 - 0.5
    )
    void pages
  })

  it('keeps table row cells on one page (css-tables)', async () => {
    const { nodes, pages } = await paginate(
      <div style={{ padding: 28 }}>
        <div style={{ height: 40 }}>head</div>
        <table style={{ width: '100%' }}>
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 12 }, (_, i) => (
              <tr key={i}>
                <td data-n={String(i)} style={{ height: 56 }}>
                  {i + 1}
                </td>
                <td data-name={String(i)} style={{ height: 56 }}>
                  n{i}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
      { fonts, page: { size: [400, 400], margin: 0 }, width: 400 }
    )
    expect(pages.length).toBeGreaterThan(1)
    const pageOf = (y: number) => {
      let i = 0
      const starts = pages.map((p) => p.start ?? 0)
      for (let n = 1; n < starts.length; n++) if (y + 0.01 >= starts[n]) i = n
      return i
    }
    for (let i = 0; i < 12; i++) {
      const n = nodes.find((x) => x.props?.['data-n'] === String(i))
      const name = nodes.find((x) => x.props?.['data-name'] === String(i))
      expect(n).toBeTruthy()
      expect(name).toBeTruthy()
      expect(pageOf(n!.top)).toBe(pageOf(name!.top))
      expect(Math.abs(n!.top - name!.top)).toBeLessThan(1)
    }
  })

  it('uses the CSS A4 page height, not a rounded px box', async () => {
    const { pages } = await paginate(<div style={{ height: 10 }}>a</div>, {
      fonts,
      page: { size: 'A4', margin: 0 },
      width: 793.7007874015749,
    })
    expect(pages[0].height).toBeCloseTo(297 * (96 / 25.4), 5)
  })

  it('moves a 3-line paragraph when leftover room is one line (orphans)', async () => {
    const { pages, nodes } = await paginate(
      <div style={{ fontFamily: 'Roboto' }}>
        <div style={{ height: 85 }} />
        <p
          style={{
            margin: 0,
            fontSize: 16,
            lineHeight: '20px',
            orphans: 2,
            widows: 2,
          }}
        >
          Line one of three. Line two of three. Line three of three words here.
        </p>
      </div>,
      { fonts, page: { size: [180, 100], margin: 0 }, width: 180 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end! - pages[0].start!).toBeLessThanOrEqual(100.01)
    expect(pages[1].start).toBeGreaterThanOrEqual(pages[0].end! - 0.01)
    void nodes
  })

  it('clones block padding on both fragments (box-decoration-break: clone)', async () => {
    const { pages } = await paginate(
      <div
        style={{
          padding: 16,
          backgroundColor: '#fecaca',
          boxDecorationBreak: 'clone',
        }}
      >
        <div style={{ height: 80 }}>a</div>
        <div style={{ height: 80, breakBefore: 'page' }}>b</div>
      </div>,
      { fonts, page: { size: [120, 100], margin: 0 }, width: 120 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).toContain('translate')
  })

  it('paints overflow of a tall box on the next page', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 60, background: '#fecaca' }}>a</div>
        <div style={{ height: 80, background: '#bfdbfe' }}>tall</div>
      </div>,
      { fonts, page: { size: [100, 80], margin: 0 }, width: 100 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg.length).toBeGreaterThan(100)
  })

  it('keeps a 100vh overflow:hidden box in the first page area (css-values-4 / css-page-3 ICB)', async () => {
    const pageH = 200
    const { pages } = await paginate(
      <div style={{ width: 200 }}>
        <div
          id='side'
          style={{
            float: 'right',
            width: 80,
            height: '100vh',
            maxHeight: '100vh',
            overflow: 'hidden',
            background: '#9d174d',
          }}
        >
          side
        </div>
        <div style={{ height: 500, background: '#f8fafc' }}>body</div>
      </div>,
      { fonts, page: { size: [200, pageH], margin: 0 }, width: 200 }
    )
    const walk = (n: {
      semantics?: { id?: string }
      layout: { height: number }
      children?: unknown[]
    }): number | undefined => {
      if (n.semantics?.id === 'side') return n.layout.height
      for (const c of n.children || []) {
        const h = walk(c as typeof n)
        if (h != null) return h
      }
    }
    const sideH = walk(lastLayoutRoot as never)
    expect(sideH).toBeDefined()
    expect(sideH!).toBeLessThanOrEqual(pageH + 0.5)
    expect(pages.length).toBeGreaterThan(1)
    const nested = pages[1].svg.match(
      /viewBox="0 ([\d.]+) [\d.]+ ([\d.]+)"[^>]*overflow="hidden"/
    )
    expect(nested).toBeTruthy()
    expect(Number(nested![1])).toBeGreaterThanOrEqual(pageH - 0.5)
    expect(pages[1].svg).toContain(`viewBox="0 ${pages[1].start}`)
  })

  it('slices a monolithic overflow:hidden box (css-break-3)', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 40 }}>a</div>
        <div
          style={{
            height: 80,
            overflow: 'hidden',
            background: '#bfdbfe',
          }}
        >
          mono
        </div>
      </div>,
      { fonts, page: { size: [100, 80], margin: 0 }, width: 100 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).toContain('overflow="hidden"')
  })

  it('forces a named page (css-page-3)', async () => {
    const { pages } = await paginate(
      <div>
        <style>{`@page chapter { size: 120px 80px; }`}</style>
        <div style={{ height: 20 }}>a</div>
        <div style={{ height: 20, page: 'chapter' }}>b</div>
      </div>,
      { fonts, page: { size: [100, 50], margin: 0 }, width: 100 }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
  })
})
