import { describe, expect, it } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

describe('table', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('lays out an HTML table', async () => {
    const svg = await satori(
      <table
        style={{
          width: '100%',
          fontSize: 14,
          backgroundColor: '#eee',
        }}
      >
        <caption>Scores</caption>
        <thead>
          <tr>
            <th>Name</th>
            <th>Pts</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Ada</td>
            <td>12</td>
          </tr>
          <tr>
            <td>Alan</td>
            <td>9</td>
          </tr>
        </tbody>
      </table>,
      { width: 200, height: 160, fonts }
    )
    expect(svg).toContain('<svg')
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('does not leave a gap after a sized column', async () => {
    const boxes: { id: string; left: number; width: number }[] = []
    await satori(
      <table style={{ width: 400, fontSize: 14 }}>
        <tr>
          <td id='a' style={{ width: 40, background: '#fecaca' }}>
            #
          </td>
          <td id='b' style={{ background: '#bfdbfe' }}>
            Name
          </td>
        </tr>
      </table>,
      {
        width: 400,
        height: 60,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id === 'a' || n.props?.id === 'b') {
            boxes.push({ id: n.props.id, left: n.left, width: n.width })
          }
        },
      }
    )
    const a = boxes.find((box) => box.id === 'a')
    const b = boxes.find((box) => box.id === 'b')
    expect(a).toBeTruthy()
    expect(b).toBeTruthy()
    expect(b!.left).toBeLessThan(a!.left + a!.width + 2)
  })

  it('supports colspan', async () => {
    const svg = await satori(
      <table style={{ width: '100%', fontSize: 12 }}>
        <tr>
          <td colSpan={2} style={{ background: '#fecaca' }}>
            wide
          </td>
        </tr>
        <tr>
          <td style={{ background: '#bfdbfe' }}>a</td>
          <td style={{ background: '#bbf7d0' }}>b</td>
        </tr>
      </table>,
      { width: 200, height: 80, fonts }
    )
    expect(await toImage(svg, 200)).toMatchImageSnapshot()
  })

  it('keeps caption outside the row grid', async () => {
    const tops: Record<string, number> = {}
    await satori(
      <table style={{ width: 200, fontSize: 12 }}>
        <caption id='cap'>Title</caption>
        <tr>
          <td id='cell'>Ada</td>
        </tr>
      </table>,
      {
        width: 200,
        height: 80,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id) tops[n.props.id] = n.top
        },
      }
    )
    expect(tops.cell).toBeGreaterThan(tops.cap)
  })

  it('stretch-fits width:auto in a cell of a specified-width table', async () => {
    const boxes: { id: string; width: number; left: number }[] = []
    await satori(
      <table style={{ width: 400, fontSize: 12 }}>
        <tr>
          <td>
            <div
              id='bar'
              style={{
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span id='l'>L</span>
              <span id='r'>R</span>
            </div>
            <div id='card' style={{ display: 'flex' }}>
              body
            </div>
          </td>
        </tr>
      </table>,
      {
        width: 400,
        height: 80,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id) {
            boxes.push({
              id: n.props.id,
              width: n.width,
              left: n.left,
            })
          }
        },
      }
    )
    const bar = boxes.find((b) => b.id === 'bar')
    const card = boxes.find((b) => b.id === 'card')
    const l = boxes.find((b) => b.id === 'l')
    const r = boxes.find((b) => b.id === 'r')
    expect(bar!.width).toBeGreaterThan(300)
    expect(card!.width).toBeGreaterThan(300)
    expect(r!.left).toBeGreaterThan(l!.left + 200)
  })

  it('places a cell after a rowspan (WHATWG occupancy)', async () => {
    const boxes: { id: string; left: number; top: number }[] = []
    await satori(
      <table style={{ width: 200, fontSize: 12 }}>
        <tr>
          <td id='span' rowSpan={2} style={{ background: '#fecaca' }}>
            s
          </td>
          <td id='a' style={{ background: '#bfdbfe' }}>
            a
          </td>
        </tr>
        <tr>
          <td id='b' style={{ background: '#bbf7d0' }}>
            b
          </td>
        </tr>
      </table>,
      {
        width: 200,
        height: 80,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id)
            boxes.push({ id: n.props.id, left: n.left, top: n.top })
        },
      }
    )
    const span = boxes.find((box) => box.id === 'span')
    const a = boxes.find((box) => box.id === 'a')
    const b = boxes.find((box) => box.id === 'b')
    expect(a!.left).toBeGreaterThan(span!.left)
    expect(b!.left).toBeGreaterThan(span!.left)
    expect(b!.top).toBeGreaterThan(a!.top)
  })

  it('css-tables-3 §2.2: a cell as a child of table is wrapped in a row', async () => {
    const boxes: { id: string; top: number; width: number }[] = []
    await satori(
      <table style={{ width: 200, fontSize: 12 }}>
        <td id='c' style={{ background: '#fecaca' }}>
          cell
        </td>
      </table>,
      {
        width: 200,
        height: 60,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id === 'c')
            boxes.push({ id: 'c', top: n.top, width: n.width })
        },
      }
    )
    expect(boxes[0]?.width).toBeGreaterThan(20)
  })

  it('css-tables-3: table-layout:fixed with width 100%', async () => {
    const boxes: { id: string; width: number }[] = []
    await satori(
      <table style={{ width: '100%', tableLayout: 'fixed', fontSize: 12 }}>
        <tr>
          <td id='a'>a</td>
          <td id='b'>b</td>
        </tr>
      </table>,
      {
        width: 200,
        height: 40,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id === 'a' || n.props?.id === 'b')
            boxes.push({ id: String(n.props.id), width: n.width })
        },
      }
    )
    expect(boxes.find((b) => b.id === 'a')?.width).toBeCloseTo(
      boxes.find((b) => b.id === 'b')?.width ?? 0,
      0
    )
  })

  it('css-tables-3: caption-side:bottom sits below the rows', async () => {
    const boxes: { id: string; top: number }[] = []
    await satori(
      <table style={{ width: 200, fontSize: 12, captionSide: 'bottom' }}>
        <caption id='cap'>Scores</caption>
        <tr>
          <td id='c' style={{ height: 20 }}>
            x
          </td>
        </tr>
      </table>,
      {
        width: 200,
        height: 80,
        fonts,
        onNodeDetected(n) {
          if (n.props?.id === 'cap' || n.props?.id === 'c')
            boxes.push({ id: String(n.props.id), top: n.top })
        },
      }
    )
    const cap = boxes.find((b) => b.id === 'cap')
    const c = boxes.find((b) => b.id === 'c')
    expect(cap && c).toBeTruthy()
    expect(cap!.top).toBeGreaterThan(c!.top)
  })
})
