import { it, describe, expect } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

// --satori-text-fit (spec/index.html).
describe('--satori-text-fit', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const line = (text: string, style: Record<string, string | number>) => (
    <div
      style={{
        display: 'flex',
        width: 280,
        fontSize: 20,
        lineHeight: 1,
        background: '#dde',
        ...style,
      }}
    >
      {text}
    </div>
  )

  it('should set each line to the width of its box', async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 300,
          height: 300,
          padding: 10,
          gap: 4,
          background: '#fff',
          boxSizing: 'border-box',
        }}
      >
        {line('SET TO THE BOX', { '--satori-text-fit': 'fit' })}
        {line('A LONGER LINE', { '--satori-text-fit': 'fit' })}
        {line('Too long to fit in the box', {
          fontSize: 40,
          '--satori-text-fit': 'shrink',
        })}
        {line('grows to the width of the box', {
          fontSize: 10,
          '--satori-text-fit': 'grow',
        })}
        {line('contain', {
          height: 30,
          fontSize: 10,
          '--satori-text-fit': 'fit contain',
        })}
      </div>,
      { width: 300, height: 300, fonts }
    )
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  it('should only shrink with shrink and only grow with grow', async () => {
    const render = (style: Record<string, string | number>) =>
      satori(line('short', style), { width: 280, height: 100, fonts })
    expect(await render({ fontSize: 20, '--satori-text-fit': 'shrink' })).toBe(
      await render({ fontSize: 20 })
    )
    expect(await render({ fontSize: 400, '--satori-text-fit': 'grow' })).toBe(
      await render({ fontSize: 400 })
    )
  })

  it('should reject invalid values', async () => {
    await expect(
      satori(line('x', { '--satori-text-fit': 'fit shrink' }), {
        width: 280,
        height: 100,
        fonts,
      })
    ).rejects.toThrow('--satori-text-fit')
  })
})
