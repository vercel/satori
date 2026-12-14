import { it, describe, expect } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

const balloon = `data:image/jpeg;base64,${readFileSync(
  join(process.cwd(), 'test', 'assets', 'balloon.jpg')
).toString('base64')}`

describe('Satori filter functions', () => {
  let fonts
  initFonts((f) => (fonts = f))

  // A photo, a dark disc and a gradient bar on paper: the filter is applied to
  // the group, so each function shows on an image, a shape and tones; the
  // paper behind it shows what the filter leaves transparent.
  const subject = (filter: string) => (
    <div
      style={{
        display: 'flex',
        width: 200,
        height: 120,
        background: '#f4f1ea',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 200,
          height: 120,
          alignItems: 'center',
          justifyContent: 'space-around',
          filter,
        }}
      >
        <img
          src={balloon}
          width={80}
          height={100}
          style={{ objectFit: 'cover' }}
        />
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            background: '#1b2a6b',
          }}
        />
        <div
          style={{
            width: 24,
            height: 100,
            backgroundImage: 'linear-gradient(#000, #fff)',
          }}
        />
      </div>
    </div>
  )

  const cases: [string, string][] = [
    ['directional blur', 'blur(8px 0)'],
    ['motion blur at an angle', '--satori-motion-blur(24px 30deg)'],
    ['noise', '--satori-noise(0.5 1px 3)'],
    ['a gradient map', '--satori-gradient-map(#1b0a3a, #e5322b, #fff3c4)'],
    ['a halftone', '--satori-halftone(5px 45deg #111)'],
    ['a square halftone in a color', '--satori-halftone(6px 0deg #e5322b)'],
    ['a halftone at 15deg', '--satori-halftone(6px 15deg #111)'],
    ['a line halftone', '--satori-halftone(5px 30deg line #1b2a6b)'],
    ['chromatic aberration', 'blur(2px) --satori-chromatic-aberration(5px)'],
    ['erosion', '--satori-erode(2px)'],
    ['dilation', '--satori-dilate(3px)'],
    ['posterization', '--satori-posterize(3)'],
    ['a threshold', '--satori-threshold(0.5)'],
    ['misregistration', '--satori-misregister(5px 30deg #e5322b)'],
    ['rough edges', '--satori-roughen(2px 4px 3)'],
    ['pixelation', '--satori-pixelate(7px)'],
    ['dithering', '--satori-dither(2px #1b2a6b)'],
    ['ascii art', '--satori-ascii(6px)'],
    ['a vignette', '--satori-vignette(0.8)'],
    ['a glitch', '--satori-glitch(10px 5px 2)'],
    ['a progressive blur', '--satori-progressive-blur(8px)'],
    ['wide pixels', '--satori-pixelate(8px 4px)'],
    ['a named palette', '--satori-palette(c64)'],
    ['a dithered palette', '--satori-palette(game-boy dither 2px)'],
    ['a palette of colors', '--satori-palette(#1b2a6b, #e5322b, #fff)'],
    ['scanlines', '--satori-scanlines(3px 0.5)'],
    ['a glow', '--satori-glow(5px 0.8)'],
    ['a colored glow', '--satori-glow(4px 1 #ffb000)'],
    ['a lens', '--satori-lens(10px 30px)'],
  ]

  for (const [name, filter] of cases) {
    it(`should draw ${name}`, async () => {
      const svg = await satori(subject(filter), {
        width: 200,
        height: 120,
        fonts,
      })
      // DUMP_SVG=<dir> writes each case's SVG, to compare renderers (filters
      // differ between librsvg, resvg and browsers).
      if (process.env.DUMP_SVG) {
        writeFileSync(
          join(process.env.DUMP_SVG, `${name.replace(/ /g, '-')}.svg`),
          svg
        )
      }
      expect(await toImage(svg, 200)).toMatchImageSnapshot()
    })
  }

  it('should reject unknown and invalid functions', async () => {
    await expect(
      satori(subject('--satori-sparkle(2)'), { width: 200, height: 120, fonts })
    ).rejects.toThrow('Unsupported')
    await expect(
      satori(subject('--satori-gradient-map(#000)'), {
        width: 200,
        height: 120,
        fonts,
      })
    ).rejects.toThrow('two colors')
    await expect(
      satori(subject('--satori-ascii(6px "ab")'), {
        width: 200,
        height: 120,
        fonts,
      })
    ).rejects.toThrow('ramp')
    for (const [filter, message] of [
      ['--satori-palette(#000)', 'at least two colors'],
      ['--satori-palette(sepia)', 'Invalid color'],
      ['--satori-palette(c64 dither 2px, #fff)', 'Invalid'],
      ['--satori-pixelate(4px 4px 4px)', 'Invalid'],
      ['--satori-scanlines(3px 0.5 2)', 'Invalid'],
      ['--satori-lens(8px 20px 2)', 'Invalid'],
      ['--satori-lens(8px 0)', 'Invalid'],
    ]) {
      await expect(
        satori(subject(filter), { width: 200, height: 120, fonts })
      ).rejects.toThrow(message)
    }
  })
})
