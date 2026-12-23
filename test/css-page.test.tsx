import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { paginate } from '../src/pdf.js'
import { marginBoxSvg, resolvePageBox } from '../src/pagination/page.js'
import type { PageRule } from '../src/handler/stylesheet.js'

describe('css-page-3', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('css-page-3 §4.3: :last is not a page pseudo-class', () => {
    const rules: PageRule[] = [
      {
        prelude: ':last',
        declarations: [['background', 'red', 0]],
        marginBoxes: [],
      },
    ]
    const box = resolvePageBox(2, 3, { size: [100, 100], margin: 0 }, rules)
    expect(box.background).toBeUndefined()
  })

  it('css-page-3 §5.4: only @top-left grows past one third', () => {
    const page = {
      width: 300,
      height: 100,
      margin: { top: 20, right: 10, bottom: 10, left: 10 },
      landscape: false,
      spread: 'right' as const,
      first: true,
      blank: false,
      marginBoxes: [
        { name: 'top-left', content: 'Header in Left Cell', style: {} },
      ],
    }
    const svg = marginBoxSvg(page, 280, 70)
    const x = Number(/<text x="([^"]+)"/.exec(svg)?.[1])
    expect(x).toBe(10)
    expect(svg).toContain('Header in Left Cell')
  })

  it('css-page-3: transparent @page background is not forced white', async () => {
    const { pages } = await paginate(
      <>
        <style>{`@page { size: 80px 80px; margin: 0; background: transparent; }`}</style>
        <div style={{ width: 80, height: 40, background: '#16a34a' }}>ok</div>
      </>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages[0].svg).toMatch(/fill="none"/)
  })

  it('css-page-3: @bottom-center content counter(page)', async () => {
    const { pages } = await paginate(
      <>
        <style>{`@page { size: 80px 80px; margin: 16px; @bottom-center { content: counter(page) } }`}</style>
        <div style={{ width: 40, height: 20 }}>ok</div>
      </>,
      {
        fonts,
        width: 80,
        page: { size: [80, 80], margin: 16 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages[0].svg).toContain('1')
  })
})
