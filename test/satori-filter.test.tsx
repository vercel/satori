import { it, describe, expect } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import Sharp from 'sharp'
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
    ['dithering in color', '--satori-dither(3px color)'],
    ['dithering in two levels of color', '--satori-dither(2px color 2)'],
    ['ascii art in color', '--satori-ascii(6px color)'],
    ['ascii art light on dark', '--satori-ascii(6px "@#+:. " color)'],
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
      satori(subject('--satori-ascii(6px "aa")'), {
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
      ['--satori-dither(2px color #000)', 'Invalid'],
      ['--satori-dither(2px color 1)', 'Invalid'],
      ['--satori-ascii(8px color #000)', 'Invalid'],
      ['--satori-scanlines(3px 0.5 2)', 'Invalid'],
      ['--satori-lens(8px 20px 2)', 'Invalid'],
      ['--satori-lens(8px 0)', 'Invalid'],
    ]) {
      await expect(
        satori(subject(filter), { width: 200, height: 120, fonts })
      ).rejects.toThrow(message)
    }
  })

  // The color at the middle of a red square drawn with the filter.
  const centerColor = async (filter: string) => {
    const svg = await satori(
      <div style={{ width: 20, height: 20, background: '#e5322b', filter }} />,
      { width: 20, height: 20, fonts }
    )
    const pixels = new Resvg(svg).render().pixels
    return [...pixels.slice((10 * 20 + 10) * 4, (10 * 20 + 10) * 4 + 4)]
  }

  it('should dither translucent colors like opaque ones', async () => {
    // Every pixel of a square, as straight (unpremultiplied) colors.
    const pixels = async (background: string) => {
      const svg = await satori(
        <div
          style={{
            width: 16,
            height: 16,
            background,
            filter: '--satori-dither(2px color 2)',
          }}
        />,
        { width: 16, height: 16, fonts }
      )
      const { data } = await Sharp(Buffer.from(svg))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      return data
    }
    const opaque = await pixels('rgb(229, 50, 43)')
    const translucent = await pixels('rgba(229, 50, 43, 0.5)')
    // The 16 × 16 square holds all 64 thresholds, and a channel within 8-bit
    // rounding of one can snap either way, so one cell (4 pixels) may differ.
    let differing = 0
    for (let i = 0; i < opaque.length; i += 4) {
      expect(Math.abs(translucent[i + 3] - 128)).toBeLessThanOrEqual(1)
      if ([0, 1, 2].some((c) => translucent[i + c] !== opaque[i + c])) {
        differing++
      }
    }
    expect(differing).toBeLessThanOrEqual(4)
  })

  it('should snap to palettes with repeated colors', async () => {
    expect(
      await centerColor('--satori-palette(#f00, #f00, #f00, #00f)')
    ).toEqual([255, 0, 0, 255])
    expect(await centerColor('--satori-palette(#0f0, #0f0)')).toEqual([
      0, 255, 0, 255,
    ])
    expect(
      await centerColor('--satori-palette(hsl(0 100% 50%), hsl(240 100% 50%))')
    ).toEqual([255, 0, 0, 255])
  })

  it('should keep the alpha of translucent shapes in erosion and dilation', async () => {
    const center = async (filter?: string) => {
      const svg = await satori(
        <div
          style={{
            width: 20,
            height: 20,
            background: 'rgba(229, 50, 43, 0.5)',
            filter,
          }}
        />,
        { width: 20, height: 20, fonts }
      )
      const pixels = new Resvg(svg).render().pixels
      return [...pixels.slice((10 * 20 + 10) * 4, (10 * 20 + 10) * 4 + 4)]
    }
    const plain = await center()
    expect(plain[3]).toBeCloseTo(128, -1)
    expect(await center('--satori-erode(2px)')).toEqual(plain)
    expect(await center('--satori-dilate(3px)')).toEqual(plain)
  })

  it('should join the premultiplied colors of translucent shapes in erosion and dilation', async () => {
    // Half-transparent red beside opaque dark red, read as premultiplied
    // pixels. Per premultiplied channel, like feMorphology: dilation reaches
    // 0.5 red into the dark red, not 1, and erosion leaves 0.4 red under 0.5
    // alpha in the translucent red, not 0.2.
    const pixel = async (filter: string, x: number) => {
      const svg = await satori(
        <div style={{ display: 'flex', width: 40, height: 20, filter }}>
          <div
            style={{
              width: 20,
              height: 20,
              background: 'rgba(255, 0, 0, 0.5)',
            }}
          />
          <div
            style={{ width: 20, height: 20, background: 'rgb(102, 0, 0)' }}
          />
        </div>,
        { width: 40, height: 20, fonts }
      )
      const pixels = new Resvg(svg).render().pixels
      return [...pixels.slice((10 * 40 + x) * 4, (10 * 40 + x) * 4 + 4)]
    }
    const dilated = await pixel('--satori-dilate(3px)', 18)
    expect(dilated[0]).toBeCloseTo(128, -1)
    expect(dilated[3]).toBe(255)
    const eroded = await pixel('--satori-erode(3px)', 21)
    expect(eroded[0]).toBeCloseTo(102, -1)
    expect(eroded[3]).toBeCloseTo(128, -1)
  })

  it('should place gradients of filters on the transformed element', async () => {
    // The vignette spans the element where the transform moves it.
    const svg = await satori(
      <div style={{ display: 'flex', width: 300, height: 100 }}>
        <div
          style={{
            width: 100,
            height: 100,
            background: '#e5322b',
            transform: 'translateX(150px)',
            filter: '--satori-vignette(0.8)',
          }}
        />
      </div>,
      { width: 300, height: 100, fonts }
    )
    const images = [
      ...svg.matchAll(/href="data:image\/svg\+xml;utf8,([^"]+)"/g),
    ]
      .map(([, image]) => decodeURIComponent(image))
      .join('')
    expect(images).toContain(
      '<rect x="150" y="0" width="100" height="100" fill="url(#v)"/>'
    )
  })
})
