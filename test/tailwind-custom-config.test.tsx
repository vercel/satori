import { describe, expect, it } from 'vitest'

import type { SatoriOptions } from '../src/index.js'
import getTw from '../src/handler/tailwind.js'
import {
  containGeometry,
  coverGeometry,
  renderFitGeometry,
} from './tailwind-object-fit-fixture.js'
import { initFonts } from './utils.js'

describe('custom Tailwind utilities', () => {
  let fonts: SatoriOptions['fonts']
  initFonts((value) => (fonts = value))

  const config: NonNullable<SatoriOptions['tailwindConfig']> = {
    plugins: [
      {
        handler: ({ addUtilities }) => {
          addUtilities({
            'object-cover': { objectFit: 'contain' },
            'object-contain': { objectFit: 'cover' },
            'shadow-md': { boxShadow: '0 0 0 8px #ff0000' },
          })
        },
      },
    ],
  }

  it('should preserve user-defined object-fit utilities', async () => {
    expect(
      await renderFitGeometry(fonts, {
        tw: 'object-cover',
        tailwindConfig: config,
      })
    ).toEqual(containGeometry)
    expect(
      await renderFitGeometry(fonts, {
        tw: 'object-contain',
        tailwindConfig: config,
      })
    ).toEqual(coverGeometry)
  })

  it('should preserve default shadow precedence', () => {
    const tw = getTw({ width: 120, height: 120, config })
    expect(tw(['shadow-md']).boxShadow).toBe(
      '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
    )
  })
})
