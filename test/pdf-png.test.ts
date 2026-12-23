import { describe, expect, it } from 'vitest'
import { decodePngRgb } from '../src/pdf/png.js'

/** Valid 2×2 RGB PNG (red, black / black, black). */
const ART =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADElEQVR4nGP4z4AEAA0BAQD2u9KzAAAAAElFTkSuQmCC'

describe('decodePngRgb', () => {
  it('decodes a 2x2 RGB pixel-art PNG', () => {
    const png = decodePngRgb(Uint8Array.from(Buffer.from(ART, 'base64')))
    expect(png?.width).toBe(2)
    expect(png?.height).toBe(2)
    expect(png?.rgb.length).toBe(12)
    expect([...png!.rgb.slice(0, 3)]).toEqual([255, 0, 0])
  })
})
