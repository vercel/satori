import { describe, expect, it } from 'vitest'
import { initFonts } from './utils.js'
import { lastLayoutRoot } from '../src/satori.js'
import { fragmentTree } from '../src/pagination/fragment.js'
import { paginate } from '../src/pdf.js'

describe('css-tables-3 §6.2 repeating headers', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('repeats thead with break-inside:avoid when height is at most one quarter of the page', async () => {
    const { pages } = await paginate(
      <div style={{ width: 200 }}>
        <table style={{ width: '100%' }}>
          <thead style={{ breakInside: 'avoid' }}>
            <tr>
              <th style={{ height: 20, background: '#111111' }}>H</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td style={{ height: 40 }}>{i}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
      {
        fonts,
        width: 200,
        page: { size: [200, 100], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    const { slices } = fragmentTree(lastLayoutRoot!, 100)
    expect(slices[1]?.header?.height).toBeGreaterThan(10)
  })

  it('does not repeat thead without break-inside:avoid', async () => {
    const { pages } = await paginate(
      <div style={{ width: 200 }}>
        <table style={{ width: '100%' }}>
          <thead>
            <tr>
              <th style={{ height: 20, background: '#111111' }}>H</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td style={{ height: 40 }}>{i}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
      {
        fonts,
        width: 200,
        page: { size: [200, 100], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    const { slices } = fragmentTree(lastLayoutRoot!, 100)
    expect(slices[1]?.header).toBeFalsy()
  })

  it('does not repeat a thead taller than one quarter of the page', async () => {
    const { pages } = await paginate(
      <div style={{ width: 200 }}>
        <table style={{ width: '100%' }}>
          <thead style={{ breakInside: 'avoid' }}>
            <tr>
              <th style={{ height: 40, background: '#111111' }}>H</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, i) => (
              <tr key={i}>
                <td style={{ height: 40 }}>{i}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
      {
        fonts,
        width: 200,
        page: { size: [200, 100], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    const { slices } = fragmentTree(lastLayoutRoot!, 100)
    expect(slices[1]?.header).toBeFalsy()
  })
})
