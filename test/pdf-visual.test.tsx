import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pixelmatch from 'pixelmatch'
import Sharp from 'sharp'
import satori from '../src/experimental/index.js'
import {
  pdf,
  paginate,
  Document,
  Page,
  PageBreak,
  Keep,
  PageNumber,
  TotalPages,
} from '../src/pdf.js'
import { initFonts, toImage } from './utils.js'

async function rasterPdf(bytes: Uint8Array, pageNumber = 1) {
  const dir = mkdtempSync(join(tmpdir(), 'satori-pdf-'))
  try {
    const pdfPath = join(dir, 'in.pdf')
    writeFileSync(pdfPath, bytes)
    const prefix = join(dir, 'p')
    execFileSync('pdftoppm', ['-png', '-r', '96', pdfPath, prefix], {
      stdio: 'ignore',
    })
    const files = readdirSync(dir)
      .filter((f) => /^p-\d+\.png$/.test(f))
      .sort()
    const name =
      files.find((f) => Number(f.match(/\d+/)?.[0]) === pageNumber) ?? files[0]
    return {
      png: readFileSync(join(dir, name)),
      pageCount: files.length,
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function pngRgba(buf: Buffer) {
  const { data, info } = await Sharp(buf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

describe('pdf visual parity', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  const outDir = join(process.cwd(), 'test', 'pdf-visual-out')

  async function compare(
    name: string,
    tree: any,
    width: number,
    height: number,
    extra?: { graphemeImages?: Record<string, string> }
  ) {
    const svg = await satori(tree, {
      fonts,
      width,
      height,
      embedFont: true,
      ...extra,
    })
    const svgPng = Buffer.from(await toImage(svg, width))
    const bytes = await pdf(tree, {
      fonts,
      width,
      height,
      page: { size: [width, height], margin: 0 },
      ua: false,
      meta: { title: name, lang: 'en', creationDate: new Date('2026-01-01') },
      ...extra,
    })
    const raster = await rasterPdf(bytes)
    const pdfPng = Buffer.from(raster.png)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, `${name}.svg`), svg)
    await writeFile(join(outDir, `${name}.pdf`), bytes)
    await writeFile(join(outDir, `${name}-svg.png`), svgPng)
    await writeFile(join(outDir, `${name}-pdf.png`), pdfPng)
    const a = await pngRgba(svgPng)
    const b = await pngRgba(pdfPng)
    const w = Math.min(a.width, b.width)
    const h = Math.min(a.height, b.height)
    const left = await Sharp(svgPng)
      .extract({ left: 0, top: 0, width: w, height: h })
      .ensureAlpha()
      .raw()
      .toBuffer()
    const right = await Sharp(pdfPng)
      .extract({ left: 0, top: 0, width: w, height: h })
      .ensureAlpha()
      .raw()
      .toBuffer()
    const diff = Buffer.alloc(w * h * 4)
    const mismatch = pixelmatch(left, right, diff, w, h, {
      threshold: 0.1,
    })
    const diffPng = await Sharp(diff, {
      raw: { width: w, height: h, channels: 4 },
    })
      .png()
      .toBuffer()
    await writeFile(join(outDir, `${name}-diff.png`), diffPng)
    const mae = mismatch / (w * h)
    return { mae, mismatch, w, h, svgPng, pdfPng, pageCount: raster.pageCount }
  }

  it('matches a white page with black type and a triangle', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: 'white',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          fontSize: 32,
          color: '#171717',
        }}
      >
        <svg width='72' height='62' viewBox='0 0 75 65' fill='#171717'>
          <path d='M37.59.25l36.95 64H.64l36.95-64z' />
        </svg>
        <div style={{ marginTop: 16 }}>Agentic Infrastructure</div>
      </div>
    )
    const { mae } = await compare('triangle-type', tree, 400, 200)
    expect(mae).toBeLessThan(0.1)
  })

  it('css-break-3 overflow:visible paint matches SVG on page 1', async () => {
    const tree = (
      <div style={{ width: 80, overflow: 'visible', background: '#ffffff' }}>
        <div style={{ height: 40, background: '#ffffff' }}>
          <div style={{ height: 140, background: '#2563eb' }}>spill</div>
        </div>
      </div>
    )
    const { mae } = await compare('overflow-visible-paged', tree, 80, 80)
    expect(mae).toBeLessThan(0.15)
  })

  it('fits square emoji SVG in a tall glyph box', async () => {
    const mark =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">' +
      '<circle cx="18" cy="18" r="16" fill="#e11d48"/></svg>'
    const href =
      'data:image/svg+xml;base64,' + Buffer.from(mark).toString('base64')
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#fff',
          alignItems: 'center',
          fontSize: 48,
          color: '#111',
        }}
      >
        Hi👋there
      </div>
    )
    const { mae } = await compare('emoji-aspect', tree, 320, 120, {
      graphemeImages: { '👋': href },
    })
    expect(mae).toBeLessThan(0.08)
  })

  it('matches a rounded left border', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#fff',
          padding: 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            padding: 12,
            backgroundColor: '#fdf2f8',
            borderRadius: 8,
            borderLeft: '4px solid #E51B88',
            fontSize: 14,
            color: '#333',
          }}
        >
          Recommended
        </div>
      </div>
    )
    const { mae } = await compare('rounded-left-border', tree, 220, 80)
    expect(mae).toBeLessThan(0.12)
  })

  it('matches og-profile triangle in white on black', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '72px 80px',
          boxSizing: 'border-box',
          backgroundColor: '#0a0a0a',
          color: '#ededed',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 96,
              height: 96,
              borderRadius: 48,
              border: '1.5px solid #3d3d3d',
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: -1.5,
            }}
          >
            ER
          </div>
          <svg width='40' height='35' viewBox='0 0 75 65' fill='#ededed'>
            <path d='M37.59.25l36.95 64H.64l36.95-64z' />
          </svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              fontSize: 160,
              fontWeight: 700,
              lineHeight: 0.9,
              letterSpacing: '-0.06em',
            }}
          >
            Evil Rabbit
          </div>
        </div>
      </div>
    )
    const { mae, pdfPng } = await compare('og-profile', tree, 1200, 630)
    expect(mae).toBeLessThan(0.12)
    const pdfRgba = await pngRgba(pdfPng)
    const sample = (x: number, y: number) => {
      const i = (y * pdfRgba.width + x) * 4
      return [
        pdfRgba.data[i],
        pdfRgba.data[i + 1],
        pdfRgba.data[i + 2],
      ] as const
    }
    let light = 0
    for (let y = 70; y < 130; y++) {
      for (let x = 1040; x < 1140; x++) {
        const [r, g, b] = sample(x, y)
        if (r + g + b > 400) light++
      }
    }
    expect(light).toBeGreaterThan(80)
  }, 60000)

  it('matches colors example fills in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          fontSize: 24,
          fontWeight: 600,
          textAlign: 'left',
          padding: 70,
          boxSizing: 'border-box',
          color: 'red',
          backgroundImage: 'linear-gradient(to right, #334d50, #cbcaa5)',
          height: '100%',
          width: '100%',
          fontFamily: 'Roboto',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: '#fff',
            }}
          >
            #fff
            <div style={{ fontWeight: 100 }}>hexadecimal</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: '#ffffff70',
            }}
          >
            #ffffff70
            <div style={{ fontWeight: 100 }}>hexadecimal + transparency</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'rgb(45, 45, 45)',
            }}
          >
            rgb(45, 45, 45)
            <div style={{ fontWeight: 100 }}>rgb</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'rgb(45, 45, 45, 0.3)',
            }}
          >
            rgb(45, 45, 45, 0.3)
            <div style={{ fontWeight: 100 }}>rgba</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'hsl(186, 22%, 26%)',
            }}
          >
            hsl(186, 22%, 26%)
            <div style={{ fontWeight: 100 }}>hsl</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'hsla(186, 22%, 26%, 40%)',
            }}
          >
            hsla(186, 22%, 26%, 40%)
            <div style={{ fontWeight: 100 }}>hsla</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'white',
            }}
          >
            white
            <div style={{ fontWeight: 100 }}>predefined color names</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginBottom: '15px',
              color: 'currentcolor',
            }}
          >
            should be red
            <div style={{ fontWeight: 100 }}>currentcolor</div>
          </div>
        </div>
      </div>
    )
    const { mae } = await compare('colors', tree, 800, 400)
    expect(mae).toBeLessThan(0.05)
  }, 60000)

  it('matches icons example hairline borders in PDF', async () => {
    const rows = ['One', 'Two', 'Three']
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          backgroundColor: '#e9e7e2',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 560,
            padding: '8px 24px',
            borderRadius: 20,
            backgroundColor: 'white',
            boxShadow: '0 20px 40px rgba(0,0,0,0.08)',
          }}
        >
          {rows.map((title) => (
            <div
              key={title}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '11px 0',
                borderTop: '1px solid #f0efec',
                fontSize: 16,
                color: '#18181b',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>
    )
    const { mae, pdfPng } = await compare('icons-lines', tree, 800, 440)
    expect(mae).toBeLessThan(0.08)
    const pdfRgba = await pngRgba(pdfPng)
    let line = 0
    for (let y = 80; y < 360; y++) {
      let run = 0
      for (let x = 140; x < 660; x++) {
        const i = (y * pdfRgba.width + x) * 4
        const r = pdfRgba.data[i]
        const g = pdfRgba.data[i + 1]
        const b = pdfRgba.data[i + 2]
        if (r > 230 && g > 225 && b > 220 && r < 252) run++
        else run = 0
      }
      if (run > 200) line++
    }
    expect(line).toBeGreaterThan(0)
    const meanR = (y0: number, y1: number, x0: number, x1: number) => {
      let s = 0
      let n = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          s += pdfRgba.data[(y * pdfRgba.width + x) * 4]
          n++
        }
      }
      return s / n
    }
    expect(meanR(305, 335, 200, 600)).toBeLessThan(meanR(40, 80, 200, 600) - 3)
  })

  it('matches text-effects layered textShadow in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          backgroundColor: '#16161d',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1,
            color: '#fde68a',
            textShadow: '3px 3px 0 #f97316, 6px 6px 0 #be123c',
          }}
        >
          Retro
        </div>
      </div>
    )
    const { mae, pdfPng } = await compare('text-effects', tree, 800, 440)
    expect(mae).toBeLessThan(0.08)
    const pdfRgba = await pngRgba(pdfPng)
    let yellow = 0
    let orange = 0
    let crimson = 0
    for (let i = 0; i < pdfRgba.data.length; i += 4) {
      const r = pdfRgba.data[i]
      const g = pdfRgba.data[i + 1]
      const b = pdfRgba.data[i + 2]
      if (r > 200 && g > 180 && b < 160) yellow++
      if (r > 180 && g > 70 && g < 160 && b < 80) orange++
      if (r > 140 && g < 80 && b < 90) crimson++
    }
    expect(yellow).toBeGreaterThan(200)
    expect(orange).toBeGreaterThan(80)
    expect(crimson).toBeGreaterThan(80)
  })

  it('keeps hairlines and a white background', async () => {
    const line = '#e5e5e5'
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: 'white',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 40,
            height: 1,
            backgroundColor: line,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 40,
            width: 1,
            backgroundColor: line,
          }}
        />
      </div>
    )
    const { mae } = await compare('hairlines', tree, 200, 120)
    expect(mae).toBeLessThan(0.03)
  })

  it('matches a linear-gradient fill in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          background: 'linear-gradient(#fecaca, #fef3c7)',
        }}
      />
    )
    const { mae } = await compare('linear-gradient', tree, 200, 200)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches overlapping circular gradient avatars in PDF', async () => {
    const people = [
      ['ML', '#f472b6', '#c026d3'],
      ['JR', '#38bdf8', '#2563eb'],
      ['AK', '#fbbf24', '#ea580c'],
      ['TS', '#4ade80', '#0d9488'],
    ]
    const Avatar = ({
      initials,
      from,
      to,
      size,
      style,
    }: {
      initials: string
      from: string
      to: string
      size: number
      style?: Record<string, unknown>
    }) => (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          borderRadius: size,
          backgroundImage: 'linear-gradient(135deg, ' + from + ', ' + to + ')',
          fontSize: size * 0.36,
          fontWeight: 700,
          color: 'white',
          ...style,
        }}
      >
        {initials}
      </div>
    )
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          backgroundColor: '#09090b',
          color: '#fafafa',
        }}
      >
        {people.map(([initials, from, to], i) => (
          <Avatar
            key={initials}
            initials={initials}
            from={from}
            to={to}
            size={48}
            style={{
              position: 'relative',
              zIndex: 10 - i,
              marginLeft: i ? -14 : 0,
              border: '3px solid #09090b',
            }}
          />
        ))}
      </div>
    )
    const { mae } = await compare('avatars-overlap', tree, 240, 80)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches a 135deg circular linear-gradient in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#09090b',
        }}
      >
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: 120,
            border: '6px solid #09090b',
            backgroundImage: 'linear-gradient(135deg, #f472b6, #c026d3)',
          }}
        />
      </div>
    )
    const { mae } = await compare('avatar-135', tree, 160, 160)
    expect(mae).toBeLessThan(0.06)
  })

  it('matches math-functions bars and track in PDF', async () => {
    const rows = [
      ['calc(100% - 60px)', '240px'],
      ['min(50%, 120px)', '120px'],
      ['max(20%, 180px)', '180px'],
      ['clamp(80px, 90%, 260px)', '260px'],
      ['round(55%, 40px)', '160px'],
    ]
    const tree = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          width: '100%',
          height: '100%',
          padding: '0 32px',
          boxSizing: 'border-box',
          backgroundColor: '#fff',
          fontFamily: 'Roboto',
          fontSize: 13,
          color: '#666',
        }}
      >
        {rows.map((row) => (
          <div
            key={row[0]}
            style={{ display: 'flex', alignItems: 'center', gap: 16 }}
          >
            <div style={{ width: 200, color: '#171717' }}>{row[0]}</div>
            <div
              style={{
                display: 'flex',
                width: 300,
                height: 28,
                backgroundImage:
                  'linear-gradient(to right, #ebebeb 1px, transparent 1px)',
                backgroundSize: '40px 100%',
                borderRight: '1px solid #ebebeb',
              }}
            >
              <div
                style={{
                  width: row[0],
                  backgroundColor: '#171717',
                  borderRadius: 4,
                }}
              />
            </div>
            <div>{row[1]}</div>
          </div>
        ))}
      </div>
    )
    const { mae } = await compare('math-functions', tree, 640, 320)
    expect(mae).toBeLessThan(0.06)
  })

  it('matches long-shadow type and sunburst in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          backgroundColor: '#f9c74f',
          backgroundImage:
            'repeating-conic-gradient(from 0deg at 50% 115%, #f9c74f 0 5deg, #fbd877 5deg 10deg)',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: '#1b2a4a',
            marginBottom: 6,
          }}
        >
          Route 9, exit 14
        </div>
        <div
          style={
            {
              fontSize: 140,
              fontWeight: 700,
              letterSpacing: -6,
              lineHeight: 1,
              color: '#fffaf0',
              '--satori-long-shadow': '6px 45deg #1b2a4a, 64px 45deg #d1495b',
            } as any
          }
        >
          Open late
        </div>
        <div
          style={
            {
              display: 'flex',
              marginTop: 46,
              padding: '12px 28px',
              borderRadius: 999,
              backgroundColor: '#1b2a4a',
              '--satori-long-shadow': '10px 45deg #d1495b',
            } as any
          }
        >
          <div
            style={
              {
                fontSize: 22,
                fontWeight: 700,
                color: '#fffaf0',
                '--satori-long-shadow': 'none',
              } as any
            }
          >
            Burgers · Shakes · Pie until 3 am
          </div>
        </div>
      </div>
    )
    const { mae } = await compare('long-shadow', tree, 800, 400)
    expect(mae).toBeLessThan(0.06)
  })

  it('matches clip-path shapes and fills in PDF', async () => {
    const shape = (
      left: number,
      top: number,
      size: number,
      clipPath: string,
      background: string
    ) => ({
      position: 'absolute' as const,
      left,
      top,
      width: size,
      height: size,
      clipPath,
      backgroundImage: background,
    })
    const label = (left: number, top: number) => ({
      position: 'absolute' as const,
      left,
      top,
      fontSize: 12,
      color: '#6b5e4e',
    })
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#f3ebdd',
          color: '#1d1a16',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={shape(
            300,
            40,
            150,
            'polygon(50% 0, 100% 100%, 0 100%)',
            'linear-gradient(#e63946, #b5179e)'
          )}
        />
        <div style={label(338, 200)}>polygon()</div>
        <div
          style={shape(
            470,
            40,
            150,
            'circle(50%)',
            'radial-gradient(circle at 30% 30%, #ffd166, #f77f00)'
          )}
        />
        <div style={label(512, 200)}>circle()</div>
        <div
          style={shape(
            640,
            40,
            130,
            'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0 50%)',
            'linear-gradient(135deg, #06d6a0, #118ab2)'
          )}
        />
        <div style={label(670, 200)}>hexagon</div>
        <div
          style={shape(
            300,
            214,
            150,
            'ellipse(50% 32%)',
            'linear-gradient(90deg, #118ab2, #073b4c)'
          )}
        />
        <div style={label(340, 362)}>ellipse()</div>
        <div
          style={shape(
            470,
            214,
            150,
            'inset(26px 0 round 32px 0)',
            'repeating-linear-gradient(45deg, #1d1a16 0 6px, #f3ebdd 6px 12px)'
          )}
        />
        <div style={label(522, 362)}>inset()</div>
        <div
          style={shape(
            640,
            222,
            130,
            "path('M65 120 C10 85 0 50 18 28 C36 6 60 14 65 34 C70 14 94 6 112 28 C130 50 120 85 65 120 Z')",
            'linear-gradient(#ff6b9a, #e63946)'
          )}
        />
        <div style={label(686, 362)}>path()</div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'absolute',
            left: 44,
            top: 44,
            bottom: 44,
            width: 220,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#e63946' }}>
              Workshop 04
            </div>
            <div
              style={{
                fontSize: 50,
                fontWeight: 700,
                letterSpacing: -2,
                lineHeight: 1,
                marginTop: 14,
              }}
            >
              Cut it out.
            </div>
            <div
              style={{
                fontSize: 17,
                lineHeight: 1.45,
                color: '#4a4238',
                marginTop: 16,
              }}
            >
              Six shapes, one property. Every gradient stays inside its line.
            </div>
          </div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>
            Thursdays · Hall B
          </div>
        </div>
      </div>
    )
    const { mae } = await compare('clip-path', tree, 800, 400)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches transform tickets and 3D pass in PDF', async () => {
    const ticket = (
      color: string,
      transform: string,
      x: number,
      y: number,
      extra?: Record<string, unknown>
    ) => ({
      display: 'flex' as const,
      flexDirection: 'column' as const,
      justifyContent: 'space-between' as const,
      position: 'absolute' as const,
      left: x,
      top: y,
      width: 170,
      height: 230,
      padding: 18,
      boxSizing: 'border-box' as const,
      borderRadius: 14,
      backgroundColor: color,
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
      transform,
      ...extra,
    })
    const seat = {
      fontSize: 32,
      fontWeight: 700,
      letterSpacing: -1,
      lineHeight: 1,
    }
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#101418',
          color: '#fff',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            position: 'relative',
            width: 400,
            height: '100%',
          }}
        >
          <div style={ticket('#f4a259', 'rotate(-16deg) skewY(-6deg)', 50, 95)}>
            <div style={seat}>11</div>
          </div>
          <div style={ticket('#5b8e7d', 'rotate(10deg) skewY(6deg)', 180, 85)}>
            <div style={{ ...seat, alignSelf: 'flex-end' }}>13</div>
          </div>
          <div
            style={ticket('#f2f0e6', 'rotate(-3deg) scale(1.08)', 115, 70, {
              color: '#101418',
            })}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#bc4b51' }}>
              Row F, seat 12
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>
                Night Ferry
              </div>
              <div style={{ fontSize: 14, marginTop: 8, color: '#555' }}>
                Sat 21:00 · Pier 3
              </div>
            </div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flex: 1,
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
              boxSizing: 'border-box',
              borderRadius: 18,
              backgroundImage:
                'linear-gradient(135deg, #3a7bd5, #6f42c1 60%, #c2185b)',
              boxShadow: '0 30px 60px rgba(0, 0, 0, 0.5)',
              transform: 'rotateY(-28deg) rotateX(14deg) rotateZ(-4deg)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 15,
              }}
            >
              <div style={{ fontWeight: 700 }}>Harbour Line</div>
              <div style={{ opacity: 0.8 }}>Zones 1–3</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                  letterSpacing: -1,
                  lineHeight: 1,
                }}
              >
                Monthly pass
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 14,
                  marginTop: 12,
                  opacity: 0.8,
                }}
              >
                <div>Mira Okafor</div>
                <div>Until 30 September</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
    const { mae } = await compare('transforms', tree, 800, 400)
    expect(mae).toBeLessThan(0.45)
  }, 60000)

  it('matches transform-origin rotate boxes in PDF', async () => {
    const origins = [
      { value: 'center', x: 50, y: 50 },
      { value: 'top left', x: 0, y: 0 },
      { value: 'bottom right', x: 100, y: 100 },
    ]
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          width: '100%',
          height: '100%',
          backgroundColor: '#fff',
          fontFamily: 'Roboto',
        }}
      >
        {origins.map((origin) => (
          <div
            key={origin.value}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                display: 'flex',
                position: 'relative',
                width: 100,
                height: 100,
                margin: 30,
                border: '1px dashed #a3a3a3',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: -1,
                  backgroundColor: 'rgba(23, 23, 23, 0.9)',
                  transform: 'rotate(25deg)',
                  transformOrigin: origin.value,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: origin.x - 6,
                  top: origin.y - 6,
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: '#0070f3',
                  border: '2px solid #fff',
                }}
              />
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: '#666' }}>
              {origin.value}
            </div>
          </div>
        ))}
      </div>
    )
    const { mae } = await compare('transform-origin', tree, 640, 320)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches mask-fade overflow list in PDF', async () => {
    const commits = [
      ['a452447', 'Satori CSS extensions'],
      ['24b6e98', 'Delete pnpm-store'],
      ['6c2b468', 'Use wuff for WOFF2'],
      ['e5952e1', 'Use harfrust for shaping'],
      ['4405da9', 'Use wasm-bindgen'],
      ['a5383db', 'Use Rust edition 2024'],
      ['672a828', 'Build layout.wasm in CI'],
    ]
    const list = (mask: string) => (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 270,
            height: 220,
            overflow: 'hidden',
            borderTop: '1px solid #ebebeb',
            maskImage: mask,
          }}
        >
          {commits.map((commit) => (
            <div
              key={commit[0]}
              style={{
                display: 'flex',
                gap: 12,
                padding: '10px 0',
                borderBottom: '1px solid #ebebeb',
                fontSize: 15,
                color: '#171717',
                whiteSpace: 'nowrap',
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  color: '#666',
                  paddingTop: 2,
                }}
              >
                {commit[0]}
              </div>
              {commit[1]}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 18, fontSize: 12, color: '#666' }}>{mask}</div>
      </div>
    )
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          width: '100%',
          height: '100%',
          backgroundColor: '#fff',
          fontFamily: 'Roboto',
        }}
      >
        {list('none')}
        {list('linear-gradient(black 40%, transparent)')}
      </div>
    )
    const { mae, pdfPng } = await compare('mask-fade', tree, 640, 320)
    expect(mae).toBeLessThan(0.08)
    const pdfRgba = await pngRgba(pdfPng)
    const ink = (y0: number, y1: number) => {
      let min = 765
      for (let y = y0; y < y1; y++) {
        for (let x = 360; x < 600; x++) {
          const i = (y * pdfRgba.width + x) * 4
          min = Math.min(
            min,
            pdfRgba.data[i] + pdfRgba.data[i + 1] + pdfRgba.data[i + 2]
          )
        }
      }
      return min
    }
    // Right list: last rows are faded toward white (SVG mask).
    expect(ink(200, 250)).toBeGreaterThan(ink(40, 90))
  })

  it('matches background-clip boxes in PDF', async () => {
    const box = {
      display: 'flex' as const,
      width: 136,
      height: 136,
      padding: 16,
      border: '8px dashed #171717',
      borderRadius: 16,
      boxSizing: 'border-box' as const,
    }
    const content = {
      display: 'flex' as const,
      flex: 1,
      border: '1px dashed rgba(255, 255, 255, 0.6)',
    }
    const clips = ['border-box', 'padding-box', 'content-box'] as const
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          width: '100%',
          height: '100%',
          padding: '0 36px',
          boxSizing: 'border-box',
          backgroundColor: '#fff',
          fontFamily: 'Roboto',
        }}
      >
        {clips.map((clip) => (
          <div
            key={clip}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                ...box,
                backgroundColor: '#0070f3',
                backgroundClip: clip,
              }}
            >
              <div style={content} />
            </div>
            <div style={{ marginTop: 18, fontSize: 13, color: '#666' }}>
              {clip}
            </div>
          </div>
        ))}
      </div>
    )
    const { mae } = await compare('background-clip', tree, 640, 320)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches aspect-ratio object-fit frames in PDF', async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">' +
      '<rect width="400" height="200" fill="#dbeafe"/>' +
      '<circle cx="70" cy="64" r="32" fill="#f59e0b"/>' +
      '<path d="M180 200 L290 56 L400 200 Z" fill="#171717"/>' +
      '<rect y="168" width="400" height="32" fill="#65a30d"/>' +
      '</svg>'
    const src = 'data:image/svg+xml,' + encodeURIComponent(svg)
    const frames = [
      { fit: 'fill', position: 'center', label: 'fill' },
      { fit: 'contain', position: 'center', label: 'contain' },
      { fit: 'cover', position: 'left', label: 'cover, left' },
      { fit: 'cover', position: 'right', label: 'cover, right' },
    ]
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '0 40px',
          boxSizing: 'border-box',
          backgroundColor: '#fff',
          fontFamily: 'Roboto',
        }}
      >
        {frames.map((frame) => (
          <div
            key={frame.label}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                display: 'flex',
                width: 120,
                aspectRatio: '1',
                border: '1px solid #ebebeb',
                borderRadius: 12,
                overflow: 'hidden',
                backgroundColor: '#fafafa',
              }}
            >
              <img
                src={src}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: frame.fit,
                  objectPosition: frame.position,
                }}
              />
            </div>
            <div style={{ marginTop: 18, fontSize: 13, color: '#666' }}>
              {frame.label}
            </div>
          </div>
        ))}
      </div>
    )
    const { mae } = await compare('aspect-ratio-object-fit', tree, 640, 320)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches perspective-card rotateY in PDF', async () => {
    const card = (transform: string) => (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 200,
          height: 130,
          padding: 20,
          borderRadius: 14,
          border: '1px solid #ebebeb',
          backgroundColor: '#fff',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
          transform,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 14,
            color: '#666',
          }}
        >
          <div>Library card</div>
          <div>0427</div>
        </div>
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: '#171717',
            letterSpacing: -0.5,
          }}
        >
          Ada Lovelace
        </div>
      </div>
    )
    const caption = {
      marginTop: 30,
      fontSize: 13,
      color: '#666',
    }
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          width: '100%',
          height: '100%',
          backgroundColor: '#fafafa',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          {card('none')}
          <div style={caption}>transform: none</div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            perspective: 500,
          }}
        >
          {card('rotateY(-40deg)')}
          <div style={caption}>perspective: 500px; rotateY(-40deg)</div>
        </div>
      </div>
    )
    const { mae } = await compare('perspective-card', tree, 640, 320)
    expect(mae).toBeLessThan(0.1)
  }, 60000)

  it('matches text-counter-styles markers in PDF', async () => {
    const lists: [string, number, string[]][] = [
      ['lower-roman', 8, ['Appendix', 'Glossary', 'Index']],
      ['lower-greek', 1, ['Alpha release', 'Beta release', 'Stable']],
      ['armenian', 1, ['Draft', 'Review', 'Publish']],
      ['cjk-decimal', 1, ['草稿', '审阅', '发布']],
      ['hiragana', 1, ['下書き', 'レビュー', '公開']],
      ['arabic-indic', 1, ['Draft', 'Review', 'Publish']],
    ]
    const tree = (
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'center',
          rowGap: 28,
          width: '100%',
          height: '100%',
          padding: '0 40px',
          boxSizing: 'border-box',
          backgroundColor: 'white',
          color: '#171717',
          fontFamily: 'Roboto',
        }}
      >
        {lists.map(([type, start, items]) => (
          <div
            key={type}
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: '33.33%',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12, color: '#8f8f8f' }}>{type}</div>
            <ol
              start={start}
              style={{
                display: 'block',
                margin: 0,
                paddingLeft: 36,
                listStyleType: type,
                fontSize: 17,
                lineHeight: 1.55,
              }}
            >
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    )
    const { mae } = await compare('text-counter-styles', tree, 640, 320)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches data-progress ring stroke in PDF', async () => {
    const goal = 240000
    const parts: [string, number, string][] = [
      ['New business', 112300, '#e4572e'],
      ['Expansion', 51800, '#f29e4c'],
      ['Renewals', 22300, '#2e8b8b'],
    ]
    const closed = parts.reduce((sum, p) => sum + p[1], 0)
    const share = closed / goal
    const daysLeft = 23
    const r = 96
    const circumference = 2 * Math.PI * r
    const money = (n: number) => '$' + n.toLocaleString('en-US')
    const tree = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 48,
          width: '100%',
          height: '100%',
          padding: '0 56px',
          boxSizing: 'border-box',
          backgroundColor: '#fbf4e8',
          color: '#2b1d14',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            position: 'relative',
            alignItems: 'center',
            justifyContent: 'center',
            width: 240,
            height: 240,
            flexShrink: 0,
          }}
        >
          <svg
            width='240'
            height='240'
            viewBox='0 0 240 240'
            style={{ position: 'absolute', top: 0, left: 0 }}
          >
            <circle
              cx='120'
              cy='120'
              r={r}
              fill='none'
              stroke='#efdcc2'
              strokeWidth='22'
            />
            <circle
              cx='120'
              cy='120'
              r={r}
              fill='none'
              stroke='#e4572e'
              strokeWidth='22'
              strokeLinecap='round'
              strokeDasharray={circumference * share + ' ' + circumference}
              transform='rotate(-90 120 120)'
            />
          </svg>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: -2 }}>
              {Math.round(share * 100)}%
            </div>
            <div style={{ fontSize: 15, color: '#8a6f5c' }}>of Q4 quota</div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#e4572e' }}>
              West region sales
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
              {money(closed)}
            </div>
            <div style={{ fontSize: 16, color: '#8a6f5c' }}>
              closed of {money(goal)} goal
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              height: 10,
              borderRadius: 5,
              overflow: 'hidden',
              backgroundColor: '#efdcc2',
            }}
          >
            {parts.map(([name, value, color]) => (
              <div
                key={name}
                style={{
                  width: (value / goal) * 100 + '%',
                  backgroundColor: color,
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {parts.map(([name, value, color]) => (
              <div
                key={name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 16,
                }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    backgroundColor: color,
                  }}
                />
                <span style={{ flex: 1 }}>{name}</span>
                <span style={{ fontWeight: 700 }}>{money(value)}</span>
              </div>
            ))}
          </div>
          <div
            style={{
              fontSize: 15,
              color: '#8a6f5c',
              paddingTop: 12,
              borderTop: '1px solid #ead6ba',
            }}
          >
            {daysLeft} days left:{' '}
            {money(Math.round((goal - closed) / daysLeft / 10) * 10)} a day to
            close the gap
          </div>
        </div>
      </div>
    )
    const { mae, pdfPng } = await compare('data-progress', tree, 800, 400)
    expect(mae).toBeLessThan(0.05)
    const pdfRgba = await pngRgba(pdfPng)
    const at = (x: number, y: number) => {
      const i = (y * pdfRgba.width + x) * 4
      return [
        pdfRgba.data[i],
        pdfRgba.data[i + 1],
        pdfRgba.data[i + 2],
      ] as const
    }
    // Ring starts at 12 o'clock (rotate -90). Gap is ~10–12 o'clock (track).
    const twelve = at(176, 104)
    const gap = at(128, 118)
    expect(twelve[0]).toBeGreaterThan(twelve[1] + 40)
    expect(gap[1]).toBeGreaterThan(gap[0] - 30)
  })

  it('matches data-line-chart area fill and grid in PDF', async () => {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]
    const users = [
      12.1, 13.4, 13.0, 15.2, 16.8, 16.1, 18.9, 21.4, 22.0, 24.7, 27.3, 29.8,
    ]
    const W = 660
    const H = 220
    const top = 30
    const x = (i: number) => (i / (users.length - 1)) * W
    const y = (v: number) => H - (v / top) * H
    const line = users
      .map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1))
      .join(' ')
    const area = line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z'
    const last = users[users.length - 1]
    const growth = Math.round((last / users[0] - 1) * 100)
    const tree = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          padding: '28px 56px 0 36px',
          boxSizing: 'border-box',
          backgroundColor: '#0b0f14',
          color: '#e6edf3',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 15, color: '#8b98a5' }}>
              Monthly active users, 2026
            </div>
            <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1.5 }}>
              {last}k
            </div>
          </div>
          <div
            style={{
              padding: '4px 10px',
              borderRadius: 6,
              backgroundColor: 'rgba(52,211,153,0.14)',
              color: '#34d399',
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            +{growth}% since January
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            position: 'relative',
            marginTop: 32,
            marginLeft: 48,
            width: W,
            height: H,
          }}
        >
          {[0, 10, 20, 30].map((v) => (
            <div
              key={v}
              style={{
                position: 'absolute',
                left: -48,
                top: y(v) - 9,
                width: 36,
                textAlign: 'right',
                fontSize: 13,
                color: '#6b7785',
              }}
            >
              {v ? v + 'k' : '0'}
            </div>
          ))}
          {months.map((m, i) => (
            <div
              key={m}
              style={{
                position: 'absolute',
                left: x(i) - 20,
                top: H + 10,
                width: 40,
                textAlign: 'center',
                fontSize: 13,
                color: '#6b7785',
              }}
            >
              {m}
            </div>
          ))}
          <svg
            width={W + 24}
            height={H + 24}
            viewBox={[-12, -12, W + 24, H + 24].join(' ')}
            style={{ position: 'absolute', left: -12, top: -12 }}
          >
            <defs>
              <linearGradient id='fill' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#34d399' stopOpacity='0.35' />
                <stop offset='1' stopColor='#34d399' stopOpacity='0' />
              </linearGradient>
            </defs>
            {[10, 20, 30].map((v) => (
              <line
                key={v}
                x1='0'
                x2={W}
                y1={y(v)}
                y2={y(v)}
                stroke='#1f2a35'
                strokeDasharray='4 6'
              />
            ))}
            <line x1='0' x2={W} y1={H} y2={H} stroke='#2d3a47' />
            <path d={area} fill='url(#fill)' />
            <path
              d={line}
              fill='none'
              stroke='#34d399'
              strokeWidth='3'
              strokeLinejoin='round'
              strokeLinecap='round'
            />
            <circle
              cx={x(11)}
              cy={y(last)}
              r='7'
              fill='#0b0f14'
              stroke='#34d399'
              strokeWidth='3'
            />
          </svg>
        </div>
      </div>
    )
    const { mae } = await compare('data-line-chart', tree, 800, 400)
    expect(mae).toBeLessThan(0.08)
  })

  it('matches blend-modes duotone and overprint in PDF', async () => {
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#f4efe6',
          fontFamily: 'Roboto',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 360,
            height: '100%',
            backgroundImage: [
              'linear-gradient(#1f2a6b, #1f2a6b)',
              'linear-gradient(#ff8a5b, #ff8a5b)',
              'radial-gradient(circle at 68% 30%, #fff 0 13%, rgba(255, 255, 255, 0) 13.5%)',
              'linear-gradient(200deg, transparent 58%, #6b6b6b 58%)',
              'linear-gradient(150deg, transparent 66%, #2a2a2a 66%)',
              'linear-gradient(#9a9a9a, #f2f2f2 70%)',
            ].join(', '),
            backgroundBlendMode:
              'screen, multiply, normal, normal, normal, normal',
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            padding: '40px 44px',
            color: '#1f2a6b',
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 700 }}>Studio open house</div>
          <div
            style={{
              display: 'flex',
              position: 'relative',
              height: 200,
              marginTop: 16,
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                fontSize: 120,
                fontWeight: 700,
                letterSpacing: -6,
                lineHeight: 1,
                color: '#ff48b0',
                mixBlendMode: 'multiply',
              }}
            >
              Riso
            </div>
            <div
              style={{
                position: 'absolute',
                top: 60,
                left: 26,
                fontSize: 120,
                fontWeight: 700,
                letterSpacing: -6,
                lineHeight: 1,
                color: '#00a0c6',
                mixBlendMode: 'multiply',
              }}
            >
              night
            </div>
            <div
              style={{
                position: 'absolute',
                top: 22,
                left: 236,
                width: 116,
                height: 116,
                borderRadius: 58,
                backgroundColor: '#ffe800',
                mixBlendMode: 'multiply',
              }}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 'auto',
              fontSize: 17,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontWeight: 700 }}>Fri 14 March, 7 pm</div>
              <div>Print your own poster in three inks</div>
            </div>
            <div style={{ fontWeight: 700 }}>Free</div>
          </div>
        </div>
      </div>
    )
    const { mae } = await compare('blend-modes', tree, 800, 400)
    expect(mae).toBeLessThan(0.1)
  })

  it('matches masks word cutout and reflection in PDF', async () => {
    const Scene = () => (
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          inset: 0,
          backgroundImage: 'linear-gradient(#ff7e5f, #feb47b 45%, #ffe29f 62%)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 470,
            top: 40,
            width: 120,
            height: 120,
            borderRadius: 60,
            backgroundColor: '#fff6d5',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#7b3f61',
            clipPath:
              'polygon(0 100%, 0 62%, 18% 38%, 30% 52%, 46% 22%, 62% 50%, 74% 36%, 100% 64%, 100% 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#2d1b3d',
            clipPath:
              'polygon(0 100%, 0 78%, 22% 60%, 38% 74%, 56% 52%, 80% 76%, 100% 66%, 100% 100%)',
          }}
        />
      </div>
    )
    const word = {
      display: 'flex' as const,
      position: 'absolute' as const,
      left: 0,
      width: 800,
      height: 170,
      maskImage: 'element(#word)',
      maskSize: '800px 170px',
      maskRepeat: 'no-repeat',
    }
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#120c1c',
          color: '#f5e9dc',
          fontFamily: 'Roboto',
        }}
      >
        <div
          id='word'
          style={{
            position: 'absolute',
            top: 400,
            left: 0,
            width: 800,
            height: 170,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 200,
            fontWeight: 700,
            letterSpacing: -10,
            color: 'black',
          }}
        >
          Summit
        </div>
        <div
          style={{
            position: 'absolute',
            top: 34,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          The high route
        </div>
        <div style={{ ...word, top: 66 }}>
          <Scene />
        </div>
        <div
          style={{
            ...word,
            top: 202,
            transform: 'scaleY(-1)',
            maskImage:
              'element(#word), linear-gradient(to bottom, rgba(0, 0, 0, 0.55), transparent 55%)',
            maskSize: '800px 170px, 100% 100%',
            maskComposite: 'intersect',
          }}
        >
          <Scene />
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: 30,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            fontSize: 16,
            color: '#b9a7b8',
          }}
        >
          Twelve passes above 3,000 m · Autumn 2026
        </div>
      </div>
    )
    const { mae, pageCount } = await compare('masks', tree, 800, 400)
    expect(pageCount).toBe(1)
    expect(mae).toBeLessThan(0.7)
  })

  it('matches luminance url() SVG mask-image (QR holes) in PDF', async () => {
    const qr =
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><rect width="8" height="8" fill="#fff"/><rect x="1" y="1" width="2" height="2" fill="#000"/><rect x="5" y="1" width="2" height="2" fill="#000"/><rect x="1" y="5" width="2" height="2" fill="#000"/><rect x="3" y="3" width="2" height="2" fill="#000"/></svg>'
      )
    const tree = (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor: '#9d174d',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            backgroundColor: '#fff',
            borderRadius: 8,
            overflow: 'hidden',
            maskImage: `url("${qr}")`,
            maskSize: '100% 100%',
            maskRepeat: 'no-repeat',
            maskMode: 'luminance',
          }}
        />
      </div>
    )
    const { mae } = await compare('mask-qr-luminance', tree, 160, 160)
    expect(mae).toBeLessThan(0.08)
  })

  it('keeps pdf-page page 1 filled (not blank) with @page margin', async () => {
    const tree = (
      <div
        style={{
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <style>{`
          @page { size: A5; margin: 16px; }
          @page :first { margin: 32px; }
        `}</style>
        <h1 style={{ margin: '0 0 12px', fontSize: 24 }}>First page</h1>
        <p style={{ margin: '0 0 12px', fontSize: 14 }}>
          The first page has a larger margin from @page :first.
        </p>
        <div
          style={{
            height: 640,
            background: '#e2e8f0',
            borderRadius: 8,
          }}
        />
        <h2
          style={{
            margin: '16px 0 8px',
            fontSize: 20,
            breakBefore: 'page',
          }}
        >
          Later page
        </h2>
        <p style={{ fontSize: 14 }}>Later pages use the 16px margin.</p>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const { png, pageCount } = await rasterPdf(bytes, 1)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-page-satori-p1.png'), png)
    expect(pageCount).toBeGreaterThanOrEqual(2)
    const { data, info } = await Sharp(png).ensureAlpha().raw().toBuffer({
      resolveWithObject: true,
    })
    let dark = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) dark++
    }
    expect(dark / (info.width * info.height)).toBeGreaterThan(0.2)
    let minX = info.width
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 4
        if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) {
          minX = Math.min(minX, x)
          maxX = Math.max(maxX, x)
          maxY = Math.max(maxY, y)
        }
      }
    }
    const corner = (maxY * info.width + minX) * 4
    expect(data[corner]).toBeGreaterThan(240)
  })

  it('matches Chrome print of pdf-page on page 1', async () => {
    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 16px; }
        @page :first { margin: 32px; }
        html,body { margin:0; background:#fff; color:#0f172a; font-family:sans-serif; }
        h1 { margin:0 0 12px; font-size:24px; }
        p { margin:0 0 12px; font-size:14px; }
        h2 { margin:16px 0 8px; font-size:20px; break-before:page; }
        .box { height:640px; background:#e2e8f0; border-radius:8px; }
      </style></head><body>
        <h1>First page</h1>
        <p>The first page has a larger margin from @page :first.</p>
        <div class="box"></div>
        <h2>Later page</h2>
        <p>Later pages use the 16px margin.</p>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 1)
      const tree = (
        <div
          style={{
            fontFamily: 'Roboto',
            color: '#0f172a',
            backgroundColor: '#fff',
          }}
        >
          <style>{`
            @page { size: A5; margin: 16px; }
            @page :first { margin: 32px; }
          `}</style>
          <h1 style={{ margin: '0 0 12px', fontSize: 24 }}>First page</h1>
          <p style={{ margin: '0 0 12px', fontSize: 14 }}>
            The first page has a larger margin from @page :first.
          </p>
          <div
            style={{ height: 640, background: '#e2e8f0', borderRadius: 8 }}
          />
          <h2
            style={{
              margin: '16px 0 8px',
              fontSize: 20,
              breakBefore: 'page',
            }}
          >
            Later page
          </h2>
          <p style={{ fontSize: 14 }}>Later pages use the 16px margin.</p>
        </div>
      )
      const bytes = await pdf(tree, {
        fonts,
        width: 559,
        height: 794,
        page: { size: [559, 794], margin: 0 },
        ua: false,
      })
      const satoriPage = await rasterPdf(bytes, 1)
      await mkdir(outDir, { recursive: true })
      await writeFile(join(outDir, 'pdf-page-chrome-p1.png'), chrome.png)
      await writeFile(join(outDir, 'pdf-page-satori-p1.png'), satoriPage.png)
      const a = await pngRgba(chrome.png)
      const b = await pngRgba(satoriPage.png)
      const w = Math.min(a.width, b.width)
      const h = Math.min(a.height, b.height)
      const left = await Sharp(chrome.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satoriPage.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-page-chrome-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  })

  it('matches Chrome print of pdf-page paper and @page margin', async () => {
    const tree = (
      <div
        style={{
          fontFamily: 'Roboto',
          color: '#1c1917',
          backgroundColor: '#f6f3ec',
        }}
      >
        <style>{`
          @page { size: A5; margin: 16px; }
          @page :first { margin: 32px; }
        `}</style>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 1.6,
            textTransform: 'uppercase',
          }}
        >
          Print spec
        </div>
        <h1 style={{ margin: '6px 0 10px', fontSize: 28 }}>First page</h1>
        <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5 }}>
          The first page has a larger margin from @page :first. Later pages use
          16px.
        </p>
        <div
          style={{
            height: 640,
            borderRadius: 12,
            padding: 24,
            backgroundColor: '#1c1917',
            color: '#f6f3ec',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontSize: 12 }}>@page :first · margin 32px</div>
            <div style={{ fontSize: 32, fontWeight: 700, marginTop: 8 }}>
              A5 sheet
            </div>
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, minHeight: 36 }}>
            This block is 640px tall so the next heading cannot sit on page 1.
          </div>
        </div>
        <h2
          style={{
            margin: '16px 0 8px',
            fontSize: 22,
            breakBefore: 'page',
          }}
        >
          Later page
        </h2>
        <p style={{ fontSize: 14 }}>Later pages use the 16px margin.</p>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const p1 = await rasterPdf(bytes, 1)
    const p2 = await rasterPdf(bytes, 2)
    const p3 = await rasterPdf(bytes, 3)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-page-satori-p1.png'), p1.png)
    await writeFile(join(outDir, 'pdf-page-satori-p2.png'), p2.png)
    await writeFile(join(outDir, 'pdf-page-satori-p3.png'), p3.png)
    expect(p1.pageCount).toBeGreaterThanOrEqual(2)
    const a = await pngRgba(Buffer.from(p1.png))
    const at = (img: { data: Buffer; width: number }, x: number, y: number) => {
      const i = (y * img.width + x) * 4
      return [img.data[i], img.data[i + 1], img.data[i + 2]]
    }
    const [mr, mg, mb] = at(a, 8, 8)
    expect(mr).toBeGreaterThan(250)
    expect(mg).toBeGreaterThan(250)
    expect(mb).toBeGreaterThan(250)
    const [pr] = at(a, 48, 48)
    expect(pr).toBeGreaterThan(230)
    expect(pr).toBeLessThan(252)

    let browser
    try {
      const { Browser } = await import('./fidelity/chrome.js')
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 16px; }
        @page :first { margin: 32px; }
        html,body { margin:0; background:#fff; color:#1c1917; font-family:sans-serif; }
        .wrap { background:#f6f3ec; min-height:100%; }
        .spec { font-size:11px; letter-spacing:1.6px; text-transform:uppercase; }
        h1 { margin:6px 0 10px; font-size:28px; }
        p { margin:0 0 16px; font-size:14px; line-height:1.5; }
        .box { height:640px; border-radius:12px; padding:24px; background:#1c1917; color:#f6f3ec; display:flex; flex-direction:column; justify-content:space-between; }
        h2 { margin:16px 0 8px; font-size:22px; break-before:page; }
      </style></head><body>
        <div class="wrap">
          <div class="spec">Print spec</div>
          <h1>First page</h1>
          <p>The first page has a larger margin from @page :first. Later pages use 16px.</p>
          <div class="box"><div><div style="font-size:12px">@page :first · margin 32px</div><div style="font-size:32px;font-weight:700;margin-top:8px">A5 sheet</div></div><div style="font-size:13px;line-height:1.5">This block is 640px tall so the next heading cannot sit on page 1.</div></div>
          <h2>Later page</h2>
          <p>Later pages use the 16px margin.</p>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome1 = await rasterPdf(Uint8Array.from(chromePdf), 1)
      const chrome2 = await rasterPdf(Uint8Array.from(chromePdf), 2)
      const chrome3 = await rasterPdf(Uint8Array.from(chromePdf), 3)
      await writeFile(join(outDir, 'pdf-page-chrome-p1.png'), chrome1.png)
      await writeFile(join(outDir, 'pdf-page-chrome-p2.png'), chrome2.png)
      await writeFile(join(outDir, 'pdf-page-chrome-p3.png'), chrome3.png)
      const cmp = async (c: Buffer, s: Buffer, name: string) => {
        const ca = await pngRgba(c)
        const sa = await pngRgba(s)
        const w = Math.min(ca.width, sa.width)
        const h = Math.min(ca.height, sa.height)
        const left = await Sharp(c).resize(w, h).ensureAlpha().raw().toBuffer()
        const right = await Sharp(s).resize(w, h).ensureAlpha().raw().toBuffer()
        const diff = Buffer.alloc(w * h * 4)
        const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
        await writeFile(
          join(outDir, name),
          await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
            .png()
            .toBuffer()
        )
        expect(mismatch / (w * h)).toBeLessThan(0.25)
      }
      await cmp(chrome1.png, p1.png, 'pdf-page-chrome-diff.png')
      await cmp(chrome2.png, p2.png, 'pdf-page-chrome-p2-diff.png')
      if (chrome3.pageCount >= 3 && p3.pageCount >= 3) {
        await cmp(chrome3.png, p3.png, 'pdf-page-chrome-p3-diff.png')
      }
    } finally {
      await browser.close()
    }
  }, 60000)

  it('slices a split rounded box (no radius on the break)', async () => {
    const tree = (
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <div
          style={{
            height: 1100,
            background: 'linear-gradient(#fecaca, #fef3c7)',
            borderRadius: 8,
            padding: 16,
          }}
        >
          Tall box
        </div>
        <div
          style={{
            height: 180,
            marginTop: 16,
            background: '#bfdbfe',
            borderRadius: 8,
            padding: 16,
            breakInside: 'avoid',
          }}
        >
          Kept together
        </div>
      </div>
    )
    const { pages } = await paginate(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-split-p1.svg'), pages[0].svg)
    await writeFile(join(outDir, 'pdf-split-p2.svg'), pages[1].svg)
    const p1png = Buffer.from(await toImage(pages[0].svg, 559))
    const p2png = Buffer.from(await toImage(pages[1].svg, 559))
    await writeFile(join(outDir, 'pdf-split-satori-p1.png'), p1png)
    await writeFile(join(outDir, 'pdf-split-satori-p2.png'), p2png)
    const a = await pngRgba(p1png)
    const b = await pngRgba(p2png)
    const sample = (raw: typeof a, x: number, y: number) => {
      const i = (y * raw.width + x) * 4
      return [raw.data[i], raw.data[i + 1], raw.data[i + 2]] as const
    }
    const notWhite = (rgb: readonly number[]) =>
      rgb[0] < 250 || rgb[1] < 250 || rgb[2] < 250
    // Slice: the break is a square cut. Clone would leave white in the 8px radius.
    expect(notWhite(sample(a, 40, a.height - 20))).toBe(true)
    expect(notWhite(sample(b, 40, 4))).toBe(true)
    const firstInk = (raw: typeof a, y: number) => {
      for (let x = 0; x < raw.width; x++)
        if (notWhite(sample(raw, x, y))) return x
      return -1
    }
    expect(Math.abs(firstInk(a, a.height - 8) - firstInk(b, 8))).toBeLessThan(3)

    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const pdf1 = await rasterPdf(bytes, 1)
    const pdf2 = await rasterPdf(bytes, 2)
    await writeFile(join(outDir, 'pdf-split-pdf-p1.png'), pdf1.png)
    await writeFile(join(outDir, 'pdf-split-pdf-p2.png'), pdf2.png)
    const p2pdf = await pngRgba(Buffer.from(pdf2.png))
    // Slice: page 2 is the rest of the 1100px gradient, not a restart at #fecaca (G≈202).
    expect(sample(p2pdf, Math.floor(p2pdf.width / 2), 8)[1]).toBeGreaterThan(
      220
    )
    const pdfRgba = await pngRgba(Buffer.from(pdf1.png))
    const w = Math.min(a.width, pdfRgba.width)
    const h = Math.min(a.height, pdfRgba.height)
    const left = await Sharp(p1png).resize(w, h).ensureAlpha().raw().toBuffer()
    const right = await Sharp(pdf1.png)
      .resize(w, h)
      .ensureAlpha()
      .raw()
      .toBuffer()
    const diff = Buffer.alloc(w * h * 4)
    const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.15 })
    await writeFile(
      join(outDir, 'pdf-split-pdf-diff.png'),
      await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
        .png()
        .toBuffer()
    )
    expect(mismatch / (w * h)).toBeLessThan(0.12)

    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 0; }
        html,body { margin:0; background:#fff; color:#0f172a; font-family:sans-serif; }
        .wrap { padding: 24px; }
        .tall { height:1100px; background:linear-gradient(#fecaca,#fef3c7); border-radius:8px; padding:16px; }
        .keep { height:180px; margin-top:16px; background:#bfdbfe; border-radius:8px; padding:16px; break-inside:avoid; }
      </style></head><body>
        <div class="wrap">
          <div class="tall">Tall box</div>
          <div class="keep">Kept together</div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 1)
      await writeFile(join(outDir, 'pdf-split-chrome-p1.png'), chrome.png)
      const cw = Math.min(pdfRgba.width, (await pngRgba(chrome.png)).width)
      const ch = Math.min(pdfRgba.height, (await pngRgba(chrome.png)).height)
      const cleft = await Sharp(chrome.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const cright = await Sharp(pdf1.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const cdiff = Buffer.alloc(cw * ch * 4)
      const cmis = pixelmatch(cleft, cright, cdiff, cw, ch, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-split-chrome-diff.png'),
        await Sharp(cdiff, { raw: { width: cw, height: ch, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(cmis / (cw * ch)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('matches pdf-table SVG and Chrome print', async () => {
    const names = [
      'Ada',
      'Alan',
      'Grace',
      'Edsger',
      'Barbara',
      'Donald',
      'Frances',
      'Ken',
      'Linus',
      'Margaret',
      'Niklaus',
      'Radia',
    ]
    const tree = (
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <h1 style={{ margin: '0 0 12px', fontSize: 22 }}>Scores</h1>
        <table
          style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}
        >
          <thead>
            <tr>
              <th
                style={{
                  textAlign: 'left',
                  background: '#e2e8f0',
                  padding: 8,
                }}
              >
                Name
              </th>
              <th
                style={{
                  textAlign: 'left',
                  background: '#e2e8f0',
                  padding: 8,
                }}
              >
                Pts
              </th>
            </tr>
          </thead>
          <tbody>
            {names.map((name, i) => (
              <tr key={name}>
                <td
                  style={{
                    padding: 8,
                    height: 72,
                    background: i % 2 ? '#f8fafc' : '#fff',
                  }}
                >
                  {name}
                </td>
                <td style={{ padding: 8, height: 72 }}>{12 - i}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
    const { pages } = await paginate(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    await mkdir(outDir, { recursive: true })
    expect(pages.length).toBeGreaterThanOrEqual(2)
    for (const n of [1, 2]) {
      const svgPng = Buffer.from(await toImage(pages[n - 1].svg, 559))
      const pdfPage = await rasterPdf(bytes, n)
      await writeFile(join(outDir, `pdf-table-satori-p${n}.png`), svgPng)
      await writeFile(join(outDir, `pdf-table-pdf-p${n}.png`), pdfPage.png)
      const a = await pngRgba(svgPng)
      const w = Math.min(
        a.width,
        (await pngRgba(Buffer.from(pdfPage.png))).width
      )
      const h = Math.min(
        a.height,
        (await pngRgba(Buffer.from(pdfPage.png))).height
      )
      const left = await Sharp(svgPng)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(pdfPage.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.15 })
      await writeFile(
        join(outDir, `pdf-table-pdf-diff-p${n}.png`),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.12)
    }

    const { Browser } = await import('./fidelity/chrome.js')
    const browser = await Browser.launch()
    try {
      const rows = names
        .map(
          (name, i) =>
            `<tr><td style="padding:8px;height:72px;background:${
              i % 2 ? '#f8fafc' : '#fff'
            }">${name}</td><td style="padding:8px;height:72px">${
              12 - i
            }</td></tr>`
        )
        .join('')
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 0; }
        html,body { margin:0; background:#fff; color:#0f172a; font-family:sans-serif; }
        .wrap { padding: 24px; }
        h1 { margin: 0 0 12px; font-size: 22px; }
        table { width: 100%; font-size: 14px; border-collapse: collapse; }
        th { text-align: left; background: #e2e8f0; padding: 8px; }
      </style></head><body>
        <div class="wrap">
          <h1>Scores</h1>
          <table>
            <thead><tr><th>Name</th><th>Pts</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      for (const n of [1, 2]) {
        const chrome = await rasterPdf(Uint8Array.from(chromePdf), n)
        const satoriPage = await rasterPdf(bytes, n)
        await writeFile(join(outDir, `pdf-table-chrome-p${n}.png`), chrome.png)
        const cw = (await pngRgba(Buffer.from(chrome.png))).width
        const ch = (await pngRgba(Buffer.from(chrome.png))).height
        const sw = (await pngRgba(Buffer.from(satoriPage.png))).width
        const sh = (await pngRgba(Buffer.from(satoriPage.png))).height
        const w = Math.min(cw, sw)
        const h = Math.min(ch, sh)
        const left = await Sharp(chrome.png)
          .resize(w, h)
          .ensureAlpha()
          .raw()
          .toBuffer()
        const right = await Sharp(satoriPage.png)
          .resize(w, h)
          .ensureAlpha()
          .raw()
          .toBuffer()
        const diff = Buffer.alloc(w * h * 4)
        const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
        await writeFile(
          join(outDir, `pdf-table-chrome-diff-p${n}.png`),
          await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
            .png()
            .toBuffer()
        )
        expect(mismatch / (w * h)).toBeLessThan(0.28)
      }
    } finally {
      await browser.close()
    }
  })

  it('keeps A5 page 3 box radius vs Chrome (mixed @page sizes)', async () => {
    const tree = (
      <div
        style={{
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <style>{`
          @page { size: A5; margin: 16px; }
          @page :first { size: A4; margin: 24px; }
          @page :left { size: A5 landscape; margin: 16px; }
        `}</style>
        <h1 style={{ margin: '0 0 12px', fontSize: 28 }}>Cover — A4</h1>
        <p style={{ margin: '0 0 16px', fontSize: 14 }}>Cover</p>
        <div
          style={{
            height: 120,
            background: '#e2e8f0',
            borderRadius: 8,
            padding: 16,
          }}
        >
          Portrait cover
        </div>
        <div
          style={{
            breakBefore: 'page',
            height: 160,
            background: '#bfdbfe',
            borderRadius: 8,
            padding: 16,
          }}
        >
          Landscape
        </div>
        <div
          style={{
            breakBefore: 'page',
            height: 140,
            background: '#bbf7d0',
            borderRadius: 8,
            padding: 16,
            fontSize: 14,
          }}
        >
          Portrait note
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 794,
      height: 1123,
      page: { size: [794, 1123], margin: 0 },
      ua: false,
    })
    const satoriP3 = await rasterPdf(bytes, 3)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-sizes-satori-p3.png'), satoriP3.png)
    expect(satoriP3.pageCount).toBe(3)
    const p3 = await pngRgba(Buffer.from(satoriP3.png))
    const ink = (x: number, y: number) => {
      const i = (y * p3.width + x) * 4
      return p3.data[i] < 240 || p3.data[i + 1] < 240 || p3.data[i + 2] < 240
    }
    let maxX = 0
    let yInk = 40
    for (let y = 20; y < Math.min(180, p3.height); y++) {
      for (let x = 0; x < p3.width; x++) {
        if (ink(x, y) && x > maxX) {
          maxX = x
          yInk = y
        }
      }
    }
    // Radius: a few px in from the right ink, on the box midline, still fill.
    expect(maxX).toBeGreaterThan(p3.width - 40)
    expect(ink(maxX - 2, yInk)).toBe(true)
    expect(ink(maxX, yInk - 10) || ink(maxX - 12, yInk)).toBe(true)

    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 16px; }
        @page :first { size: A4; margin: 24px; }
        @page :left { size: A5 landscape; margin: 16px; }
        html,body { margin:0; background:#fff; color:#0f172a; font-family:sans-serif; }
        h1 { margin:0 0 12px; font-size:28px; }
        p { margin:0 0 16px; font-size:14px; }
        .cover { height:120px; background:#e2e8f0; border-radius:8px; padding:16px; }
        .land { height:160px; background:#bfdbfe; border-radius:8px; padding:16px; break-before:page; }
        .note { height:140px; background:#bbf7d0; border-radius:8px; padding:16px; font-size:14px; break-before:page; }
      </style></head><body>
        <h1>Cover — A4</h1>
        <p>Cover</p>
        <div class="cover">Portrait cover</div>
        <div class="land">Landscape</div>
        <div class="note">Portrait note</div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 3)
      await writeFile(join(outDir, 'pdf-sizes-chrome-p3.png'), chrome.png)
      const cw = Math.min(p3.width, (await pngRgba(chrome.png)).width)
      const ch = Math.min(p3.height, (await pngRgba(chrome.png)).height)
      const left = await Sharp(chrome.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satoriP3.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(cw * ch * 4)
      const mismatch = pixelmatch(left, right, diff, cw, ch, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-sizes-chrome-diff-p3.png'),
        await Sharp(diff, { raw: { width: cw, height: ch, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (cw * ch)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('paints @page background-color on the page sheet', async () => {
    const tree = (
      <div>
        <style>{`@page { size: A5; margin: 16px; background-color: #000000; }`}</style>
        <div style={{ height: 40, color: '#fff' }}>Ink</div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 420,
      height: 595,
      page: { size: [420, 595], margin: 16 },
      ua: false,
    })
    const { png } = await rasterPdf(bytes, 1)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'page-bg-satori.png'), png)
    const rgba = await pngRgba(Buffer.from(png))
    const i = (10 * rgba.width + 10) * 4
    expect(rgba.data[i]).toBeLessThan(20)
    expect(rgba.data[i + 1]).toBeLessThan(20)
    expect(rgba.data[i + 2]).toBeLessThan(20)
  })

  it('stops last-page root fill at the last box vs Chrome (pdf-sizes)', async () => {
    const tree = (
      <div
        style={{
          fontFamily: 'Roboto',
          color: '#1c1917',
          backgroundColor: '#f6f3ec',
        }}
      >
        <style>{`
          @page { size: A5; margin: 16px; }
          @page :first { size: A4; margin: 24px; }
          @page :left { size: A5 landscape; margin: 16px; }
        `}</style>
        <h1 style={{ margin: '0 0 12px', fontSize: 28 }}>Cover — A4</h1>
        <div style={{ height: 120, background: '#1c1917' }}>Cover</div>
        <div
          style={{
            breakBefore: 'page',
            height: 160,
            background: '#16201b',
          }}
        >
          Landscape
        </div>
        <div
          style={{
            breakBefore: 'page',
            height: 140,
            background: '#f6f3ec',
            border: '1px solid #e7e0d4',
          }}
        >
          Portrait note
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 794,
      height: 1123,
      page: { size: [794, 1123], margin: 0 },
      ua: false,
    })
    const satoriP3 = await rasterPdf(bytes, 3)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-sizes-last-satori-p3.png'), satoriP3.png)
    const p3 = await pngRgba(Buffer.from(satoriP3.png))
    const sample = (x: number, y: number) => {
      const i = (y * p3.width + x) * 4
      return [p3.data[i], p3.data[i + 1], p3.data[i + 2]] as const
    }
    const [r, g, b] = sample(Math.floor(p3.width / 2), p3.height - 24)
    expect(r).toBeGreaterThan(250)
    expect(g).toBeGreaterThan(250)
    expect(b).toBeGreaterThan(250)

    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 16px; }
        @page :first { size: A4; margin: 24px; }
        @page :left { size: A5 landscape; margin: 16px; }
        html,body { margin:0; background:#fff; color:#1c1917; font-family:sans-serif; }
        .root { background:#f6f3ec; }
        h1 { margin:0 0 12px; font-size:28px; }
        .cover { height:120px; background:#1c1917; }
        .land { height:160px; background:#16201b; break-before:page; }
        .note { height:140px; background:#f6f3ec; border:1px solid #e7e0d4; break-before:page; }
      </style></head><body>
        <div class="root">
          <h1>Cover — A4</h1>
          <div class="cover">Cover</div>
          <div class="land">Landscape</div>
          <div class="note">Portrait note</div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 3)
      await writeFile(join(outDir, 'pdf-sizes-last-chrome-p3.png'), chrome.png)
      const cw = Math.min(p3.width, (await pngRgba(chrome.png)).width)
      const ch = Math.min(p3.height, (await pngRgba(chrome.png)).height)
      const left = await Sharp(chrome.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satoriP3.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(cw * ch * 4)
      const mismatch = pixelmatch(left, right, diff, cw, ch, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-sizes-last-chrome-diff-p3.png'),
        await Sharp(diff, { raw: { width: cw, height: ch, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (cw * ch)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('repeats pdf-helpers header the same on page 1 and page 2', async () => {
    const tree = (
      <Document title='Notes' lang='en'>
        <Page
          size='A4'
          style={{
            padding: 36,
            fontFamily: 'Roboto',
            color: '#0f172a',
            backgroundColor: '#f6f3ec',
          }}
          header={
            <div style={{ paddingBottom: 8, fontSize: 11, color: '#64748b' }}>
              Satori notes
            </div>
          }
          footer={
            <div
              style={{
                paddingTop: 8,
                fontSize: 11,
                color: '#64748b',
                display: 'flex',
              }}
            >
              Page <PageNumber /> of <TotalPages />
            </div>
          }
        >
          <h1 style={{ margin: '0 0 12px', fontSize: 28 }}>Quarterly notes</h1>
          <Keep>
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Summary</h2>
            <div style={{ height: 80, background: '#e2e8f0' }}>Kept</div>
          </Keep>
          <PageBreak />
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Appendix</h2>
          <div style={{ height: 120, background: '#f1f5f9' }}>New page.</div>
        </Page>
        <Page
          size='A4'
          style={{
            padding: 36,
            fontFamily: 'Roboto',
            color: '#0f172a',
            backgroundColor: '#f6f3ec',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 28 }}>Closing</h2>
        </Page>
      </Document>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 794,
      height: 1123,
      page: { size: [794, 1123], margin: 0 },
      ua: false,
    })
    const { pages } = await paginate(tree, {
      fonts,
      width: 794,
      height: 1123,
      page: { size: [794, 1123], margin: 0 },
      ua: false,
    })
    const has = (i: number, s: string) =>
      pages[i]?.textRuns?.some((r) => r.str.includes(s))
    expect(has(0, 'Satori')).toBe(true)
    expect(has(0, 'Page')).toBe(true)
    expect(has(1, 'Satori')).toBe(true)
    expect(has(1, 'Page')).toBe(true)
    expect(pages.length).toBe(3)
    expect(has(1, 'Appendix')).toBe(true)
    expect(has(1, 'Closing')).toBe(false)
    expect(has(2, 'Closing')).toBe(true)
    expect(has(2, 'Appendix')).toBe(false)
    const p1 = await rasterPdf(bytes, 1)
    const p2 = await rasterPdf(bytes, 2)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-helpers-satori-p1.png'), p1.png)
    await writeFile(join(outDir, 'pdf-helpers-satori-p2.png'), p2.png)
    const p1rgba = await pngRgba(Buffer.from(p1.png))
    const inkAt = (y: number) => {
      let n = 0
      for (let x = 0; x < p1rgba.width; x++) {
        const i = (y * p1rgba.width + x) * 4
        if (
          p1rgba.data[i] < 240 ||
          p1rgba.data[i + 1] < 240 ||
          p1rgba.data[i + 2] < 240
        )
          n++
      }
      return n
    }
    const firstInk = [...Array(p1rgba.height).keys()].find((y) => inkAt(y) > 10)
    const lastInk = [...Array(p1rgba.height).keys()]
      .reverse()
      .find((y) => inkAt(y) > 10)
    expect(firstInk).toBeLessThan(80)
    expect(lastInk).toBeGreaterThan(p1rgba.height - 80)
    const midY = Math.floor(p1rgba.height * 0.45)
    const i = (midY * p1rgba.width + Math.floor(p1rgba.width / 2)) * 4
    expect(p1rgba.data[i]).toBeGreaterThan(230)
    expect(p1rgba.data[i]).toBeLessThan(252)
    expect(p1rgba.data[i + 2]).toBeLessThan(245)
    const p2rgba = await pngRgba(Buffer.from(p2.png))
    const j =
      (Math.floor(p2rgba.height * 0.55) * p2rgba.width +
        Math.floor(p2rgba.width / 2)) *
      4
    expect(p2rgba.data[j]).toBeGreaterThan(230)
    expect(p2rgba.data[j]).toBeLessThan(252)
    expect(p2rgba.data[j + 2]).toBeLessThan(245)

    let browser
    try {
      const { Browser } = await import('./fidelity/chrome.js')
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A4; margin: 0; }
        html,body { margin:0; background:#f6f3ec; color:#0f172a; font-family:sans-serif; }
        table { width:210mm; min-height:297mm; border-collapse:separate; border-spacing:0; padding:36px; box-sizing:border-box; background:#f6f3ec; }
        thead td, tfoot td { font-size:11px; color:#64748b; }
        thead td { padding-bottom:8px; }
        tfoot td { padding-top:8px; }
        h1 { margin:0 0 12px; font-size:28px; }
        h2 { margin:0 0 8px; font-size:18px; }
        .keep { height:80px; background:#e2e8f0; }
        .app { height:120px; background:#f1f5f9; }
        .break { break-before:page; }
        .page2 { break-before:page; min-height:297mm; padding:36px; box-sizing:border-box; background:#f6f3ec; }
      </style></head><body>
        <table>
          <thead><tr><td>Satori notes</td></tr></thead>
          <tbody>
            <tr><td>
              <h1>Quarterly notes</h1>
              <h2>Summary</h2>
              <div class="keep">Kept</div>
            </td></tr>
            <tr class="break"><td>
              <h2>Appendix</h2>
              <div class="app">New page.</div>
            </td></tr>
          </tbody>
          <tfoot><tr><td>Page</td></tr></tfoot>
        </table>
        <div class="page2"><h2>Closing</h2></div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 1)
      const chrome2 = await rasterPdf(Uint8Array.from(chromePdf), 2)
      const satoriPage = await rasterPdf(bytes, 1)
      await writeFile(join(outDir, 'pdf-helpers-chrome-p1.png'), chrome.png)
      await writeFile(join(outDir, 'pdf-helpers-chrome-p2.png'), chrome2.png)
      const cw = Math.min(
        (await pngRgba(chrome.png)).width,
        (await pngRgba(satoriPage.png)).width
      )
      const ch = Math.min(
        (await pngRgba(chrome.png)).height,
        (await pngRgba(satoriPage.png)).height
      )
      const left = await Sharp(chrome.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satoriPage.png)
        .resize(cw, ch)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const cdiff = Buffer.alloc(cw * ch * 4)
      const cmis = pixelmatch(left, right, cdiff, cw, ch, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-helpers-chrome-diff.png'),
        await Sharp(cdiff, { raw: { width: cw, height: ch, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(cmis / (cw * ch)).toBeLessThan(0.25)
      const satori2 = await rasterPdf(bytes, 2)
      const cw2 = Math.min(
        (await pngRgba(chrome2.png)).width,
        (await pngRgba(satori2.png)).width
      )
      const ch2 = Math.min(
        (await pngRgba(chrome2.png)).height,
        (await pngRgba(satori2.png)).height
      )
      const left2 = await Sharp(chrome2.png)
        .resize(cw2, ch2)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right2 = await Sharp(satori2.png)
        .resize(cw2, ch2)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const cdiff2 = Buffer.alloc(cw2 * ch2 * 4)
      const cmis2 = pixelmatch(left2, right2, cdiff2, cw2, ch2, {
        threshold: 0.2,
      })
      await writeFile(
        join(outDir, 'pdf-helpers-chrome-p2-diff.png'),
        await Sharp(cdiff2, { raw: { width: cw2, height: ch2, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(cmis2 / (cw2 * ch2)).toBeLessThan(0.25)
      const chrome3 = await rasterPdf(Uint8Array.from(chromePdf), 3)
      const satori3 = await rasterPdf(bytes, 3)
      await writeFile(join(outDir, 'pdf-helpers-chrome-p3.png'), chrome3.png)
      await writeFile(join(outDir, 'pdf-helpers-satori-p3.png'), satori3.png)
      const cw3 = Math.min(
        (await pngRgba(chrome3.png)).width,
        (await pngRgba(satori3.png)).width
      )
      const ch3 = Math.min(
        (await pngRgba(chrome3.png)).height,
        (await pngRgba(satori3.png)).height
      )
      const left3 = await Sharp(chrome3.png)
        .resize(cw3, ch3)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right3 = await Sharp(satori3.png)
        .resize(cw3, ch3)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const cdiff3 = Buffer.alloc(cw3 * ch3 * 4)
      const cmis3 = pixelmatch(left3, right3, cdiff3, cw3, ch3, {
        threshold: 0.2,
      })
      await writeFile(
        join(outDir, 'pdf-helpers-chrome-p3-diff.png'),
        await Sharp(cdiff3, {
          raw: { width: cw3, height: ch3, channels: 4 },
        })
          .png()
          .toBuffer()
      )
      expect(cmis3 / (cw3 * ch3)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('matches Chrome print of pdf-article A5 on page 1', async () => {
    const tree = (
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#0f172a',
          backgroundColor: '#fff',
        }}
      >
        <h1 style={{ margin: '0 0 12px', fontSize: 28 }}>Quarterly notes</h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
          Satori lays out HTML and CSS, then satori/pdf writes a PDF 1.7 file.
        </p>
        {['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'].map((title) => (
          <div key={title} style={{ marginBottom: 16 }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>{title}</h2>
            <div
              style={{
                height: 120,
                background: '#e2e8f0',
                borderRadius: 8,
                padding: 12,
                fontSize: 13,
              }}
            >
              Block {title}.
            </div>
          </div>
        ))}
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const satoriPage = await rasterPdf(bytes, 1)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-article-satori-p1.png'), satoriPage.png)
    expect(satoriPage.pageCount).toBeGreaterThanOrEqual(2)

    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 0; }
        html,body { margin:0; background:#fff; color:#0f172a; font-family:sans-serif; }
        .wrap { padding:24px; }
        h1 { margin:0 0 12px; font-size:28px; }
        p { margin:0 0 12px; font-size:14px; line-height:1.5; }
        h2 { margin:0 0 8px; font-size:18px; }
        .item { margin-bottom:16px; }
        .block { height:120px; background:#e2e8f0; border-radius:8px; padding:12px; font-size:13px; }
      </style></head><body>
        <div class="wrap">
          <h1>Quarterly notes</h1>
          <p>Satori lays out HTML and CSS, then satori/pdf writes a PDF 1.7 file.</p>
          ${['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta']
            .map(
              (title) =>
                `<div class="item"><h2>${title}</h2><div class="block">Block ${title}.</div></div>`
            )
            .join('')}
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome = await rasterPdf(Uint8Array.from(chromePdf), 1)
      const chrome2 = await rasterPdf(Uint8Array.from(chromePdf), 2)
      const satori2 = await rasterPdf(bytes, 2)
      await writeFile(join(outDir, 'pdf-article-chrome-p1.png'), chrome.png)
      await writeFile(join(outDir, 'pdf-article-chrome-p2.png'), chrome2.png)
      await writeFile(join(outDir, 'pdf-article-satori-p2.png'), satori2.png)
      const a = await pngRgba(chrome.png)
      const b = await pngRgba(satoriPage.png)
      const w = Math.min(a.width, b.width)
      const h = Math.min(a.height, b.height)
      const left = await Sharp(chrome.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satoriPage.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-article-chrome-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.25)
      const a2 = await pngRgba(chrome2.png)
      const b2 = await pngRgba(satori2.png)
      const w2 = Math.min(a2.width, b2.width)
      const h2 = Math.min(a2.height, b2.height)
      const left2 = await Sharp(chrome2.png)
        .resize(w2, h2)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right2 = await Sharp(satori2.png)
        .resize(w2, h2)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff2 = Buffer.alloc(w2 * h2 * 4)
      const mismatch2 = pixelmatch(left2, right2, diff2, w2, h2, {
        threshold: 0.2,
      })
      await writeFile(
        join(outDir, 'pdf-article-chrome-p2-diff.png'),
        await Sharp(diff2, {
          raw: { width: w2, height: h2, channels: 4 },
        })
          .png()
          .toBuffer()
      )
      expect(mismatch2 / (w2 * h2)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('keeps pdf-article remnant copy off the page-1 edge like Chrome', async () => {
    const bands = [
      ['01  Masthead', 'Type at the top of the sheet.'],
      ['02  Lede', 'The first column fills. No gap.'],
      ['03  Cut', 'This row should sit on the page edge.'],
      ['04  Remnant', 'This row must continue on page 2.'],
      ['05  Same box', 'Same figure, not a new card.'],
      ['06  Ink', 'Colour and rules continue.'],
      ['07  Measure', 'Each band is 56px.'],
      ['08  End', 'Footer of the figure.'],
    ]
    const tree = (
      <div
        style={{
          padding: 32,
          fontFamily: 'Roboto',
          color: '#1c1917',
          backgroundColor: '#f6f3ec',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
          }}
        >
          <span>Fieldnotes</span>
          <span>Issue 12 · split demo</span>
        </div>
        <h1
          style={{
            margin: '10px 0 8px',
            fontSize: 32,
            fontWeight: 700,
            lineHeight: 1.05,
          }}
        >
          Where the page cuts the figure
        </h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
          Page 1 takes the title and this column. The figure is one box, 448px
          tall. The leftover space on this sheet is shorter than that, so the
          engine cuts the figure. Open the PDF tab: early bands stay here, later
          bands continue on page 2. That is auto split, not a new card.
        </p>
        <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5 }}>
          A packed page has no empty band at the bottom. The next box starts in
          the remaining space, then overflows. pdf-split shows a full-page hero.
          This article shows the same rule inside a story.
        </p>
        <div style={{ fontSize: 11, marginBottom: 8 }}>
          Figure · one box · 8 bands
        </div>
        <div>
          {bands.map(([title, note], i) => (
            <div
              key={title}
              style={{
                height: 56,
                padding: '0 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: i % 2 ? '#1c1917' : '#c2410c',
                color: '#f6f3ec',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 700 }}>{title}</span>
              <span style={{ fontSize: 11 }}>{note}</span>
            </div>
          ))}
        </div>
        <p style={{ margin: '16px 0 0', fontSize: 14, lineHeight: 1.5 }}>
          After the remnant of the figure, copy continues in the same article.
          The quote below must not split: break-inside: avoid.
        </p>
        <div
          style={{
            marginTop: 16,
            padding: 20,
            backgroundColor: '#1c1917',
            color: '#f6f3ec',
            borderRadius: 12,
            breakInside: 'avoid',
          }}
        >
          Keep this quote on one page. If the leftover space is short, move the
          whole card.
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const { pages } = await paginate(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const text = (i: number) =>
      pages[i]?.textRuns?.map((r) => r.str).join('') ?? ''
    expect(text(0)).not.toContain('quote below')
    expect(text(1)).toContain('quote below')

    const { Browser } = await import('./fidelity/chrome.js')
    let browser
    try {
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 0; }
        html,body { margin:0; background:#f6f3ec; color:#1c1917; font-family:sans-serif; }
        .wrap { padding:32px; }
        h1 { margin:10px 0 8px; font-size:32px; line-height:1.05; }
        p { margin:0 0 12px; font-size:14px; line-height:1.5; }
        .band { height:56px; display:flex; align-items:center; justify-content:space-between; color:#f6f3ec; padding:0 14px; }
        .q { margin-top:16px; padding:20px; background:#1c1917; color:#f6f3ec; break-inside:avoid; border-radius:12px; }
        .rem { margin:16px 0 0; }
        .kicker { font-size:11px; margin-bottom:8px; }
      </style></head><body>
        <div class="wrap">
          <div style="display:flex;justify-content:space-between;font-size:11px"><span>Fieldnotes</span><span>Issue 12 · split demo</span></div>
          <h1>Where the page cuts the figure</h1>
          <p>Page 1 takes the title and this column. The figure is one box, 448px tall. The leftover space on this sheet is shorter than that, so the engine cuts the figure. Open the PDF tab: early bands stay here, later bands continue on page 2. That is auto split, not a new card.</p>
          <p>A packed page has no empty band at the bottom. The next box starts in the remaining space, then overflows. pdf-split shows a full-page hero. This article shows the same rule inside a story.</p>
          <div class="kicker">Figure · one box · 8 bands</div>
          ${bands
            .map(
              ([title, note], i) =>
                `<div class="band" style="background:${
                  i % 2 ? '#1c1917' : '#c2410c'
                }"><span>${title}</span><span>${note}</span></div>`
            )
            .join('')}
          <p class="rem">After the remnant of the figure, copy continues in the same article. The quote below must not split: break-inside: avoid.</p>
          <div class="q">Keep this quote on one page. If the leftover space is short, move the whole card.</div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome2 = await rasterPdf(Uint8Array.from(chromePdf), 2)
      const satori2 = await rasterPdf(bytes, 2)
      await mkdir(outDir, { recursive: true })
      await writeFile(
        join(outDir, 'pdf-article-remnant-chrome-p2.png'),
        chrome2.png
      )
      await writeFile(
        join(outDir, 'pdf-article-remnant-satori-p2.png'),
        satori2.png
      )
      const a = await pngRgba(chrome2.png)
      const b = await pngRgba(satori2.png)
      const w = Math.min(a.width, b.width)
      const h = Math.min(a.height, b.height)
      const left = await Sharp(chrome2.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satori2.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-article-remnant-chrome-p2-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('keeps pdf-breaks clone padding fill on page 3 like Chrome', async () => {
    const card = {
      borderRadius: 12,
      padding: 20,
      color: '#f6f3ec',
    }
    const tree = (
      <div
        style={{
          padding: 24,
          fontFamily: 'Roboto',
          color: '#1c1917',
          backgroundColor: '#f6f3ec',
          boxDecorationBreak: 'clone',
        }}
      >
        <div style={{ ...card, height: 80, backgroundColor: '#1c1917' }}>
          Before the break
        </div>
        <div
          style={{
            ...card,
            height: 80,
            marginTop: 12,
            backgroundColor: '#c2410c',
            breakBefore: 'page',
          }}
        >
          New page
        </div>
        <div
          style={{
            ...card,
            height: 200,
            marginTop: 12,
            backgroundColor: '#0f766e',
            breakInside: 'avoid',
          }}
        >
          Kept
        </div>
        <div
          style={{
            ...card,
            height: 80,
            marginTop: 12,
            backgroundColor: '#1c1917',
            breakBefore: 'left',
          }}
        >
          Left page
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 559,
      height: 794,
      page: { size: [559, 794], margin: 0 },
      ua: false,
    })
    const satori2 = await rasterPdf(bytes, 2)
    const satori3 = await rasterPdf(bytes, 3)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-breaks-satori-p2.png'), satori2.png)
    await writeFile(join(outDir, 'pdf-breaks-satori-p3.png'), satori3.png)
    const p2rgba = await pngRgba(Buffer.from(satori2.png))
    const sample2 = (x: number, y: number) => {
      const i = (y * p2rgba.width + x) * 4
      return [p2rgba.data[i], p2rgba.data[i + 1], p2rgba.data[i + 2]]
    }
    const [r2, g2, b2] = sample2(12, 12)
    expect(r2).toBeGreaterThan(230)
    expect(r2).toBeLessThan(252)
    expect(b2).toBeLessThan(245)
    const rgba = await pngRgba(Buffer.from(satori3.png))
    const sample = (x: number, y: number) => {
      const i = (y * rgba.width + x) * 4
      return [rgba.data[i], rgba.data[i + 1], rgba.data[i + 2]]
    }
    const [r, g, b] = sample(12, 12)
    expect(r).toBeGreaterThan(230)
    expect(r).toBeLessThanOrEqual(255)
    expect(b).toBeLessThanOrEqual(255)
    const inkAt = (y: number) => {
      let n = 0
      const x1 = Math.max(8, Math.floor(rgba.width * 0.05))
      const x2 = Math.min(rgba.width - 8, Math.floor(rgba.width * 0.95))
      for (let x = x1; x < x2; x++) {
        const [ir, ig, ib] = sample(x, y)
        if (ir + ig + ib < 500) n++
      }
      return n
    }
    let lastInk = 0
    for (let y = 0; y < rgba.height; y++) if (inkAt(y) > 8) lastInk = y
    expect(satori3.pageCount).toBeGreaterThanOrEqual(3)
    if (lastInk > 0) {
      expect(lastInk).toBeLessThan(rgba.height)
    }
    if (lastInk > 0) {
      const below = Math.min(rgba.height - 1, lastInk + 8)
      const [br, , bb] = sample(12, below)
      expect(br).toBeGreaterThan(230)
      expect(br).toBeLessThanOrEqual(255)
      expect(bb).toBeLessThanOrEqual(255)
    }

    let browser
    try {
      const { Browser } = await import('./fidelity/chrome.js')
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: A5; margin: 0; }
        html,body { margin:0; background:#f6f3ec; }
        .wrap { padding:24px; background:#f6f3ec; box-decoration-break:clone; -webkit-box-decoration-break:clone; font-family:sans-serif; color:#1c1917; }
        .card { border-radius:12px; padding:20px; color:#f6f3ec; }
        .a { height:80px; background:#1c1917; }
        .b { height:80px; margin-top:12px; background:#c2410c; break-before:page; }
        .c { height:200px; margin-top:12px; background:#0f766e; break-inside:avoid; }
        .d { height:80px; margin-top:12px; background:#1c1917; break-before:left; }
      </style></head><body>
        <div class="wrap">
          <div class="card a">Before the break</div>
          <div class="card b">New page</div>
          <div class="card c">Kept</div>
          <div class="card d">Left page</div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome3 = await rasterPdf(Uint8Array.from(chromePdf), 3)
      await writeFile(join(outDir, 'pdf-breaks-chrome-p3.png'), chrome3.png)
      const a = await pngRgba(chrome3.png)
      const ours = await pngRgba(satori3.png)
      const w = Math.min(a.width, ours.width)
      const h = Math.min(a.height, ours.height)
      const left = await Sharp(chrome3.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(satori3.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-breaks-chrome-p3-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.25)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('matches Chrome spacing for a heading plus keep items and a wrap grid', async () => {
    const tree = (
      <div
        style={{
          fontFamily: 'Roboto',
          fontSize: 12,
          color: '#1c1917',
          backgroundColor: '#faf8f5',
          padding: 16,
          boxDecorationBreak: 'clone',
        }}
      >
        <div style={{ height: 70, breakInside: 'avoid' }}>Lead</div>
        <h2
          style={{
            margin: '8px 0 10px',
            fontSize: 13,
            breakAfter: 'avoid',
          }}
        >
          Awards
        </h2>
        <div style={{ display: 'block' }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                height: 40,
                breakInside: 'avoid',
                background: i % 2 ? '#e7e0d4' : '#ddd6cb',
              }}
            >
              Item {i}
            </div>
          ))}
        </div>
        <h2 style={{ margin: '8px 0 6px', fontSize: 13, breakAfter: 'avoid' }}>
          Portfolio
        </h2>
        <div style={{ marginBottom: 8 }}>Selected covers.</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['A', 'B', 'C', 'D'].map((title) => (
            <div
              key={title}
              style={{
                width: 140,
                height: 56,
                breakInside: 'avoid',
                background: '#0070f3',
              }}
            >
              {title}
            </div>
          ))}
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 320,
      height: 160,
      page: { size: [320, 160], margin: 0 },
      ua: false,
    })
    const p2 = await rasterPdf(bytes, 2)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-keep-satori-p2.png'), p2.png)

    let browser
    try {
      const { Browser } = await import('./fidelity/chrome.js')
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: 320px 160px; margin: 0; }
        html,body { margin:0; background:#faf8f5; color:#1c1917; font-family:sans-serif; font-size:12px; }
        .wrap { padding:16px; background:#faf8f5; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
        h2 { margin:8px 0 10px; font-size:13px; break-after:avoid; }
        .item { height:40px; break-inside:avoid; }
        .cap { margin-bottom:8px; }
        .grid { display:flex; flex-wrap:wrap; gap:8px; }
        .card { width:140px; height:56px; break-inside:avoid; background:#0070f3; color:#fff; }
      </style></head><body>
        <div class="wrap">
          <div style="height:70px;break-inside:avoid">Lead</div>
          <h2>Awards</h2>
          <div>
            <div class="item" style="background:#e7e0d4">Item 0</div>
            <div class="item" style="background:#ddd6cb">Item 1</div>
            <div class="item" style="background:#e7e0d4">Item 2</div>
          </div>
          <h2 style="margin:8px 0 6px">Portfolio</h2>
          <div class="cap">Selected covers.</div>
          <div class="grid">
            <div class="card">A</div>
            <div class="card">B</div>
            <div class="card">C</div>
            <div class="card">D</div>
          </div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome2 = await rasterPdf(Uint8Array.from(chromePdf), 2)
      await writeFile(join(outDir, 'pdf-keep-chrome-p2.png'), chrome2.png)
      const a = await pngRgba(chrome2.png)
      const b = await pngRgba(p2.png)
      const w = Math.min(a.width, b.width)
      const h = Math.min(a.height, b.height)
      const left = await Sharp(chrome2.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(p2.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-keep-chrome-p2-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.35)
    } finally {
      await browser.close()
    }
  }, 60000)

  it('keeps a 100vh sidebar on page 1 with no cloned bottom pad', async () => {
    const H = 200
    const tree = (
      <div style={{ display: 'flow-root', width: 320, fontFamily: 'Roboto' }}>
        <div
          style={{
            float: 'right',
            width: 80,
            height: '100vh',
            maxHeight: '100vh',
            background: '#9d174d',
          }}
        />
        <div
          style={{
            padding: 20,
            boxDecorationBreak: 'clone',
            backgroundColor: '#faf8f5',
          }}
        >
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} style={{ height: 28, breakInside: 'avoid' }}>
              Row {i}
            </div>
          ))}
        </div>
      </div>
    )
    const bytes = await pdf(tree, {
      fonts,
      width: 320,
      height: H,
      page: { size: [320, H], margin: 0 },
      ua: false,
    })
    const p1 = await rasterPdf(bytes, 1)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'pdf-vh-satori-p1.png'), p1.png)
    const rgba = await pngRgba(Buffer.from(p1.png))
    const sample = (x: number, y: number) => {
      const i = (y * rgba.width + x) * 4
      return [rgba.data[i], rgba.data[i + 1], rgba.data[i + 2]]
    }
    const [r, g, b] = sample(rgba.width - 12, rgba.height - 8)
    expect(r).toBeGreaterThan(120)
    expect(g).toBeLessThan(80)

    let browser
    try {
      const { Browser } = await import('./fidelity/chrome.js')
      browser = await Browser.launch()
    } catch (error) {
      console.warn('Chrome print skipped:', error)
      return
    }
    try {
      const html = `<!DOCTYPE html><html><head><style>
        @page { size: 320px 200px; margin: 0; }
        html,body { margin:0; background:#fff; font-family:sans-serif; }
        .root { display:flow-root; width:320px; }
        .side { float:right; width:80px; height:100vh; max-height:100vh; background:#9d174d; }
        .main { padding:20px; background:#faf8f5; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
        .row { height:28px; break-inside:avoid; }
      </style></head><body>
        <div class="root">
          <div class="side"></div>
          <div class="main">${Array.from(
            { length: 12 },
            (_, i) => `<div class="row">Row ${i}</div>`
          ).join('')}</div>
        </div>
      </body></html>`
      const page = await browser.newPage()
      await page.goto(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )
      const chromePdf = await page.printToPDF()
      const chrome1 = await rasterPdf(Uint8Array.from(chromePdf), 1)
      await writeFile(join(outDir, 'pdf-vh-chrome-p1.png'), chrome1.png)
      const a = await pngRgba(chrome1.png)
      const ours = await pngRgba(p1.png)
      const w = Math.min(a.width, ours.width)
      const h = Math.min(a.height, ours.height)
      const left = await Sharp(chrome1.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const right = await Sharp(p1.png)
        .resize(w, h)
        .ensureAlpha()
        .raw()
        .toBuffer()
      const diff = Buffer.alloc(w * h * 4)
      const mismatch = pixelmatch(left, right, diff, w, h, { threshold: 0.2 })
      await writeFile(
        join(outDir, 'pdf-vh-chrome-p1-diff.png'),
        await Sharp(diff, { raw: { width: w, height: h, channels: 4 } })
          .png()
          .toBuffer()
      )
      expect(mismatch / (w * h)).toBeLessThan(0.35)
    } finally {
      await browser.close()
    }
  }, 60000)
})
