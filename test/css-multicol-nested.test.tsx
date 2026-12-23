import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { lastLayoutRoot } from '../src/satori.js'
import satori from '../src/index.js'
import { paginate } from '../src/pdf.js'

describe('css-multicol-1 nested fragmentainers', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('css-multicol-1: column-count 2 with a gap lays two columns', async () => {
    await satori(
      <div
        id='mc'
        style={{ columnCount: 2, columnGap: 20, height: 80, fontSize: 12 }}
      >
        <div id='a' style={{ height: 40 }}>
          a
        </div>
        <div id='b' style={{ height: 40 }}>
          b
        </div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    const lefts: number[] = []
    const walk = (n: {
      semantics?: { id?: string }
      layout: { left: number }
      children: unknown[]
    }) => {
      if (n.semantics?.id === 'a' || n.semantics?.id === 'b')
        lefts.push(n.layout.left)
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(lefts.length).toBe(2)
    expect(Math.abs(lefts[0] - lefts[1])).toBeGreaterThan(50)
  })

  it('css-break-3 §2.2: overflow of a column continues in the next column', async () => {
    await satori(
      <div
        style={{
          columnCount: 2,
          columnGap: 10,
          columnFill: 'auto',
          height: 50,
          fontSize: 12,
        }}
      >
        <div id='a' style={{ height: 40 }}>
          a
        </div>
        <div id='b' style={{ height: 40 }}>
          b
        </div>
      </div>,
      { width: 200, height: 50, fonts }
    )
    const boxes: { id: string; left: number; top: number }[] = []
    const walk = (n: {
      semantics?: { id?: string }
      layout: { left: number; top: number }
      children: unknown[]
    }) => {
      if (n.semantics?.id === 'a' || n.semantics?.id === 'b')
        boxes.push({
          id: n.semantics.id,
          left: n.layout.left,
          top: n.layout.top,
        })
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    const a = boxes.find((x) => x.id === 'a')
    const b = boxes.find((x) => x.id === 'b')
    expect(a && b).toBeTruthy()
    expect(Math.abs(a!.left - b!.left)).toBeGreaterThan(20)
    expect(Math.abs(a!.top - b!.top)).toBeLessThan(5)
  })

  it('css-multicol-1 §6.1: column-span:all uses the full content width', async () => {
    await satori(
      <div style={{ columnCount: 2, columnGap: 10, width: 200, fontSize: 12 }}>
        <div
          id='sp'
          style={{ columnSpan: 'all', height: 20, background: '#e2e8f0' }}
        >
          Title
        </div>
        <div id='a' style={{ height: 30 }}>
          a
        </div>
        <div id='b' style={{ height: 30 }}>
          b
        </div>
      </div>,
      { width: 200, height: 100, fonts }
    )
    const found: Record<string, { left: number; width: number; top: number }> =
      {}
    const walk = (n: {
      semantics?: { id?: string }
      layout: { left: number; width: number; top: number }
      children: unknown[]
    }) => {
      if (n.semantics?.id)
        found[n.semantics.id] = {
          left: n.layout.left,
          width: n.layout.width,
          top: n.layout.top,
        }
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(found.sp.width).toBeGreaterThan(150)
    expect(found.a.top).toBeGreaterThan(found.sp.top + 10)
  })

  it('css-multicol-1 §7.1: column-fill auto with a definite height packs the first column', async () => {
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
        <div id='b' style={{ height: 20 }}>
          b
        </div>
      </div>,
      { width: 200, height: 80, fonts }
    )
    const lefts: number[] = []
    const walk = (n: {
      semantics?: { id?: string }
      layout: { left: number }
      children: unknown[]
    }) => {
      if (n.semantics?.id === 'a' || n.semantics?.id === 'b')
        lefts.push(n.layout.left)
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(lefts.length).toBe(2)
    expect(Math.abs(lefts[0] - lefts[1])).toBeLessThan(5)
  })

  it('paginates columns then the next page', async () => {
    const { pages } = await paginate(
      <div style={{ columnCount: 2, columnGap: 8, fontSize: 12 }}>
        <div style={{ height: 40 }}>one</div>
        <div style={{ height: 40 }}>two</div>
        <div style={{ height: 40, breakBefore: 'page' }}>three</div>
      </div>,
      {
        fonts,
        width: 200,
        page: { size: [200, 50], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const y = pages[pages.length - 1].textRuns?.find((r) =>
      r.str.includes('three')
    )?.y
    expect(y).toBeDefined()
  })
})
