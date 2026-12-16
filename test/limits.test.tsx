import { it, describe, expect } from 'vitest'
import { initFonts } from './utils.js'
import satori from '../src/index.js'
import { parseBackdropFilter } from '../src/parser/backdrop-filter.js'
import { parsePath, subdivide } from '../src/geometry/path.js'
import { buildLongShadows } from '../src/geometry/long-shadow.js'
import { parseTextFit } from '../src/text/fit.js'

// Untrusted styles and trees must take bounded time and output: small inputs
// that would expand without limit are capped, rejected, or done in linear
// time.
describe('Limits', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const timed = <T,>(run: () => T, ms: number) => {
    const start = performance.now()
    const result = run()
    expect(performance.now() - start).toBeLessThan(ms)
    return result
  }

  it('should stop path data at numbers after a closepath', () => {
    for (const d of ['M0 0 L10 0 L10 10 Z 5 5', 'm0 0 l10 0 l0 10 z 5 5 6']) {
      const segments = timed(() => parsePath(d), 100)
      expect(segments.map((s) => s.type)).toEqual(['M', 'L', 'L', 'Z'])
    }
  })

  it('should render a text path with numbers after a closepath', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 100,
          height: 100,
          fontSize: 12,
          '--satori-text-path': 'path("M 10 50 L 90 50 Z 1 2")',
        }}
      >
        Hello
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(svg).toContain('<path')
  })

  it('should cap the levels of posterize', () => {
    const [filter] = timed(
      () => parseBackdropFilter('--satori-posterize(1e9)', {}),
      100
    )
    expect(filter).toEqual({ type: 'posterize', levels: 256 })
    expect(parseBackdropFilter('--satori-posterize(Infinity)', {})[0]).toEqual({
      type: 'posterize',
      levels: 256,
    })
  })

  it('should count repeated palette colors once, and cap the palette', () => {
    const [filter] = timed(
      () =>
        parseBackdropFilter(
          `--satori-palette(${Array(2000).fill('c64').join(', ')} dither)`,
          {}
        ),
      2000
    )
    expect(filter).toMatchObject({ type: 'palette' })
    expect((filter as { colors: unknown[] }).colors).toHaveLength(16)
    const many = Array.from({ length: 65 }, (_, i) => `rgb(${i}, 0, 0)`).join(
      ', '
    )
    expect(() =>
      parseBackdropFilter(`--satori-palette(${many})`, {}, 'black', 'filter')
    ).toThrow('at most 64 colors')
  })

  it('should cap ASCII ramps, and draw repeated characters as one layer', async () => {
    expect(() =>
      parseBackdropFilter(`--satori-ascii("${'#'.repeat(65)}")`, {})
    ).toThrow('at most 64 characters')
    const svg = await satori(
      <div
        style={{
          width: 40,
          height: 40,
          backgroundImage: 'linear-gradient(to right, white, black)',
          filter: `--satori-ascii(8px " ${'#'.repeat(40)}@")`,
        }}
      />,
      { width: 40, height: 40, fonts }
    )
    expect(svg.match(/<feFuncA type="discrete"/g)).toHaveLength(2)
  })

  it('should test text-fit percentages in linear time', () => {
    const word = '1'.repeat(100000) + 'x%'
    expect(() => timed(() => parseTextFit(`grow ${word}`), 100)).toThrow()
    expect(parseTextFit('grow 150%')).toMatchObject({ limit: 1.5 })
    expect(parseTextFit('shrink .5%')).toMatchObject({ limit: 0.005 })
  })

  it('should cut huge paths into a bounded number of pieces', () => {
    const segments = timed(
      () => subdivide(parsePath('M0 0 L1e12 0 L1e12 10 Z'), 1.5),
      1000
    )
    expect(segments.length).toBeLessThan(100100)
    expect(subdivide(parsePath('M0 0 L1e400 0'), 1.5)).toHaveLength(2)
  })

  it('should warp huge shapes in bounded time', async () => {
    const svg = await satori(
      <div style={{ display: 'flex', width: 100, height: 100 }}>
        <div
          style={{
            position: 'absolute',
            left: -1e8,
            top: 10,
            width: 2e8,
            height: 80,
            background: 'red',
            '--satori-warp': 'arc(60deg)',
          }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(svg.length).toBeLessThan(10_000_000)
  })

  it('should orient many contours of long shadows in about linear time', () => {
    // Rings side by side, like a long line of "o": each takes about 20
    // points flattened, and every pair would take seconds.
    let outline = ''
    for (let i = 0; i < 3000; i++) {
      const x = (i % 100) * 12
      const y = Math.floor(i / 100) * 12
      outline +=
        `M${x} ${y + 5}a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z` +
        `M${x + 2} ${y + 5}a3 3 0 1 1 6 0a3 3 0 1 1 -6 0Z`
    }
    const shadow = { length: 20, angle: 45, color: 'red', fade: false }
    const result = timed(() => buildLongShadows(outline, [shadow], 's'), 3000)
    expect(result).toContain('<path')
    expect(buildLongShadows(outline, [{ ...shadow, length: 0 }], 's')).toBe('')
  })

  it('should orient contours far out, past exact cell numbers', async () => {
    const shadow = { length: 20, angle: 45, color: 'red', fade: false }
    const far = 2 ** 60
    for (const outline of [
      `M${far} 0h1v1h-1Z M0 0h1v1h-1Z`,
      `M${far} 0h1v1h-1Z M${far + 4096} 0h1v1h-1Z`,
      `M${far} 0h${far}v1h-${far}Z M0 0h1v1h-1Z`,
    ]) {
      expect(
        timed(() => buildLongShadows(outline, [shadow], 's'), 1000)
      ).toContain('<path')
    }
    const svg = await satori(
      <div style={{ display: 'flex', width: 100, height: 100 }}>
        <div
          style={{
            position: 'absolute',
            left: far,
            top: 0,
            width: 1,
            height: 1,
            background: 'red',
            transform: 'rotate(1deg)',
            '--satori-long-shadow': '20px 45deg #000',
          }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(svg).toContain('<svg')
  })

  it('should share clip wrappers between shapes under the same clips', async () => {
    const children = Array.from({ length: 200 }, (_, i) => (
      <div key={i} style={{ width: 4, height: 4, background: 'red' }} />
    ))
    let tree = (
      <div style={{ display: 'flex', flexWrap: 'wrap', width: 80 }}>
        {children}
      </div>
    )
    for (let i = 0; i < 4; i++) {
      tree = (
        <div
          style={{
            display: 'flex',
            overflow: 'hidden',
            borderRadius: 4,
            padding: 1,
          }}
        >
          {tree}
        </div>
      )
    }
    const svg = await satori(tree, { width: 100, height: 100, fonts })
    const wrappers = svg.match(/<g clip-path=/g)?.length ?? 0
    expect(wrappers).toBeLessThan(50)
  })

  it('should bound the backdrops of many overlapping elements', async () => {
    // Each backdrop draws the earlier ones again, which would grow without
    // bound in the size and the work of rendering the image.
    const svg = await satori(
      <div style={{ display: 'flex', width: 100, height: 100 }}>
        {Array.from({ length: 150 }, (_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: i % 20,
              top: i % 20,
              width: 60,
              height: 60,
              background: 'rgba(255, 0, 0, 0.1)',
              backdropFilter: 'blur(2px)',
            }}
          />
        ))}
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(
      svg.match(/data-satori-backdrop-region="/g)!.length
    ).toBeLessThanOrEqual(64)
    expect(svg).not.toContain('data-satori-backdrop-cost')
    expect(svg.match(/<use /g)!.length).toBeLessThan(5000)
  })
})
