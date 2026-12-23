import { describe, expect, it } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'
import { paginate } from '../src/pdf.js'
import { lastLayoutRoot } from '../src/satori.js'
import { resolveColumnTracks } from '../src/multicol.js'

describe('multi-column', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('resolves column-count and column-width', () => {
    expect(
      resolveColumnTracks(200, {
        columnCount: 2,
        columnWidth: 'auto',
        columnGap: 20,
        columnFill: 'balance',
        columnRuleWidth: 0,
        columnRuleStyle: 'none',
        columnRuleColor: 'black',
      })
    ).toEqual({ count: 2, columnWidth: 90 })
    expect(
      resolveColumnTracks(230, {
        columnCount: 'auto',
        columnWidth: 100,
        columnGap: 10,
        columnFill: 'balance',
        columnRuleWidth: 0,
        columnRuleStyle: 'none',
        columnRuleColor: 'black',
      }).count
    ).toBe(2)
  })

  it('lays out column-count: 2 with a gap', async () => {
    const svg = await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 16,
          fontSize: 14,
          backgroundColor: '#f8fafc',
          height: '100%',
        }}
      >
        <div style={{ background: '#fecaca', height: 40 }}>one</div>
        <div style={{ background: '#bfdbfe', height: 40 }}>two</div>
        <div style={{ background: '#bbf7d0', height: 40 }}>three</div>
        <div style={{ background: '#fde68a', height: 40 }}>four</div>
      </div>,
      { width: 200, height: 100, fonts }
    )
    expect(svg).toContain('<svg')
    expect(lastLayoutRoot?.children[0]?.multicolLayout?.count).toBe(2)
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('uses column-width with leftover space', async () => {
    const svg = await satori(
      <div
        style={{
          columnWidth: 80,
          columnGap: 10,
          fontSize: 12,
        }}
      >
        <div style={{ background: '#fecaca', height: 30 }}>a</div>
        <div style={{ background: '#bfdbfe', height: 30 }}>b</div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    expect(
      lastLayoutRoot?.children[0]?.multicolLayout?.count
    ).toBeGreaterThanOrEqual(2)
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('fills columns with column-fill: auto when height is definite', async () => {
    const svg = await satori(
      <div
        style={{
          columnCount: 2,
          columnFill: 'auto',
          height: 80,
          fontSize: 12,
        }}
      >
        <div style={{ background: '#fecaca', height: 40 }}>a</div>
        <div style={{ background: '#bfdbfe', height: 40 }}>b</div>
        <div style={{ background: '#bbf7d0', height: 20 }}>c</div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('spans a heading across all columns', async () => {
    const svg = await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 8,
          fontSize: 12,
        }}
      >
        <div
          style={{
            columnSpan: 'all',
            background: '#e2e8f0',
            height: 20,
          }}
        >
          Title
        </div>
        <div style={{ background: '#fecaca', height: 40 }}>a</div>
        <div style={{ background: '#bfdbfe', height: 40 }}>b</div>
      </div>,
      { width: 200, height: 100, fonts }
    )
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('draws a column-rule', async () => {
    const svg = await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 20,
          columnRule: '2px solid #334155',
          fontSize: 12,
        }}
      >
        <div style={{ background: '#fecaca', height: 40 }}>a</div>
        <div style={{ background: '#bfdbfe', height: 40 }}>b</div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    expect(svg).toContain('stroke')
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('starts a new column with break-before: column', async () => {
    const svg = await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 10,
          fontSize: 12,
        }}
      >
        <div style={{ background: '#fecaca', height: 30 }}>a</div>
        <div
          style={{
            background: '#bfdbfe',
            height: 30,
            breakBefore: 'column',
          }}
        >
          b
        </div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('aligns balanced columns to the same content top', async () => {
    await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 16,
          fontSize: 13,
        }}
      >
        <div style={{ background: '#fecaca', height: 80, marginBottom: 8 }}>
          A
        </div>
        <div style={{ background: '#bfdbfe', height: 80, marginBottom: 8 }}>
          B
        </div>
        <div style={{ background: '#bbf7d0', height: 80, marginBottom: 8 }}>
          C
        </div>
        <div style={{ background: '#fde68a', height: 80 }}>D</div>
      </div>,
      { width: 400, height: 400, fonts }
    )
    const cols = lastLayoutRoot?.children[0]?.children ?? []
    const tops = cols.map((n) => n.layout.top)
    expect(
      Math.min(...tops.slice(2)) - Math.min(...tops.slice(0, 2))
    ).toBeLessThan(1)
  })

  it('does not let a height:auto column box swallow the next heading', async () => {
    await satori(
      <div style={{ width: 400, fontSize: 12 }}>
        <div
          id='langs'
          style={{ columnCount: 2, columnGap: 16, marginBottom: 16 }}
        >
          <div style={{ marginBottom: 6 }}>Swedish — Native</div>
          <div style={{ marginBottom: 6 }}>English — Full working</div>
          <div style={{ marginBottom: 6 }}>German — Limited working</div>
          <div style={{ marginBottom: 6 }}>French — Minimum working</div>
          <div style={{ marginBottom: 6 }}>Norwegian — Full working</div>
          <div>Danish — Limited working</div>
        </div>
        <h2 id='port' style={{ margin: '8px 0 6px' }}>
          Portfolio
        </h2>
      </div>,
      { width: 400, height: 1123, fonts, fragmentHeight: 1123 }
    )
    const found: Record<string, { top: number; height: number }> = {}
    let langItems: { left: number; top: number; height: number }[] = []
    const walk = (n: {
      semantics?: { id?: string }
      layout: { left: number; top: number; height: number }
      children: unknown[]
    }) => {
      if (n.semantics?.id === 'langs' || n.semantics?.id === 'port') {
        found[n.semantics.id] = { top: n.layout.top, height: n.layout.height }
      }
      if (n.semantics?.id === 'langs') {
        langItems = n.children.map((c) => (c as typeof n).layout)
      }
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(found.langs.height).toBeLessThan(200)
    expect(found.port.top).toBeGreaterThanOrEqual(
      found.langs.top + found.langs.height - 1
    )
    const lefts = [...new Set(langItems.map((n) => Math.round(n.left)))]
    expect(lefts.length).toBe(2)
    const lastBottom = Math.max(...langItems.map((n) => n.top + n.height))
    expect(lastBottom).toBeLessThanOrEqual(found.langs.height + 1)
  })

  it('paginates a two-column box', async () => {
    const { pages } = await paginate(
      <div
        style={{
          columnCount: 2,
          columnGap: 8,
          fontSize: 14,
        }}
      >
        <div style={{ height: 40, background: '#fecaca' }}>one</div>
        <div style={{ height: 40, background: '#bfdbfe' }}>two</div>
        <div
          style={{
            height: 40,
            background: '#bbf7d0',
            breakBefore: 'page',
          }}
        >
          three
        </div>
      </div>,
      {
        fonts,
        page: { size: [200, 50], margin: 0 },
        width: 200,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(
      pages.some((p) => p.svg.includes('path') || p.svg.includes('three'))
    ).toBe(true)
  })

  it('starts a new column with column-fill auto and break-before: column', async () => {
    await satori(
      <div
        style={{
          columnCount: 2,
          columnFill: 'auto',
          height: 80,
          columnGap: 10,
          fontSize: 12,
        }}
      >
        <div id='a' style={{ height: 20 }}>
          a
        </div>
        <div id='b' style={{ height: 20, breakBefore: 'column' }}>
          b
        </div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    const walk = (
      n: {
        semantics?: { id?: string }
        layout: { left: number }
        children: unknown[]
      },
      out: number[]
    ) => {
      if (n.semantics?.id === 'a' || n.semantics?.id === 'b')
        out.push(n.layout.left)
      for (const c of n.children) walk(c as typeof n, out)
    }
    const lefts: number[] = []
    walk(lastLayoutRoot as never, lefts)
    expect(lefts.length).toBe(2)
    expect(Math.abs(lefts[0] - lefts[1])).toBeGreaterThan(20)
  })
})
