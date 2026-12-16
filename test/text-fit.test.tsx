import { it, describe, expect } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'
import { getLineScales, parseTextFit } from '../src/text/fit.js'

// `text-fit` from CSS Text Level 5.
describe('text-fit', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const box = (
    textFit: string,
    children: any,
    style: Record<string, string | number> = {}
  ) => (
    <div
      style={
        {
          display: 'block',
          width: 280,
          fontSize: 16,
          lineHeight: 1.1,
          background: '#dde',
          ...(textFit ? { textFit } : {}),
          ...style,
        } as any
      }
    >
      {children}
    </div>
  )

  const render = (children: any, height = 560) =>
    satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 300,
          height,
          padding: 10,
          gap: 6,
          background: '#fff',
        }}
      >
        {children}
      </div>,
      { width: 300, height, fonts }
    )

  it('should parse values', () => {
    expect(parseTextFit('none')).toBeUndefined()
    expect(parseTextFit('grow')).toEqual({
      mode: 'grow',
      method: 'consistent',
      limit: undefined,
    })
    expect(parseTextFit('shrink per-line 50%')).toEqual({
      mode: 'shrink',
      method: 'per-line',
      limit: 0.5,
    })
    expect(parseTextFit('grow per-line-all 200%')).toEqual({
      mode: 'grow',
      method: 'per-line-all',
      limit: 2,
    })
    // A limit against the direction of the mode doesn't apply.
    expect(parseTextFit('grow 50%')?.limit).toBeUndefined()
    expect(parseTextFit('shrink 150%')?.limit).toBeUndefined()
    for (const value of [
      'fit',
      'grow shrink',
      'grow 150% per-line',
      'none grow',
    ])
      expect(() => parseTextFit(value)).toThrow('textFit')
  })

  it('should scale lines by the space left in them', () => {
    const lines = [
      { scalable: 100, remaining: 100, forcedBreak: false },
      { scalable: 100, remaining: 50, forcedBreak: true },
      { scalable: 100, remaining: 20, forcedBreak: false },
    ]
    const grow = (value: string) => getLineScales(parseTextFit(value), lines)
    expect(grow('grow')).toEqual([1.2, 1.2, 1.2])
    expect(grow('grow per-line-all')).toEqual([2, 1.5, 1.2])
    // The last line and lines ending in a forced break keep their size.
    expect(grow('grow per-line')).toEqual([2, 1, 1])
    expect(grow('grow per-line-all 150%')).toEqual([1.5, 1.5, 1.2])
    expect(grow('shrink per-line-all')).toEqual([1, 1, 1])
    expect(
      getLineScales(parseTextFit('shrink 80%'), [
        { scalable: 100, remaining: -50, forcedBreak: false },
      ])
    ).toEqual([0.8])
  })

  it('should fit lines to their line boxes', async () => {
    const svg = await render([
      box('grow', 'SET TO THE BOX'),
      box(
        'grow per-line-all',
        'Several lines of text that wrap and each line grows on its own here'
      ),
      box(
        'grow per-line',
        'Several lines of text that wrap, but the last line keeps its size'
      ),
      box('shrink', 'Way too long to fit', {
        fontSize: 40,
        whiteSpace: 'nowrap',
      }),
      box('grow 150%', 'limited'),
      box(
        'grow per-line-all',
        <>
          Mixed{' '}
          <span style={{ color: 'red', background: '#fcc', padding: '0 4px' }}>
            inline span
          </span>{' '}
          text
          <br />
          second line
        </>
      ),
      box('grow', 'spaced', { textAlign: 'center', letterSpacing: 6 }),
    ])
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('should only shrink with shrink and only grow with grow', async () => {
    const one = (style: Record<string, string | number>) =>
      render(box(String(style.textFit), 'short', style), 100)
    expect(await one({ textFit: 'shrink' })).toBe(
      await one({ textFit: 'none' })
    )
    expect(
      await one({ textFit: 'grow', fontSize: 200, whiteSpace: 'nowrap' })
    ).toBe(await one({ textFit: 'none', fontSize: 200, whiteSpace: 'nowrap' }))
  })

  it('should be inherited', async () => {
    const glyphs = (svg: string) => svg.match(/<path[^>]* d="[^"]+"/g)
    const inherited = await render(
      <div style={{ display: 'block', textFit: 'grow' } as any}>
        {box('', 'SET TO THE BOX')}
      </div>,
      100
    )
    expect(glyphs(inherited)).toEqual(
      glyphs(await render(box('grow', 'SET TO THE BOX'), 100))
    )
    expect(glyphs(inherited)).not.toEqual(
      glyphs(await render(box('', 'SET TO THE BOX'), 100))
    )
  })

  it('should reject invalid values', async () => {
    await expect(render(box('fit', 'x'), 100)).rejects.toThrow('textFit')
  })

  it('should report invalid values as style errors and ignore them', async () => {
    const errors: Error[] = []
    const svg = await satori(box('fit', 'SET TO THE BOX'), {
      width: 300,
      height: 100,
      fonts,
      onStyleError: (error) => errors.push(error),
    })
    expect(errors.map((error) => error.message)).toEqual([
      expect.stringContaining('textFit'),
    ])
    expect(svg).toBe(
      await satori(box('', 'SET TO THE BOX'), {
        width: 300,
        height: 100,
        fonts,
      })
    )
  })
})
