import { it, describe, expect } from 'vitest'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'

import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

function measureRenderedRows(svg: string, width: number) {
  const rendered = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
  }).render()
  const { width: w, height: h, pixels } = rendered
  const rowHasInk = new Array<boolean>(h).fill(false)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4
      if (pixels[idx + 3] > 50 && pixels[idx] < 200) {
        rowHasInk[y] = true
        break
      }
    }
  }
  const rows: [number, number][] = []
  let start = -1
  for (let y = 0; y < h; y++) {
    if (rowHasInk[y] && start === -1) start = y
    else if (!rowHasInk[y] && start !== -1) {
      rows.push([start, y - 1])
      start = -1
    }
  }
  if (start !== -1) rows.push([start, h - 1])

  return rows.map(([y0, y1]) => {
    const colHasInk = new Array<boolean>(w).fill(false)
    for (let x = 0; x < w; x++) {
      for (let y = y0; y <= y1; y++) {
        const idx = (y * w + x) * 4
        if (pixels[idx + 3] > 50 && pixels[idx] < 200) {
          colHasInk[x] = true
          break
        }
      }
    }
    const spans: [number, number][] = []
    let colStart = -1
    for (let x = 0; x < w; x++) {
      if (colHasInk[x] && colStart === -1) colStart = x
      else if (!colHasInk[x] && colStart !== -1) {
        spans.push([colStart, x - 1])
        colStart = -1
      }
    }
    if (colStart !== -1) spans.push([colStart, w - 1])
    return {
      first: spans[0]?.[0],
      last: spans[spans.length - 1]?.[1],
      gaps: spans.slice(1).map((span, i) => span[0] - spans[i][1] - 1),
    }
  })
}

describe('Letter Spacing', () => {
  let fonts
  initFonts((f) => (fonts = f))

  it('should render text with positive letter-spacing', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 5,
        }}
      >
        Hello World
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render text with negative letter-spacing', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: -2,
        }}
      >
        Hello World
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render text with zero letter-spacing', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 0,
        }}
      >
        Hello World
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render text with large letter-spacing', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 10,
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render text with very small letter-spacing', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 1,
        }}
      >
        Hello World
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with different font sizes', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ fontSize: 12, letterSpacing: 3 }}>Small Text</div>
        <div style={{ fontSize: 20, letterSpacing: 3 }}>Medium Text</div>
        <div style={{ fontSize: 30, letterSpacing: 3 }}>Large</div>
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-align left', async () => {
    const svg = await satori(
      <div
        style={{
          width: 100,
          fontSize: 16,
          letterSpacing: 4,
          textAlign: 'left',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-align center', async () => {
    const svg = await satori(
      <div
        style={{
          width: 100,
          fontSize: 16,
          letterSpacing: 4,
          textAlign: 'center',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-align right', async () => {
    const svg = await satori(
      <div
        style={{
          width: 100,
          fontSize: 16,
          letterSpacing: 4,
          textAlign: 'right',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with wrapped text', async () => {
    const svg = await satori(
      <div
        style={{
          width: 80,
          fontSize: 16,
          letterSpacing: 3,
        }}
      >
        Hello World Testing
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-decoration underline', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 5,
          textDecoration: 'underline',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-decoration line-through', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 5,
          textDecoration: 'line-through',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with color', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 24,
          letterSpacing: 4,
          color: 'blue',
          background: 'lightyellow',
        }}
      >
        Colored
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with background-clip text', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 24,
          letterSpacing: 3,
          background: 'linear-gradient(90deg, red, blue)',
          backgroundClip: 'text',
          color: 'transparent',
        }}
      >
        Gradient
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with text-shadow', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 24,
          letterSpacing: 4,
          textShadow: '2px 2px 4px rgba(0, 0, 0, 0.5)',
        }}
      >
        Shadow
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with font-weight bold', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 3,
          fontWeight: 'bold',
        }}
      >
        Bold Text
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with opacity', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 24,
          letterSpacing: 5,
          opacity: 0.5,
        }}
      >
        Faded
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with multiple lines', async () => {
    const svg = await satori(
      <div
        style={{
          width: 90,
          fontSize: 16,
          letterSpacing: 2,
          lineHeight: 1.5,
        }}
      >
        This is a multiline text with letter spacing
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing on single character', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 40,
          letterSpacing: 10,
        }}
      >
        A
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with mixed case text', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 20,
          letterSpacing: 3,
        }}
      >
        HeLLo WoRLd
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render letter-spacing with numbers', async () => {
    const svg = await satori(
      <div
        style={{
          fontSize: 24,
          letterSpacing: 5,
        }}
      >
        12345
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should preserve letter-spacing across font fallbacks', async () => {
    const japaneseFont = await readFile(
      join(process.cwd(), 'test', 'assets', 'こんにちは')
    )
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Roboto',
          fontSize: 48,
          letterSpacing: 18,
          padding: 20,
          backgroundColor: 'white',
          color: '#2563eb',
        }}
      >
        A日A
      </div>,
      {
        width: 260,
        height: 100,
        fonts: fonts.concat({
          name: 'Noto Sans JP',
          data: japaneseFont,
          weight: 400,
          style: 'normal',
        }),
      }
    )

    expect(await toImage(svg, 260)).toMatchImageSnapshot()
  })

  it('should add letter-spacing after every character', async () => {
    const playfair = await readFile(
      join(process.cwd(), 'test', 'assets', 'playfair-display.ttf')
    )
    const row = { backgroundColor: '#fcc', letterSpacing: 10 }
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 8,
          width: '100%',
          height: '100%',
          padding: 10,
          boxSizing: 'border-box',
          backgroundColor: 'white',
          fontSize: 24,
        }}
      >
        {/* After the last character, and after spaces. */}
        <div style={row}>a b c d e f</div>
        {/* Per grapheme, not per code point. */}
        <div style={row}>x&#x301;y&#x308;z</div>
        {/* Optional ligatures aren't used, unless turned on. */}
        <div style={{ ...row, fontFamily: 'Playfair Display' }}>office fi</div>
        <div
          style={{
            ...row,
            fontFamily: 'Playfair Display',
            fontFeatureSettings: '"liga" 1',
          }}
        >
          office fi
        </div>
        <div style={{ display: 'block', backgroundColor: '#ccf' }}>
          <span style={row}>Hi</span>
          <span>there</span>
        </div>
      </div>,
      {
        width: 300,
        height: 270,
        fonts: fonts.concat({
          name: 'Playfair Display',
          data: playfair,
          weight: 400,
          style: 'normal',
        }),
      }
    )

    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('should treat letter-spacing normal as no extra spacing', async () => {
    const render = (letterSpacing: string | number) =>
      satori(
        <div style={{ display: 'flex', fontSize: 20, letterSpacing }}>
          Hello, World
        </div>,
        { width: 200, height: 40, fonts }
      )
    expect(await render('normal')).toBe(await render(0))
  })

  it('should preserve word spacing after hyphenated and slashed words with letter-spacing', async () => {
    const renderLine = async (
      children: any,
      style: Record<string, any> = {},
      width = 900,
      height = 80
    ) => {
      const svg = await satori(
        <div
          style={{
            display: 'block',
            width,
            height,
            fontSize: 40,
            letterSpacing: 20,
            backgroundColor: '#fff',
            color: '#000',
            ...style,
          }}
        >
          {children}
        </div>,
        { width, height, fonts }
      )
      return measureRenderedRows(svg, width)
    }

    // Issue #815: LOW-COST PLAN vs LOWCOST PLAN across alignments and inline spans.
    for (const textAlign of ['left', 'center', 'right'] as const) {
      const [control] = await renderLine('LOWCOST PLAN', { textAlign })
      const [hyphen] = await renderLine('LOW-COST PLAN', { textAlign })
      // Word space between COST and PLAN is gap index 6 vs 7.
      expect(hyphen.gaps[7]).toBe(control.gaps[6])
      if (textAlign === 'right') {
        expect(hyphen.last).toBe(control.last)
      }
    }

    const [abControl] = await renderLine('AB TEST')
    const [slash] = await renderLine('A/B TEST')
    expect(slash.gaps[2]).toBe(abControl.gaps[1])

    const [negControl] = await renderLine(
      'LOWCOST PLAN',
      { letterSpacing: -2 },
      600
    )
    const [negHyphen] = await renderLine(
      'LOW-COST PLAN',
      { letterSpacing: -2 },
      600
    )
    expect(Math.max(...negHyphen.gaps)).toBe(Math.max(...negControl.gaps))

    const [inlineSpans] = await renderLine([
      <span key='1'>LOW-</span>,
      <span key='2'>COST </span>,
      <span key='3'>PLAN</span>,
    ])
    const [leftControl] = await renderLine('LOWCOST PLAN')
    expect(inlineSpans.gaps[7]).toBe(leftControl.gaps[6])

    // Wrapping at a hyphen should align each line identically to standalone lines.
    const wrapped = await renderLine(
      'LOW-COST PLAN',
      { textAlign: 'center' },
      300,
      160
    )
    expect(wrapped).toHaveLength(3)
    const [lowAlone] = await renderLine('LOW-', { textAlign: 'center' }, 300)
    const [costAlone] = await renderLine('COST', { textAlign: 'center' }, 300)
    const [planAlone] = await renderLine('PLAN', { textAlign: 'center' }, 300)
    expect(wrapped[0]).toEqual(lowAlone)
    expect(wrapped[1]).toEqual(costAlone)
    expect(wrapped[2]).toEqual(planAlone)
  })

  it('should not split hyphenated or slashed words when justifying text', async () => {
    const renderJustified = async (children: any, width = 850) => {
      const svg = await satori(
        <div
          style={{
            display: 'block',
            width,
            height: 160,
            fontSize: 40,
            letterSpacing: 20,
            textAlign: 'justify',
            backgroundColor: '#fff',
            color: '#000',
          }}
        >
          {children}
        </div>,
        { width, height: 160, fonts }
      )
      const rows = measureRenderedRows(svg, width)
      expect(rows.length).toBeGreaterThan(1)
      return rows[0]
    }

    const control = await renderJustified('LOWCOST PLAN NOW EXTRA')
    const controlDiff = control.gaps[6] - control.gaps[10]

    // Plain block text (`src/text/index.ts`) and inline spans (`src/text/inline.ts`).
    for (const children of [
      'LOW-COST PLAN NOW EXTRA',
      <span>LOW-COST PLAN NOW EXTRA</span>,
    ]) {
      const line = await renderJustified(children)
      // Hyphen stays attached to COST (gap index 3 between '-' and 'C'),
      // while the two word spaces (after COST and after PLAN) expand evenly.
      expect(line.gaps[3]).toBeLessThan(30)
      expect(
        Math.abs(line.gaps[7] - line.gaps[11] - controlDiff)
      ).toBeLessThanOrEqual(1)
    }

    const abControl = await renderJustified('AB TEST NOW EXTRA', 680)
    const abControlDiff = abControl.gaps[1] - abControl.gaps[5]
    for (const children of [
      'A/B TEST NOW EXTRA',
      <span>A/B TEST NOW EXTRA</span>,
    ]) {
      const line = await renderJustified(children, 680)
      // Slash stays attached to B (gap index 1 between '/' and 'B'),
      // while the two word spaces (after B and after TEST) expand evenly.
      expect(line.gaps[1]).toBeLessThan(30)
      expect(
        Math.abs(line.gaps[2] - line.gaps[6] - abControlDiff)
      ).toBeLessThanOrEqual(1)
    }

    // Non-embedded `<text>` elements should also keep LOW- and COST at the
    // same offset as left-aligned text (not pulled apart by a justify gutter).
    const renderNonEmbedded = async (textAlign: 'left' | 'justify') => {
      const svg = await satori(
        <div
          style={{
            display: 'block',
            width: 850,
            height: 160,
            fontSize: 40,
            letterSpacing: 20,
            textAlign,
          }}
        >
          LOW-COST PLAN NOW EXTRA
        </div>,
        { width: 850, height: 160, fonts, embedFont: false }
      )
      return [...svg.matchAll(/<text x="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map(
        ([, x, text]) => ({ x: Number(x), text })
      )
    }
    const leftPieces = await renderNonEmbedded('left')
    const justifyPieces = await renderNonEmbedded('justify')
    expect(justifyPieces.find((p) => p.text === 'COST')?.x).toBe(
      leftPieces.find((p) => p.text === 'COST')?.x
    )
    expect(justifyPieces.find((p) => p.text === 'PLAN')?.x).toBeGreaterThan(
      leftPieces.find((p) => p.text === 'PLAN')!.x
    )
  })

  it('should still justify wrapped CJK text without spaces', async () => {
    const japaneseFont = await readFile(
      join(process.cwd(), 'test', 'assets', 'こんにちは')
    )
    const chineseFont = await readFile(
      join(process.cwd(), 'test', 'assets', '你好')
    )
    const cjkFonts = [
      ...fonts,
      { name: 'JP', data: japaneseFont, weight: 400, style: 'normal' },
      { name: 'ZH', data: chineseFont, weight: 400, style: 'normal' },
    ]

    const renderCjk = async (
      children: any,
      textAlign: 'left' | 'justify',
      width: number
    ) => {
      const svg = await satori(
        <div
          style={{
            display: 'block',
            width,
            height: 160,
            fontSize: 32,
            textAlign,
            backgroundColor: '#fff',
            color: '#000',
          }}
        >
          {children}
        </div>,
        { width, height: 160, fonts: cjkFonts }
      )
      const rows = measureRenderedRows(svg, width)
      expect(rows.length).toBeGreaterThan(1)
      return rows[0]
    }

    // Plain block text (`src/text/index.ts`) and inline spans (`src/text/inline.ts`).
    for (const [children, width] of [
      ['こんにちはこんにちは', 180],
      [<span>こんにちはこんにちは</span>, 180],
      ['你好你好你好你好', 150],
      [<span>你好你好你好你好</span>, 150],
    ] as const) {
      const leftLine = await renderCjk(children, 'left', width)
      const justifyLine = await renderCjk(children, 'justify', width)
      // Non-final justified CJK line expands closer to the right edge than left-aligned.
      expect(justifyLine.last!).toBeGreaterThan(leftLine.last! + 10)
    }
  })
})
