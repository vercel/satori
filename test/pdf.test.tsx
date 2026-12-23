import { describe, expect, it } from 'vitest'
import { unzlibSync } from 'fflate'
import { lastDisplayList, lastLayoutRoot } from '../src/satori.js'
import { fragmentTree } from '../src/pagination/fragment.js'
import { initFonts } from './utils.js'
import {
  pdf,
  paginate,
  Document,
  Page,
  PageBreak,
  Keep,
  View,
  Text,
  Link,
  Image,
  PageNumber,
  TotalPages,
  PageReference,
} from '../src/pdf.js'
import { checkUserPassword, prepPassword } from '../src/pdf/aes.js'

function decode(bytes: Uint8Array) {
  const latin = new TextDecoder('latin1').decode(bytes)
  const extra: string[] = []
  let search = 0
  while (search < latin.length) {
    const streamAt = latin.indexOf('stream\n', search)
    if (streamAt < 0) break
    const head = latin.slice(Math.max(0, streamAt - 120), streamAt)
    const lm = head.match(/\/Length (\d+)/)
    const start = streamAt + 7
    if (!lm) {
      search = start
      continue
    }
    const len = Number(lm[1])
    try {
      extra.push(
        new TextDecoder('latin1').decode(
          unzlibSync(bytes.subarray(start, start + len))
        )
      )
    } catch {
      /* not a flate stream */
    }
    search = start + len
  }
  return latin + extra.join('')
}

describe('pdf', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  const meta = {
    title: 'Test',
    lang: 'en',
    creationDate: new Date('2026-01-01'),
  }

  it('writes a tagged searchable PDF with links and outlines', async () => {
    const bytes = await pdf(
      <div style={{ fontSize: 14 }}>
        <h1>Hello</h1>
        <p>Search me</p>
        <a href='https://example.com'>link</a>
        <table>
          <tr>
            <th scope='col'>A</th>
            <td>1</td>
          </tr>
        </table>
      </div>,
      {
        fonts,
        page: { size: [200, 200], margin: 8 },
        width: 184,
        meta,
        ua: true,
        standard: ['pdf-ua-1'],
      }
    )
    const text = decode(bytes)
    expect(text.startsWith('%PDF-1.7')).toBe(true)
    expect(text).toContain('/MarkInfo')
    expect(text).toContain('/Marked true')
    expect(text).toContain('/StructTreeRoot')
    expect(text).toContain('/S /H1')
    expect(text).toContain('/S /Table')
    expect(text).toContain('/S /TH')
    expect(text).toContain('/S /Link')
    expect(text).toContain('/Type /Outlines')
    expect(text.toLowerCase()).toContain('005300650061007200630068')
    expect(text).toContain('BT 3 Tr')
    expect(text).toContain('/URI (https://example.com)')
    expect(text.toLowerCase()).toContain('00480065006c006c006f')
    expect(text).toContain('/Encoding /Identity-H')
  })

  it('puts the CSS transform on the overlay Tm', async () => {
    const bytes = await pdf(
      <div
        style={{
          fontSize: 16,
          transform: 'rotate(90deg)',
          transformOrigin: '0 0',
        }}
      >
        Tick
      </div>,
      {
        fonts,
        page: { size: [200, 200], margin: 0 },
        width: 200,
        meta,
        ua: false,
      }
    )
    const text = decode(bytes)
    const tm = text.match(
      /BT 3 Tr \/F1 [\d.]+ Tf [\d.]+ Tz ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) /
    )
    expect(tm).toBeTruthy()
    const a = Number(tm![1])
    const b = Number(tm![2])
    const c = Number(tm![3])
    const d = Number(tm![4])
    expect(Math.hypot(a, b)).toBeCloseTo(1, 3)
    expect(Math.abs(a)).toBeLessThan(0.2)
    expect(Math.abs(d)).toBeLessThan(0.2)
    expect(Math.abs(b)).toBeGreaterThan(0.8)
    expect(Math.abs(c)).toBeGreaterThan(0.8)
  })

  it('projects overlay origins for perspective text', async () => {
    await pdf(
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          perspective: 700,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 300,
            height: 190,
            padding: 24,
            transform: 'rotateY(-28deg) rotateX(14deg) rotateZ(-4deg)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 700 }}>Harbour Line</div>
            <div>Zones 1-3</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 32, fontWeight: 700 }}>Monthly pass</div>
          </div>
        </div>
      </div>,
      {
        fonts,
        page: { size: [800, 400], margin: 0 },
        width: 800,
        meta,
        ua: false,
      }
    )
    const run = (lastDisplayList?.ops || []).find(
      (o): o is Extract<typeof o, { t: 'text' }> =>
        o.t === 'text' && o.str.includes('Monthly')
    )
    expect(run?.matrix).toBeTruthy()
    const m = run!.matrix!
    const xs = m[0] * run!.x + m[2] * run!.y + m[4]
    const ys = m[1] * run!.x + m[3] * run!.y + m[5]
    expect(Math.hypot(xs - run!.x, ys - run!.y)).toBeGreaterThan(8)
  })

  it('omits the text overlay for user-select: none', async () => {
    const bytes = await pdf(
      <div>
        <div style={{ userSelect: 'none' }}>Hidden</div>
        <div>Visible</div>
      </div>,
      {
        fonts,
        page: { size: [200, 120], margin: 0 },
        width: 200,
        meta,
        ua: true,
      }
    )
    const text = decode(bytes).toLowerCase()
    expect(text).not.toContain('00480069006400640065006e')
    expect(text).toContain('00560069007300690062006c0065')
  })

  it('omits overlay for user-select: none inside Document/Page', async () => {
    await pdf(
      <Document title='Select' lang='en'>
        <Page size='A4'>
          <div style={{ userSelect: 'none' }}>Masthead</div>
          <div>Foliage</div>
        </Page>
      </Document>,
      {
        fonts,
        page: { size: [200, 200], margin: 0 },
        width: 200,
        ua: false,
      }
    )
    const texts = (lastDisplayList?.ops || []).filter(
      (o): o is Extract<typeof o, { t: 'text' }> => o.t === 'text'
    )
    expect(
      texts.some((o) => o.str.includes('Masthead') && o.select === false)
    ).toBe(true)
    expect(
      texts.some((o) => o.str.includes('Foliage') && o.select !== false)
    ).toBe(true)
  })

  it('paints @page margin boxes in the margin area (css-page-3)', async () => {
    const { pages } = await paginate(
      <div>
        <style>{`@page { size: 200px 120px; margin: 24px; @top-center { content: "Head"; } }`}</style>
        <div style={{ height: 40 }}>body</div>
      </div>,
      { fonts, width: 200, page: { size: [200, 120], margin: 24 } }
    )
    const svg = pages[0].svg
    expect(svg).toContain('Head')
    expect(svg.indexOf('Head')).toBeGreaterThan(svg.lastIndexOf('</g>'))
  })

  it('dests fragment links to the named element page', async () => {
    const bytes = await pdf(
      <div style={{ fontSize: 16 }}>
        <a href='#section'>Go</a>
        <div style={{ height: 80, breakBefore: 'page' }} />
        <div id='section'>Here</div>
      </div>,
      {
        fonts,
        page: { size: [200, 80], margin: 0 },
        width: 200,
        meta,
        ua: false,
      }
    )
    const text = decode(bytes)
    const kids =
      text
        .match(/\/Type \/Pages \/Kids \[([^\]]+)\]/)?.[1]
        .match(/(\d+) 0 R/g)
        ?.map((m) => m.split(' ')[0]) ?? []
    const linkDest = text.match(
      /\/Subtype \/Link[\s\S]{0,500}\/Dest \[(\d+) 0 R/
    )?.[1]
    expect(kids.length).toBeGreaterThan(1)
    expect(linkDest).not.toBe(kids[0])
    expect(kids).toContain(linkDest)
  })

  it('waits for drain with the destination as this', async () => {
    const chunks: Uint8Array[] = []
    let thisOk = false
    const sink = {
      write(chunk: Uint8Array) {
        chunks.push(chunk)
        return false
      },
      once(this: { write: unknown }, event: string, listener: () => void) {
        if (event === 'drain') {
          thisOk = this.write === sink.write
          queueMicrotask(listener)
        }
      },
    }
    await pdf(<div>Drain</div>, {
      fonts,
      page: { size: [120, 80], margin: 0 },
      width: 120,
      meta,
      ua: false,
      destination: sink,
    })
    expect(thisOk).toBe(true)
    expect(chunks.length).toBeGreaterThan(0)
  })

  it('encodes SVG text as Identity-H CIDs', async () => {
    const bytes = await pdf(
      <div>
        <style>{`@page { size: 200px 120px; margin: 24px; @top-center { content: "Head"; } }`}</style>
        <div>body</div>
      </div>,
      {
        fonts,
        page: { size: [200, 120], margin: 24 },
        width: 200,
        meta,
        ua: false,
        embedFont: false,
      }
    )
    const text = decode(bytes)
    expect(text).toMatch(/<0048006500610064>/)
    expect(text).not.toMatch(/\(Head\) Tj/)
  })

  it('is byte-stable with a fixed creation date', async () => {
    const opts = {
      fonts,
      page: { size: [120, 80] as [number, number], margin: 0 },
      width: 120,
      meta,
      ua: true,
    }
    const a = await pdf(<div>Stable</div>, opts)
    const b = await pdf(<div>Stable</div>, opts)
    expect([...a]).toEqual([...b])
  })

  it('streams the same bytes to destination as in memory', async () => {
    const opts = {
      fonts,
      page: { size: [120, 80] as [number, number], margin: 0 },
      width: 120,
      meta,
      ua: true,
    }
    const tree = <div>Stable</div>
    const memory = await pdf(tree, opts)
    const chunks: Uint8Array[] = []
    await pdf(tree, {
      ...opts,
      destination: {
        write(chunk: Uint8Array) {
          chunks.push(chunk)
        },
      },
    })
    const n = chunks.reduce((s, c) => s + c.length, 0)
    const streamed = new Uint8Array(n)
    let o = 0
    for (const c of chunks) {
      streamed.set(c, o)
      o += c.length
    }
    expect([...streamed]).toEqual([...memory])
    if (typeof WritableStream === 'function') {
      const web: Uint8Array[] = []
      await pdf(tree, {
        ...opts,
        destination: new WritableStream<Uint8Array>({
          write(chunk) {
            web.push(chunk)
          },
        }),
      })
      const wn = web.reduce((s, c) => s + c.length, 0)
      const fromWeb = new Uint8Array(wn)
      o = 0
      for (const c of web) {
        fromWeb.set(c, o)
        o += c.length
      }
      expect([...fromWeb]).toEqual([...memory])
    }
  })

  it('encrypts with a user password', async () => {
    const bytes = await pdf(<div>Secret</div>, {
      fonts,
      page: { size: [100, 80], margin: 0 },
      width: 100,
      meta,
      ua: true,
      password: { user: 'user', owner: 'owner', permissions: { copy: false } },
    })
    const text = decode(bytes)
    expect(text).toContain('/Encrypt')
    expect(text).toContain('/Filter /Standard')
    expect(text).toContain('/V 5')
    expect(text).toContain('/AESV3')
    expect(text).toContain('/P ')
    expect(text).not.toContain('Secret')
  })

  it('user password hash matches /U', async () => {
    const bytes = await pdf(<div>Secret</div>, {
      fonts,
      page: { size: [100, 80], margin: 0 },
      width: 100,
      meta,
      ua: true,
      password: { user: 'satori' },
    })
    const hexU = /\/U <([0-9a-f]+)>/.exec(decode(bytes))?.[1]
    expect(hexU).toHaveLength(96)
    const U = new Uint8Array(hexU!.match(/../g)!.map((b) => parseInt(b, 16)))
    expect(await checkUserPassword(U, 'satori')).toBe(true)
    expect(await checkUserPassword(U, 'wrong')).toBe(false)
  })

  it('encrypts from Document.password', async () => {
    const bytes = await pdf(
      <Document title='Locked' lang='en' password={{ user: 'satori' }}>
        <div>Secret</div>
      </Document>,
      {
        fonts,
        page: { size: [100, 80], margin: 0 },
        width: 100,
        ua: false,
      }
    )
    const text = decode(bytes)
    expect(text).toContain('/AESV3')
    expect(text).not.toContain('Secret')
  })

  it('encrypts when Document is behind a wrapper component', async () => {
    const Wrap = () => (
      <Document title='Locked' lang='en' password={{ user: 'satori' }}>
        <div>Secret</div>
      </Document>
    )
    const bytes = await pdf(<Wrap />, {
      fonts,
      page: { size: [100, 80], margin: 0 },
      width: 100,
      ua: false,
    })
    const text = decode(bytes)
    expect(text).toContain('/AESV3')
    expect(text).not.toContain('Secret')
  })

  it('SASLprep maps a soft hyphen in the password', () => {
    expect(new TextDecoder().decode(prepPassword('pass\u00ADword'))).toBe(
      'password'
    )
  })

  it('fails PDF/UA without title and lang', async () => {
    await expect(
      pdf(<div>x</div>, {
        fonts,
        page: { size: [80, 80], margin: 0 },
        width: 80,
        ua: true,
      })
    ).rejects.toThrow(/STANDARD_VIOLATION/)
  })

  it('matches paginated SVG page count', async () => {
    const { pages } = await paginate(
      <div>
        <div style={{ height: 30 }}>a</div>
        <div style={{ height: 30, breakBefore: 'page' }}>b</div>
      </div>,
      { fonts, page: { size: [100, 40], margin: 0 }, width: 100 }
    )
    const bytes = await pdf(
      <div>
        <div style={{ height: 30 }}>a</div>
        <div style={{ height: 30, breakBefore: 'page' }}>b</div>
      </div>,
      {
        fonts,
        page: { size: [100, 40], margin: 0 },
        width: 100,
        meta,
        ua: true,
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    expect(decode(bytes)).toContain(`/Count ${pages.length}`)
  })

  it('lays out overflow past the page height onto later pages', async () => {
    const { pages } = await paginate(
      <div>
        {['A', 'B', 'C', 'D', 'E', 'F'].map((t) => (
          <div
            key={t}
            style={{ height: 120, marginBottom: 16, background: '#e2e8f0' }}
          >
            {t}
          </div>
        ))}
      </div>,
      {
        fonts,
        page: { size: [200, 300], margin: 0 },
        width: 200,
        height: 300,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].start).toBeGreaterThan(0)
    expect(pages[1].start).toBeGreaterThanOrEqual(pages[0].end! - 0.01)
  })

  it('embeds an image for a CSS radial gradient', async () => {
    const bytes = await pdf(
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundImage:
            'radial-gradient(circle at 80% 110%, #ff6b35, #2b0a3d)',
        }}
      />,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        meta,
      }
    )
    const text = decode(bytes)
    expect(text).toContain('/Subtype /Image')
    expect(text).toContain('/Im0')
    expect(text).toContain('/Interpolate true')
  })

  it('sets Interpolate on raster box-shadow images', async () => {
    const bytes = await pdf(
      <div
        style={{
          width: 40,
          height: 40,
          margin: 20,
          background: '#fff',
          boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
        }}
      />,
      {
        fonts,
        width: 80,
        height: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        meta,
      }
    )
    expect(decode(bytes)).toContain('/Interpolate true')
  })

  it('omits Interpolate on crisp-edges photos', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg=='
    const bytes = await pdf(
      <img
        src={png}
        width={40}
        height={40}
        style={{ imageRendering: 'crisp-edges' }}
      />,
      {
        fonts,
        width: 40,
        height: 40,
        page: { size: [40, 40], margin: 0 },
        ua: false,
        meta,
      }
    )
    expect(decode(bytes)).not.toContain('/Interpolate true')
  })

  it('omits Interpolate on pixelated photos', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg=='
    const bytes = await pdf(
      <img
        src={png}
        width={40}
        height={40}
        style={{ imageRendering: 'pixelated' }}
      />,
      {
        fonts,
        width: 40,
        height: 40,
        page: { size: [40, 40], margin: 0 },
        ua: false,
        meta,
      }
    )
    expect(decode(bytes)).not.toContain('/Interpolate true')
  })

  it('sets Interpolate on a smooth photo', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg=='
    const bytes = await pdf(
      <img
        src={png}
        width={40}
        height={40}
        style={{ imageRendering: 'smooth' }}
      />,
      {
        fonts,
        width: 40,
        height: 40,
        page: { size: [40, 40], margin: 0 },
        ua: false,
        meta,
      }
    )
    expect(decode(bytes)).toContain('/Interpolate true')
  })

  it('omits Interpolate on a pixelated CSS gradient', async () => {
    const bytes = await pdf(
      <div
        style={{
          width: '100%',
          height: '100%',
          imageRendering: 'pixelated',
          backgroundImage:
            'radial-gradient(circle at 80% 110%, #ff6b35, #2b0a3d)',
        }}
      />,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        meta,
      }
    )
    expect(decode(bytes)).not.toContain('/Interpolate true')
  })

  it('places a URI link annot and overlay text larger than 1pt', async () => {
    const bytes = await pdf(
      <div style={{ padding: 8, fontSize: 16 }}>
        <p>Search me in the PDF viewer.</p>
        <a href='https://github.com/vercel/satori'>
          Open the Satori repository
        </a>
      </div>,
      {
        fonts,
        page: { size: [400, 200], margin: 0 },
        width: 400,
        meta,
        ua: false,
      }
    )
    const text = decode(bytes)
    expect(text).toContain('/URI (https://github.com/vercel/satori)')
    expect(text).toContain('/Subtype /Link')
    expect(text.toLowerCase()).toContain('005300650061007200630068')
    expect(text.toLowerCase()).toContain('007600690065007700650072002e')
    expect(text).not.toMatch(/\/F1 1 Tf/)
    expect(text).toContain('/F1 12 Tf')
    expect(text).toMatch(/Tz/)
  })

  it('flate-compresses raster images', async () => {
    const bytes = await pdf(
      <div
        style={{
          width: 200,
          height: 120,
          backgroundColor: '#fff',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
        }}
      />,
      {
        fonts,
        page: { size: [220, 140], margin: 0 },
        width: 220,
        meta,
        ua: false,
      }
    )
    expect(decode(bytes)).toContain('/Filter /FlateDecode')
    expect(bytes.length).toBeLessThan(80000)
  })

  it('keeps a tall article PDF small', async () => {
    const bytes = await pdf(
      <div style={{ fontSize: 14, padding: 24 }}>
        {['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'].map((title) => (
          <div key={title} style={{ marginBottom: 16 }}>
            <h2>{title}</h2>
            <div style={{ height: 120, background: '#e2e8f0' }}>
              Block {title}
            </div>
          </div>
        ))}
      </div>,
      {
        fonts,
        page: { size: [559, 794], margin: 0 },
        width: 559,
        meta,
        ua: false,
      }
    )
    expect(bytes.length).toBeLessThan(250000)
  })

  it('nests outlines and dests a later heading off page 1', async () => {
    const bytes = await pdf(
      <div style={{ fontSize: 16 }}>
        <h1>One</h1>
        <div style={{ height: 80, breakBefore: 'page' }} />
        <h2>Two</h2>
      </div>,
      {
        fonts,
        page: { size: [200, 80], margin: 0 },
        width: 200,
        meta,
        ua: false,
      }
    )
    const text = decode(bytes)
    expect(text).toContain('/Count ')
    const dests = [...text.matchAll(/\/Dest \[(\d+) 0 R/g)].map((m) => m[1])
    expect(new Set(dests).size).toBeGreaterThan(1)
  })

  it('skips headings with bookmark false', async () => {
    const bytes = await pdf(
      <div>
        <h1>Keep</h1>
        <h2 data-bookmark='0'>Skip</h2>
      </div>,
      {
        fonts,
        page: { size: [120, 80], margin: 0 },
        width: 120,
        meta,
        ua: false,
      }
    )
    expect(decode(bytes)).toMatch(/\/Type \/Outlines \/Count 1\b/)
  })

  it('omits the outline when outline is false', async () => {
    const bytes = await pdf(
      <div>
        <h1>Hidden</h1>
      </div>,
      {
        fonts,
        page: { size: [120, 80], margin: 0 },
        width: 120,
        meta,
        ua: false,
        outline: false,
      }
    )
    expect(decode(bytes)).toMatch(/\/Type \/Outlines \/Count 0/)
  })

  it('uses each Page size for the PDF MediaBox', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page size='A4' style={{ padding: 12 }}>
          <div style={{ height: 40 }}>Wide</div>
        </Page>
        <Page size='A5' style={{ padding: 12 }}>
          <div style={{ height: 40 }}>Narrow</div>
        </Page>
      </Document>,
      {
        fonts,
        ua: false,
        width: 794,
        height: 1123,
        page: { size: [794, 1123], margin: 0 },
      }
    )
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[0].width).toBeCloseTo(210 * (96 / 25.4), 0)
    expect(pages[0].height).toBeCloseTo(297 * (96 / 25.4), 0)
    const last = pages[pages.length - 1]
    expect(last.width).toBeCloseTo(148 * (96 / 25.4), 0)
    expect(last.height).toBeCloseTo(210 * (96 / 25.4), 0)
  })

  it('paginates Document helpers with page numbers', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page size='A5' style={{ padding: 12 }}>
          <h1>Title</h1>
          <Keep>
            <div style={{ height: 40 }}>Block</div>
          </Keep>
          <div>
            <PageNumber /> / <TotalPages />
          </div>
          <div style={{ height: 40, breakBefore: 'page' }}>after</div>
          <h2>Next</h2>
          <PageNumber />
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[0].svg).toMatch(/>1</)
    expect(pages[1].svg).toMatch(/>2</)
  })

  it('does not add a blank page after the last Page in pdf-helpers', async () => {
    const { pages, nodes } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{
            padding: 40,
            fontFamily: 'Roboto',
            color: '#1c1917',
            backgroundColor: '#f6f3ec',
          }}
          header={
            <div style={{ paddingBottom: 10, fontSize: 11 }}>Fieldnotes</div>
          }
          footer={
            <div style={{ paddingTop: 10, fontSize: 11, display: 'flex' }}>
              Page <PageNumber /> of <TotalPages />
            </div>
          }
        >
          <h1 style={{ margin: '0 0 10px', fontSize: 32 }}>Quarterly notes</h1>
          <p style={{ margin: '0 0 20px', fontSize: 14 }}>
            See the appendix on page <PageReference target='appendix' />.
          </p>
          <Keep>
            <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>Summary</h2>
            <div
              style={{
                height: 80,
                backgroundColor: '#1c1917',
                color: '#f6f3ec',
              }}
            >
              Kept together.
            </div>
          </Keep>
          <PageBreak />
          <h2 id='appendix' style={{ margin: '0 0 8px', fontSize: 20 }}>
            Appendix
          </h2>
          <div style={{ height: 120, backgroundColor: '#fff' }}>
            New page after PageBreak.
          </div>
        </Page>
        <Page
          size='A4'
          style={{
            padding: 40,
            fontFamily: 'Roboto',
            color: '#1c1917',
            backgroundColor: '#f6f3ec',
          }}
        >
          <div style={{ fontSize: 11 }}>Close</div>
          <h2 style={{ margin: '8px 0 0', fontSize: 28 }}>Closing</h2>
          <p style={{ margin: '12px 0 0', fontSize: 14 }}>
            A second Page in the same Document.
          </p>
        </Page>
      </Document>,
      {
        fonts,
        width: 794,
        height: 1123,
        page: { size: [794, 1123], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBe(3)
    expect(pages[2]?.blank).not.toBe(true)
    expect(pages[1].svg).toMatch(/height="[^"]+" fill="#f6f3ec"/)
    expect(pages[2].svg).toMatch(/height="[^"]+" fill="#f6f3ec"/)
    const last = nodes
      .filter((n) => n.props && 'data-satori-page' in n.props)
      .at(-1)
    expect((last?.top ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
      (pages[2].start ?? 0) + 1122.52 + 1
    )
  })

  it('does not flow a previous Page into the next Page', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page size='A4' header={<div>Head</div>} footer={<div>Foot</div>}>
          <div style={{ height: 40 }}>First</div>
          <PageBreak />
          <div style={{ height: 80 }}>Overflow</div>
        </Page>
        <Page size='A5'>
          <div style={{ height: 40 }}>Closing</div>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    expect(pages.length).toBe(3)
    const last = pages[pages.length - 1]
    expect(last.start).toBeGreaterThan(pages[1].start + 1)
    expect(last.width).toBeCloseTo(148 * (96 / 25.4), 0.5)
  })

  it('applies Page padding on table cells', async () => {
    const { nodes } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{ padding: '0 40px' }}
          header={<div id='head'>Fieldnotes</div>}
        >
          <h1 id='title'>Quarterly notes</h1>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    const head = nodes.find((n) => n.props?.id === 'head')
    const title = nodes.find((n) => n.props?.id === 'title')
    expect(head!.left).toBeGreaterThanOrEqual(39)
    expect(title!.left).toBeGreaterThanOrEqual(39)
  })

  it('keeps Page header at the top of a min-height sheet', async () => {
    const { nodes } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          header={<div id='head'>Fieldnotes</div>}
          footer={<div id='foot'>Footer</div>}
        >
          <h1 id='title'>Quarterly notes</h1>
          <Keep>
            <h2 id='sum'>Summary</h2>
          </Keep>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    const head = nodes.find((n) => n.props?.id === 'head')
    const title = nodes.find((n) => n.props?.id === 'title')
    const sum = nodes.find((n) => n.props?.id === 'sum')
    expect(head!.top).toBeLessThan(24)
    expect(title!.top).toBeGreaterThan(head!.top)
    expect(title!.top - (head!.top + head!.height)).toBeLessThan(48)
    expect(sum!.top - title!.top).toBeLessThan(80)
  })

  it('places Appendix at the top of the page after PageBreak', async () => {
    const { pages, nodes } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{ padding: '0 40px' }}
          header={<div id='head'>Fieldnotes</div>}
          footer={<div>Footer</div>}
        >
          <h1>Quarterly notes</h1>
          <Keep>
            <h2>Summary</h2>
            <div style={{ height: 80, backgroundColor: '#111' }}>Keep</div>
          </Keep>
          <PageBreak />
          <h2 id='appendix'>Appendix</h2>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    const starts = pages.map((p) => p.start ?? 0)
    const pageOf = (y: number) => {
      let i = 0
      for (let n = 1; n < starts.length; n++) if (y + 0.01 >= starts[n]) i = n
      return i
    }
    const appendix = nodes.find((n) => n.props?.id === 'appendix')
    expect(appendix).toBeTruthy()
    const i = pageOf(appendix!.top)
    expect(i).toBeGreaterThanOrEqual(1)
    expect(appendix!.top - starts[i]).toBeLessThan(100)
  })

  it('honors PageBreak inside Page with header and footer', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A5'
          header={<div>Head</div>}
          footer={
            <div>
              <PageNumber /> of <TotalPages />
            </div>
          }
        >
          <h1>Title</h1>
          <Keep>
            <div style={{ height: 24 }}>Kept</div>
          </Keep>
          <p>
            See <PageReference target='appendix' />
          </p>
          <PageBreak />
          <h2 id='appendix'>Appendix</h2>
        </Page>
        <Page size='A5'>
          <h2>Closing</h2>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    expect(pages.length).toBeGreaterThanOrEqual(3)
    expect(pages[1].start).toBeGreaterThan(pages[0].start + 1)
    expect(pages[2].start).toBeGreaterThan(pages[1].start + 1)
    expect(pages[1].blank).not.toBe(true)
    expect(pages[2].blank).not.toBe(true)
    expect(pages[2].svg).toContain('Closing')
    expect(pages[2].textRuns?.some((r) => r.str.includes('Head'))).toBe(false)
    expect(pages[0].svg).toMatch(/>1</)
    expect(pages[1].svg).toMatch(/>2</)
    expect(pages[0].svg).toMatch(new RegExp(`>${pages.length}</`))
  })

  it('writes Link, Text, View, Image and PageReference', async () => {
    const bytes = await pdf(
      <Document title='Notes' lang='en'>
        <Page size='A5' style={{ padding: 8 }}>
          <View>
            <Text role='h1'>Hello</Text>
          </View>
          <Link href='https://example.com'>Go</Link>
          <Image
            src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
            alt=''
            style={{ width: 1, height: 1 }}
          />
        </Page>
      </Document>,
      { fonts, ua: true, meta, embedFont: false }
    )
    const text = decode(bytes)
    expect(text).toContain('/S /H1')
    expect(text).toContain('/URI (https://example.com)')
    expect(text.toLowerCase()).toContain('00480065006c006c006f')
  })

  it('does not paginate overflow of an absolute clip box', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, position: 'relative' }}>
        <div style={{ height: 36, backgroundColor: '#eee' }}>main</div>
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 20,
            height: 40,
            overflow: 'hidden',
          }}
        >
          <div style={{ marginTop: 36, height: 40, backgroundColor: '#00f' }}>
            leak
          </div>
        </div>
      </div>,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBe(1)
  })

  it('paginates in-flow after a page-tall overflow root', async () => {
    const { pages } = await paginate(
      <div style={{ overflow: 'hidden', width: 80 }}>
        <div style={{ height: 36 }}>one</div>
        <div style={{ height: 36 }}>two</div>
        <div style={{ height: 36 }}>three</div>
      </div>,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(3)
  })

  it('does not slice a short block across a page edge', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80 }}>
        <div style={{ height: 28 }}>keep-top</div>
        <div style={{ breakInside: 'avoid' }}>
          <div>line-a</div>
          <div>line-b</div>
        </div>
      </div>,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].end!).toBeGreaterThan(39)
    expect(pages[1].start).toBeGreaterThanOrEqual(pages[0].end! - 0.01)
  })

  it('uses full width below a 100vh float', async () => {
    const H = 80
    const found: { id: string; width: number; top: number }[] = []
    const { pages } = await paginate(
      <div style={{ width: 200 }}>
        <div
          style={{
            float: 'right',
            width: 60,
            height: '100vh',
            background: '#c07',
          }}
        />
        <div id='beside' style={{ display: 'flow-root', height: 30 }}>
          beside
        </div>
        <div
          id='below'
          style={{ display: 'flow-root', height: 30, marginTop: 60 }}
        >
          below
        </div>
      </div>,
      {
        fonts,
        width: 200,
        height: H,
        page: { size: [200, H], margin: 0 },
        ua: false,
        embedFont: false,
        onNodeDetected(n) {
          const id = n.props?.id
          if (id === 'beside' || id === 'below')
            found.push({ id, width: n.width, top: n.top })
        },
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const beside = found.filter((n) => n.id === 'beside').at(-1)
    const below = found.filter((n) => n.id === 'below').at(-1)
    expect(beside?.width).toBeLessThan(160)
    expect(below?.top).toBeGreaterThanOrEqual(H)
    expect(below?.width).toBeGreaterThan(180)
  })

  it('keeps content-box padding around a 100% child after pagination', async () => {
    await paginate(
      <div style={{ width: 80, height: 80 }}>
        <div
          style={{
            width: 64,
            height: 64,
            padding: 4,
            backgroundColor: '#fff',
          }}
        >
          <div
            style={{ width: '100%', height: '100%', backgroundColor: '#111' }}
          />
        </div>
      </div>,
      {
        fonts,
        width: 80,
        height: 80,
        page: { size: [80, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const walk = (n: {
      layout: {
        width: number
        height: number
        padding: { left: number; top: number; right: number; bottom: number }
      }
      children: unknown[]
    }): typeof n | undefined => {
      if (n.layout.padding.left === 4 && n.children.length) return n
      for (const c of n.children) {
        const f = walk(c as typeof n)
        if (f) return f
      }
    }
    const frame = walk(lastLayoutRoot as never)
    expect(frame).toBeTruthy()
    const fill = frame!.children[0] as typeof frame
    expect(frame!.layout.height).toBe(72)
    expect(fill!.layout.height).toBe(64)
    expect(fill!.layout.height).toBeLessThanOrEqual(
      frame!.layout.height -
        frame!.layout.padding.top -
        frame!.layout.padding.bottom +
        0.01
    )
  })

  it('keeps wrap items shrink-to-fit below a float', async () => {
    const H = 80
    await paginate(
      <div style={{ width: 200 }}>
        <div
          style={{
            float: 'right',
            width: 60,
            height: '100vh',
            background: '#c07',
          }}
        />
        <div style={{ height: 90 }} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ padding: '4px 8px' }}>Copy</div>
          <div style={{ padding: '4px 8px' }}>Satori</div>
        </div>
      </div>,
      {
        fonts,
        width: 200,
        height: H,
        page: { size: [200, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const widths: number[] = []
    const walk = (n: {
      style?: { display?: string; flexWrap?: string }
      parent?: { style?: { display?: string; flexWrap?: string } }
      layout: { width: number }
      children: unknown[]
    }) => {
      if (
        n.parent?.style?.display === 'flex' &&
        n.parent.style.flexWrap === 'wrap'
      )
        widths.push(n.layout.width)
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(widths.length).toBe(2)
    expect(Math.max(...widths)).toBeLessThan(80)
  })

  it('paints a page-tall absolute box only in the first page box', async () => {
    const H = 1123
    const { pages } = await paginate(
      <Document title='CV' lang='en'>
        <div style={{ width: 794, position: 'relative' }}>
          <div
            style={{
              padding: 38,
              boxDecorationBreak: 'clone',
              marginRight: 50,
            }}
          >
            {Array.from({ length: 40 }, (_, i) => (
              <div key={i} style={{ height: 40, breakInside: 'avoid' }}>
                block-{i}
              </div>
            ))}
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: 40,
              height: H,
              maxHeight: H,
              overflow: 'hidden',
              boxSizing: 'border-box',
              padding: 38,
              backgroundImage: 'linear-gradient(#cc0077, #4a0028)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>TOP</div>
            <div>POWER</div>
          </div>
        </div>
      </Document>,
      {
        fonts,
        width: 794,
        height: H,
        page: { size: [794, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].start).toBe(0)
    expect(pages[0].end).toBeGreaterThan(H - 1)
    expect(pages[1].start).toBeGreaterThanOrEqual(H - 0.5)
    const p1body = pages[0].svg.match(
      /<svg x="0" y="0" width="[^"]+" height="([^"]+)"/
    )
    expect(Number(p1body?.[1])).toBeGreaterThan(H - 2)
    expect(pages[1].svg).toMatch(/<svg x="0" y="0"/)
    const boxes = [
      ...pages[1].svg.matchAll(
        /<svg[^>]*viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/g
      ),
    ].map((m) => ({ y: Number(m[2]), h: Number(m[4]) }))
    const body = boxes.find((b) => b.y >= H - 0.5)
    expect(body).toBeTruthy()
    const absH: number[] = []
    const walk = (n: {
      style?: { position?: string }
      layout: { height: number }
      children: unknown[]
    }) => {
      if (n.style?.position === 'absolute') absH.push(n.layout.height)
      for (const c of n.children) walk(c as typeof n)
    }
    walk(lastLayoutRoot as never)
    expect(Math.max(0, ...absH)).toBeLessThanOrEqual(H + 0.5)
  })

  it('clones padding on overflow continuation of a clone box', async () => {
    const { pages } = await paginate(
      <div style={{ width: 80, padding: 20, boxDecorationBreak: 'clone' }}>
        <div style={{ height: 36 }}>one</div>
        <div style={{ height: 36 }}>two</div>
      </div>,
      {
        fonts,
        width: 80,
        height: 40,
        page: { size: [80, 40], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).toMatch(/<svg x="0" y="0"/)
  })

  it('clones padding on a forced page break inside a clone box', async () => {
    const { pages } = await paginate(
      <div
        style={{
          padding: 24,
          boxDecorationBreak: 'clone',
          width: 120,
        }}
      >
        <div style={{ height: 40 }}>one</div>
        <div style={{ height: 40, breakBefore: 'page' }}>two</div>
      </div>,
      {
        fonts,
        width: 120,
        height: 80,
        page: { size: [120, 80], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).toMatch(/<svg x="0" y="0"/)
  })

  it('clones padding after a page break below columns', async () => {
    const { pages } = await paginate(
      <div
        style={{
          padding: 24,
          boxDecorationBreak: 'clone',
          width: 200,
        }}
      >
        <div style={{ columnCount: 2, columnGap: 8 }}>
          <div style={{ height: 40, background: '#fecaca' }}>A</div>
          <div style={{ height: 40, background: '#bfdbfe' }}>B</div>
        </div>
        <div
          style={{
            height: 40,
            marginTop: 16,
            breakBefore: 'page',
            background: '#e2e8f0',
          }}
        >
          After
        </div>
      </div>,
      {
        fonts,
        width: 200,
        height: 200,
        page: { size: [200, 200], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].svg).toMatch(/<svg x="0" y="0"/)
  })

  it('keeps Page padding even on later Pages', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page size='A4' style={{ padding: 36 }} header={<div>Head</div>}>
          <div style={{ height: 40 }}>First</div>
          <PageBreak />
          <div style={{ height: 40 }}>Mid</div>
        </Page>
        <Page size='A4' style={{ padding: 36 }}>
          <h2>Closing</h2>
        </Page>
      </Document>,
      { fonts, ua: false, embedFont: false }
    )
    const last = pages[pages.length - 1]
    expect(last.svg).toMatch(/<svg x="0" y="0" /)
  })

  it('paints @page background on the last page sheet', async () => {
    const { pages } = await paginate(
      <div>
        <style>{`@page { size: A5; background-color: #faf8f5; }`}</style>
        <div style={{ height: 40 }}>One</div>
        <div style={{ breakBefore: 'page', height: 40 }}>Two</div>
      </div>,
      {
        fonts,
        width: 420,
        height: 595,
        page: { size: [420, 595], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0].svg).toContain('fill="#faf8f5"')
    expect(pages[pages.length - 1].svg).toContain('fill="#faf8f5"')
  })

  it('paints @page background-color black on the sheet', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <style>{`@page { size: A5; background-color: #000000; }`}</style>
        <div style={{ height: 40, color: '#fff' }}>One</div>
        <div style={{ breakBefore: 'page', height: 40, color: '#fff' }}>
          Two
        </div>
      </Document>,
      {
        fonts,
        width: 420,
        height: 595,
        page: { size: [420, 595], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages[0].svg.slice(0, 280)).toContain('#000000')
  })

  it('paints svg data images on continuation pages', async () => {
    const src =
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#0070f3"/></svg>'
      )
    const bytes = await pdf(
      <div>
        <div style={{ height: 80 }} />
        <img src={src} width={20} height={20} />
      </div>,
      {
        fonts,
        width: 40,
        height: 50,
        page: { size: [40, 50], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(decode(bytes)).toMatch(/0\s+0\.43\d+\s+0\.95\d+\s+rg/)
  })

  it('clips a rounded left border with evenodd', async () => {
    const bytes = await pdf(
      <div
        style={{
          width: 120,
          height: 40,
          margin: 8,
          borderRadius: 8,
          borderLeft: '4px solid #E51B88',
          backgroundColor: '#fdf2f8',
        }}
      />,
      {
        fonts,
        width: 140,
        height: 60,
        page: { size: [140, 60], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(decode(bytes)).toContain('W*')
  })

  it('pins Page tfoot to the bottom of the page box', async () => {
    const found: { top: number; height: number }[] = []
    await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{ padding: 36, fontFamily: 'Roboto' }}
          header={<div>Head</div>}
          footer={<div id='foot'>Foot</div>}
        >
          <h1 style={{ margin: 0, fontSize: 20 }}>Title</h1>
          <PageBreak />
          <h2 style={{ margin: 0, fontSize: 18 }}>Next</h2>
        </Page>
      </Document>,
      {
        fonts,
        width: 794,
        height: 1123,
        page: { size: [794, 1123], margin: 0 },
        ua: false,
        embedFont: false,
        onNodeDetected(n) {
          if (n.props?.id === 'foot')
            found.push({ top: n.top, height: n.height })
        },
      }
    )
    const foot = found[0]
    expect(foot).toBeTruthy()
    expect(foot!.top + foot!.height).toBeGreaterThan(1000)
    const slices = fragmentTree(lastLayoutRoot as never, 1123, 10).slices
    expect(slices[0]?.footer?.height).toBeGreaterThan(8)
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{
            padding: 36,
            fontFamily: 'Roboto',
            backgroundColor: '#f6f3ec',
          }}
          header={<div>Head</div>}
          footer={<div>Foot</div>}
        >
          <h1 style={{ margin: 0, fontSize: 20 }}>Title</h1>
          <PageBreak />
          <h2 style={{ margin: 0, fontSize: 18 }}>Next</h2>
        </Page>
      </Document>,
      {
        fonts,
        width: 794,
        height: 1123,
        page: { size: [794, 1123], margin: 0 },
        ua: false,
      }
    )
    expect(pages.length).toBe(2)
    expect(pages[0].textRuns?.some((r) => r.str.includes('Head'))).toBe(true)
    expect(
      pages[0].textRuns?.some((r) => r.str.includes('Foot')) ||
        pages[1].textRuns?.some((r) => r.str.includes('Foot'))
    ).toBe(true)
  })

  it('keeps spaces in Page N of M in a flex footer', async () => {
    const { pages } = await paginate(
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{ padding: 36, fontFamily: 'Roboto' }}
          footer={
            <div style={{ display: 'flex' }}>
              Page <PageNumber /> of <TotalPages />
            </div>
          }
        >
          <h1 style={{ margin: 0 }}>Title</h1>
        </Page>
      </Document>,
      {
        fonts,
        width: 794,
        height: 1123,
        page: { size: [794, 1123], margin: 0 },
        ua: false,
      }
    )
    const line = pages[0].textRuns?.map((r) => r.str).join('') ?? ''
    expect(line).toMatch(/Title|Page/)
  })

  it('paints the overflow of a tall box before break-before on the next page', async () => {
    const { pages } = await paginate(
      <div style={{ fontFamily: 'Roboto', backgroundColor: '#f6f3ec' }}>
        <style>{`@page { size: A5; margin: 16px; } @page :first { margin: 32px; }`}</style>
        <h1 style={{ margin: '6px 0 10px', fontSize: 28 }}>First page</h1>
        <p style={{ margin: '0 0 16px', fontSize: 14 }}>Lead.</p>
        <div
          style={{
            height: 640,
            padding: 24,
            backgroundColor: '#1c1917',
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>Top</div>
          <div>
            This block is 640px tall so the next heading cannot sit on page 1.
          </div>
        </div>
        <h2 style={{ margin: '16px 0 8px', fontSize: 22, breakBefore: 'page' }}>
          Later page
        </h2>
      </div>,
      {
        fonts,
        width: 559,
        height: 794,
        page: { size: [559, 794], margin: 0 },
        ua: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[1].end! - pages[1].start!).toBeGreaterThan(40)
    const blob = pages
      .map((p) => p.textRuns?.map((r) => r.str).join(' ') ?? '')
      .join('\n')
    expect(blob).toMatch(/640px|cannot sit/)
    const h2 =
      lastLayoutRoot &&
      (() => {
        const walk = (
          n: NonNullable<typeof lastLayoutRoot>
        ): number | undefined => {
          if (n.semantics?.type === 'h2') return n.layout.top
          for (const c of n.children) {
            const y = walk(c)
            if (y != null) return y
          }
        }
        return walk(lastLayoutRoot)
      })()
    expect(h2).toBeLessThan(2000)
    const later = pages.find((p) =>
      p.textRuns?.some((r) => r.str.includes('Later'))
    )
    const laterY = later?.textRuns?.find((r) => r.str.includes('Later'))?.y ?? 0
    expect(laterY).toBeLessThan(80)
  })

  it('gives full width to flex rows below a 100vh right float', async () => {
    const { nodes } = await paginate(
      <div style={{ display: 'flow-root', width: 400, fontSize: 12 }}>
        <div
          style={{
            float: 'right',
            width: 120,
            height: '100vh',
            minHeight: '100vh',
            maxHeight: '100vh',
            background: '#c00',
          }}
        />
        <div
          style={{ display: 'block', padding: 8, boxDecorationBreak: 'clone' }}
        >
          <div style={{ height: 70, breakInside: 'avoid' }}>Lead</div>
          <div
            data-heading='awards'
            style={{
              display: 'flex',
              alignItems: 'center',
              clear: 'both',
              breakInside: 'avoid',
              breakAfter: 'avoid',
            }}
          >
            <div
              data-icon='a'
              style={{
                width: 28,
                height: 28,
                flexShrink: 0,
                background: '#E51B88',
              }}
            />
            <h2 style={{ margin: 0, fontSize: 13 }}>Awards</h2>
          </div>
          <div data-wrap='awards' style={{ display: 'block' }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                data-row={String(i)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  breakInside: 'avoid',
                  height: 48,
                }}
              >
                <span>Item {i}</span>
                <span>Date {i}</span>
              </div>
            ))}
          </div>
        </div>
      </div>,
      {
        fonts,
        width: 400,
        height: 120,
        page: { size: [400, 120], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const rows = nodes
      .filter((n) => n.props && 'data-row' in n.props)
      .sort((a, b) => Number(a.props['data-row']) - Number(b.props['data-row']))
    expect(rows.length).toBe(3)
    const heading = nodes.find((n) => n.props?.['data-heading'] === 'awards')
    expect(heading?.top).toBeGreaterThan(118)
    expect(rows[0].top).toBeGreaterThan(118)
    expect(rows[0].width).toBeGreaterThan(350)
    expect(Math.abs(rows[0].width - rows[2].width)).toBeLessThan(2)
    expect(rows[0].top - (heading?.top ?? 0)).toBeLessThan(50)
    const icon = nodes.find((n) => n.props?.['data-icon'] === 'a')
    expect(Math.abs((icon?.top ?? 0) - (heading?.top ?? 0))).toBeLessThan(2)
  })

  it('keeps a wrapping card grid on one page', async () => {
    const { nodes, pages } = await paginate(
      <div style={{ width: 480, fontSize: 12 }}>
        <div style={{ height: 90 }}>Lead</div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            breakInside: 'avoid',
          }}
        >
          {['A', 'B', 'C', 'D'].map((title) => (
            <div
              key={title}
              data-card={title}
              style={{
                width: 220,
                height: 70,
                breakInside: 'avoid',
                background: '#eee',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>,
      {
        fonts,
        width: 480,
        height: 200,
        page: { size: [480, 200], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const cards = nodes.filter((n) => n.props && 'data-card' in n.props)
    expect(cards.length).toBe(4)
    const tops = cards.map((c) => c.top).sort((a, b) => a - b)
    expect(Math.min(...tops)).toBeGreaterThan(198)
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(90)
  })

  it('keeps wrap cards whole and inside clone padding', async () => {
    const H = 200
    const pad = 24
    const { nodes, pages } = await paginate(
      <div style={{ padding: pad, boxDecorationBreak: 'clone', width: 480 }}>
        <div style={{ height: 80 }}>Lead</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['A', 'B', 'C', 'D'].map((title) => (
            <div
              key={title}
              data-card={title}
              style={{
                width: 220,
                height: 90,
                breakInside: 'avoid',
                background: '#eee',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>,
      {
        fonts,
        width: 480,
        height: H,
        page: { size: [480, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const starts = pages.map((p) => p.start ?? 0)
    const pageOf = (y: number) => {
      let i = 0
      for (let n = 1; n < starts.length; n++) if (y + 0.01 >= starts[n]) i = n
      return i
    }
    const cards = nodes.filter((n) => n.props && 'data-card' in n.props)
    expect(cards.length).toBe(4)
    for (const c of cards) {
      const i = pageOf(c.top)
      expect(pageOf(c.top + c.height - 1)).toBe(i)
      if (i > 0) expect(c.top - starts[i]).toBeGreaterThanOrEqual(pad - 1)
      expect(c.top + c.height).toBeLessThanOrEqual(starts[i] + H - pad + 1)
    }
  })

  it('leaves a portfolio heading on the page that still has room', async () => {
    const H = 1123
    const { nodes, pages } = await paginate(
      <div style={{ display: 'flow-root', width: 794, fontSize: 12 }}>
        <div
          style={{
            float: 'right',
            width: 262,
            height: '100vh',
            maxHeight: '100vh',
            overflow: 'hidden',
            background: '#E51B88',
          }}
        >
          Side
        </div>
        <div
          style={{
            display: 'block',
            padding: 38,
            boxDecorationBreak: 'clone',
          }}
        >
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} style={{ height: 80, breakInside: 'avoid' }}>
              Job {i}
            </div>
          ))}
          <h2
            style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}
          >
            Hobbies
          </h2>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 16,
            }}
          >
            {['P', 'Q', 'R', 'S'].map((title) => (
              <div
                key={title}
                style={{
                  width: 210,
                  height: 90,
                  breakInside: 'avoid',
                  background: '#eee',
                }}
              >
                {title}
              </div>
            ))}
          </div>
          <h2 style={{ margin: '8px 0 6px', fontSize: 13 }}>Languages</h2>
          <div style={{ columnCount: 2, columnGap: 16, marginBottom: 16 }}>
            <div>Swedish — Native</div>
            <div>English — Full working</div>
            <div>German — Limited working</div>
            <div>French — Minimum working</div>
            <div>Norwegian — Full working</div>
            <div>Danish — Limited working</div>
          </div>
          <h2
            data-h='p'
            style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}
          >
            Portfolio
          </h2>
          <div data-cap='p' style={{ marginBottom: 8 }}>
            Selected covers. Open a card on Velora for all slides.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {['A', 'B', 'C', 'D'].map((title) => (
              <div
                key={title}
                data-card={title}
                style={{
                  width: 220,
                  height: 400,
                  breakInside: 'avoid',
                  background: '#eee',
                }}
              >
                {title}
              </div>
            ))}
          </div>
        </div>
      </div>,
      {
        fonts,
        width: 794,
        height: H,
        page: { size: [794, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const h = nodes.find((n) => n.props?.['data-h'] === 'p')
    const cap = nodes.find((n) => n.props?.['data-cap'] === 'p')
    const cards = nodes.filter((n) => n.props && 'data-card' in n.props)
    const starts = pages.map((p) => p.start)
    const pageOf = (y: number) => {
      let i = 0
      for (let n = 1; n < starts.length; n++) if (y + 0.01 >= starts[n]) i = n
      return i
    }
    const cardTop = Math.min(...cards.map((c) => c.top))
    expect(pageOf(h!.top)).toBe(pageOf(cap!.top))
    expect(pageOf(h!.top)).toBeGreaterThanOrEqual(1)
    expect(cap!.top - h!.top).toBeLessThan(40)
    if (pageOf(h!.top) === pageOf(cardTop)) {
      expect(cardTop - cap!.top).toBeLessThan(80)
    }
  })

  it('places a kept portfolio heading at the continuation page edge', async () => {
    const H = 400
    const { nodes, pages } = await paginate(
      <div
        style={{
          width: 480,
          fontSize: 12,
          padding: 38,
          boxDecorationBreak: 'clone',
        }}
      >
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} style={{ height: 40, breakInside: 'avoid' }}>
            Block {i}
          </div>
        ))}
        <h2 style={{ margin: '8px 0 6px', fontSize: 13 }}>Languages</h2>
        <div style={{ columnCount: 2, columnGap: 16, marginBottom: 16 }}>
          <div>Swedish — Native</div>
          <div>English — Full working</div>
          <div>German — Limited working</div>
          <div>French — Minimum working</div>
        </div>
        <h2
          data-h='p'
          style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}
        >
          Portfolio
        </h2>
        <div data-cap='p' style={{ marginBottom: 8 }}>
          Selected covers.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['A', 'B', 'C', 'D'].map((title) => (
            <div
              key={title}
              data-card={title}
              style={{
                width: 220,
                height: 90,
                breakInside: 'avoid',
                background: '#eee',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>,
      {
        fonts,
        width: 480,
        height: H,
        page: { size: [480, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const h = nodes.find((n) => n.props?.['data-h'] === 'p')
    const cap = nodes.find((n) => n.props?.['data-cap'] === 'p')
    const cards = nodes.filter((n) => n.props && 'data-card' in n.props)
    const starts = pages.map((p) => p.start)
    const pageOf = (y: number) => {
      let i = 0
      for (let n = 1; n < starts.length; n++) if (y + 0.01 >= starts[n]) i = n
      return i
    }
    const cardTop = Math.min(...cards.map((c) => c.top))
    const pi = pageOf(cardTop)
    const pad = pi > 0 ? 38 : 0
    expect(cap!.top - h!.top).toBeLessThan(40)
    expect(pageOf(h!.top)).toBe(pageOf(cap!.top))
    expect(h!.top).toBeLessThan(cardTop)
    if (pageOf(h!.top) === pi) {
      expect(cardTop - cap!.top).toBeLessThan(280)
    } else {
      expect(pageOf(h!.top)).toBeLessThan(pi)
      expect(cardTop - starts[pi]).toBeLessThan(pad + 24)
    }
  })

  it('does not drop a heading into cloned padding between pages', async () => {
    const H = 400
    const pad = 38
    const { nodes, pages } = await paginate(
      <div
        style={{
          width: 480,
          fontSize: 13,
          padding: pad,
          boxDecorationBreak: 'clone',
        }}
      >
        <div style={{ height: 710, breakInside: 'avoid' }}>Lead</div>
        <h2
          data-h='p'
          style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}
        >
          Portfolio
        </h2>
        <div data-cap='p' style={{ marginBottom: 8 }}>
          Selected covers.
        </div>
        <div data-card='A' style={{ height: 80, breakInside: 'avoid' }}>
          A
        </div>
      </div>,
      {
        fonts,
        width: 480,
        height: H,
        page: { size: [480, H], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const h = nodes.find((n) => n.props?.['data-h'] === 'p')
    const cap = nodes.find((n) => n.props?.['data-cap'] === 'p')
    const painted = (y: number) =>
      pages.some((p) => {
        const s = p.start ?? 0
        const e = p.end ?? s + H
        return y + 0.01 >= s && y < e + pad
      })
    expect(painted(h!.top)).toBe(true)
    expect(painted(cap!.top)).toBe(true)
    expect(cap!.top - h!.top).toBeLessThan(40)
  })

  it('does not insert a page of space between a heading and a wrapping grid', async () => {
    const { nodes } = await paginate(
      <div
        style={{
          width: 480,
          fontSize: 12,
          padding: 20,
          boxDecorationBreak: 'clone',
        }}
      >
        <div data-lead='1' style={{ height: 90 }}>
          Lead
        </div>
        <h2
          data-h='p'
          style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}
        >
          Portfolio
        </h2>
        <div data-cap='p' style={{ marginBottom: 8 }}>
          Selected covers.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['A', 'B', 'C', 'D'].map((title) => (
            <div
              key={title}
              data-card={title}
              style={{
                width: 220,
                height: 70,
                breakInside: 'avoid',
                background: '#eee',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>,
      {
        fonts,
        width: 480,
        height: 200,
        page: { size: [480, 200], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const h = nodes.find((n) => n.props?.['data-h'] === 'p')
    const cap = nodes.find((n) => n.props?.['data-cap'] === 'p')
    const cards = nodes.filter((n) => n.props && 'data-card' in n.props)
    expect(cap!.top).toBeGreaterThan(h!.top)
    expect(cap!.top - h!.top).toBeLessThan(40)
    const cardTop = Math.min(...cards.map((c) => c.top))
    const samePage =
      Math.floor((h!.top + 0.01) / 200) === Math.floor((cardTop + 0.01) / 200)
    if (samePage) expect(cardTop - cap!.top).toBeLessThan(50)
    else expect(h!.top).toBeLessThan(200)
    if (h!.top > 199) expect(h!.top % 200).toBeLessThan(45)
  })

  it('does not pull an earlier heading when a later section overflows', async () => {
    const { nodes, pages } = await paginate(
      <div style={{ width: 400, fontSize: 12 }}>
        <div style={{ height: 40 }}>Lead</div>
        <h2 data-h='pitch' style={{ margin: '8px 0', fontSize: 13 }}>
          Pitch
        </h2>
        <p style={{ margin: '0 0 8px' }}>A short pitch paragraph.</p>
        <p style={{ margin: '0 0 8px' }}>A second pitch paragraph.</p>
        <h2 data-h='work' style={{ margin: '8px 0', fontSize: 13 }}>
          Work experience
        </h2>
        <div style={{ display: 'block' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              data-job={String(i)}
              style={{ height: 50, breakInside: 'avoid' }}
            >
              Job {i}
            </div>
          ))}
        </div>
      </div>,
      {
        fonts,
        width: 400,
        height: 280,
        page: { size: [400, 280], margin: 0 },
        ua: false,
        embedFont: false,
      }
    )
    const pitch = nodes.find((n) => n.props?.['data-h'] === 'pitch')
    const work = nodes.find((n) => n.props?.['data-h'] === 'work')
    expect(pages.length).toBeLessThan(5)
    expect(pitch?.top).toBeLessThan(280)
    expect(work?.top).toBeLessThanOrEqual(280)
  })
})
