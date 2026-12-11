import { it, describe, expect } from 'vitest'

import { initFonts } from './utils.js'
import { inspect, check, CheckError, type Rule } from '../src/index.js'
import { jsxDEV } from '../src/jsx/jsx-runtime.js'

describe('inspect', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const run = (node: JSX.Element, options = {}) =>
    inspect(node, { width: 400, height: 200, fonts, ...options })

  const rules = async (node: JSX.Element, options = {}) =>
    (await run(node, options)).problems.map(
      (p) => `${p.rule}: ${p.element?.path ?? ''}`
    )

  const page = (children: JSX.Element | JSX.Element[], style = {}) => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: 10,
        boxSizing: 'border-box',
        background: 'white',
        ...style,
      }}
    >
      {children}
    </div>
  )

  it('should render like satori() and find no problems in a valid image', async () => {
    const report = await run(page(<h1 style={{ fontSize: 32 }}>Hello</h1>))
    expect(report.svg.startsWith('<svg')).toBe(true)
    expect(report.width).toBe(400)
    expect(report.height).toBe(200)
    expect(report.problems).toEqual([])
    expect(String(report)).toBe(
      'Satori found no problems in the 400×200 image.'
    )
  })

  it('should find text that is cut off', async () => {
    const report = await run(
      page(
        <div
          className='card'
          style={{ display: 'flex', width: 100, overflow: 'hidden' }}
        >
          <span style={{ whiteSpace: 'nowrap' }}>A title that is too long</span>
        </div>
      )
    )
    expect(report.errors.map((p) => p.rule)).toEqual(['text-clipped'])
    expect(report.errors[0].message).toMatch(
      /^Up to [\d.]+px of the text is cut off by div > div\.card, which has overflow: hidden\.$/
    )
    expect(report.errors[0].element).toMatchObject({
      path: 'div > div.card > span',
      text: 'A title that is too long',
    })

    // By the edges of the image.
    expect(
      await rules(
        page(
          <span style={{ whiteSpace: 'nowrap', fontSize: 48 }}>
            A title that is far too long for this image
          </span>
        )
      )
    ).toEqual(['text-clipped: div > span'])
  })

  it('should find text outside of its element, and lines that are dropped', async () => {
    expect(
      await rules(
        page([
          <div key='word' style={{ width: 40 }}>
            Supercalifragilistic
          </div>,
          <div
            key='clamp'
            style={{ display: 'block', width: 100, lineClamp: 1 }}
          >
            This text needs more than one line
          </div>,
        ])
      )
    ).toEqual([
      'text-overflow: div > div[key=word]',
      'text-truncated: div > div[key=clamp]',
    ])
  })

  it('should find characters without a font, and fonts that are not loaded', async () => {
    const report = await run(
      page([
        <p key='glyphs' style={{ margin: 0 }}>
          Read more → 中
        </p>,
        <p key='family' style={{ margin: 0, fontFamily: 'Geist, sans-serif' }}>
          Text
        </p>,
        // Generic families aren't expected to be loaded.
        <p key='generic' style={{ margin: 0, fontFamily: 'system-ui' }}>
          Text
        </p>,
      ])
    )
    expect(report.problems.map((p) => [p.rule, p.message])).toEqual([
      ['missing-glyph', 'No font has "→" and "中", which are drawn as boxes.'],
      [
        'font-fallback',
        '"geist" isn\'t loaded, so the text is drawn with another font (loaded: "roboto").',
      ],
    ])
  })

  it('should find text with low contrast, if its background is known', async () => {
    const text = (style: Record<string, unknown>) => (
      <p style={{ margin: 0, color: '#999', ...style }}>Low contrast</p>
    )
    expect(await rules(page(text({})))).toEqual(['low-contrast: div > p'])
    // 3:1 is enough for large text.
    expect(await rules(page(text({ fontSize: 24, color: '#888' })))).toEqual([])
    // The background of an ancestor, over the canvas of `<html>`.
    expect(
      await rules(
        <html style={{ background: '#eee' }}>
          <body style={{ margin: 0 }}>
            <p style={{ margin: 0, color: '#bbb' }}>Text</p>
          </body>
        </html>
      )
    ).toEqual(['low-contrast: html > body > p'])
    // Unknown: images, transparent images and other elements behind it.
    expect(
      await rules(
        page(text({}), { backgroundImage: 'linear-gradient(red, blue)' })
      )
    ).toEqual([])
    expect(await rules(page(text({}), { background: 'transparent' }))).toEqual(
      []
    )
    expect(
      await rules(
        page([
          <div
            key='behind'
            style={{
              position: 'absolute',
              inset: 0,
              background: 'black',
            }}
          />,
          text({}),
        ])
      )
    ).toEqual([])
  })

  it('should find text on top of other text', async () => {
    const label = (left: number, text: string) => (
      <div key={text} style={{ position: 'absolute', left, top: 20 }}>
        {text}
      </div>
    )
    expect(
      await rules(page([label(20, 'First'), label(30, 'Second')]))
    ).toEqual(['text-overlap: div > div[key=First]'])
  })

  it('should find content that is collapsed or outside of the image', async () => {
    expect(
      await rules(
        page([
          // Like Tailwind's `w-full` in `grid place-content-center`.
          <div
            key='grid'
            style={{ display: 'grid', placeContent: 'center', height: 40 }}
          >
            <svg viewBox='0 0 10 10' style={{ width: '100%' }}>
              <rect width='10' height='10' />
            </svg>
          </div>,
          <div key='far' style={{ position: 'absolute', left: 500, top: 0 }}>
            Far away
          </div>,
          // Empty elements are fine.
          <div key='spacer' style={{ height: 0 }} />,
        ])
      )
    ).toEqual([
      'offscreen: div > div[key=far]',
      'collapsed: div > div[key=grid] > svg',
    ])
  })

  it('should report invalid styles of elements instead of throwing', async () => {
    const report = await run(page(<div style={{ width: 'bogus(1px)' }}>A</div>))
    expect(report.problems).toMatchObject([
      {
        rule: 'invalid-style',
        severity: 'error',
        element: { path: 'div > div', text: 'A' },
      },
    ])
  })

  it('should not check text that is not visible', async () => {
    const srOnly = {
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
      whiteSpace: 'nowrap',
    } as const
    expect(
      await rules(
        page([
          <span key='sr' style={srOnly}>
            Text for screen readers
          </span>,
          <span key='transparent' style={{ opacity: 0, fontSize: 80 }}>
            Invisible and much too long
          </span>,
          // Transformed boxes aren't known.
          <span
            key='moved'
            style={{ transform: 'translateX(-500px)', whiteSpace: 'nowrap' }}
          >
            Moved
          </span>,
        ])
      )
    ).toEqual([])
  })

  it('should check images for their use with presets', async () => {
    const report = await run(
      page(<p style={{ margin: 0, fontSize: 16 }}>Small</p>),
      { checks: { preset: 'og' } }
    )
    expect(report.problems.map((p) => [p.rule, p.message])).toEqual([
      ['image-size', 'The image is 400×200, not 1200×630.'],
      ['small-text', 'The font size is 16px, smaller than 24px.'],
      ['outside-safe-area', 'The text is 38px inside the margin of 48px.'],
    ])
  })

  it('should change the severity of rules', async () => {
    const node = page(<p style={{ margin: 0, color: '#999' }}>Text</p>)
    const severity = async (rule: Rule, value: 'error' | 'off') =>
      (await run(node, { checks: { rules: { [rule]: value } } })).problems.map(
        (p) => p.severity
      )
    expect(await severity('low-contrast', 'error')).toEqual(['error'])
    expect(await severity('low-contrast', 'off')).toEqual([])
  })

  it('should report where elements are created with the JSX dev runtime', async () => {
    const source = { fileName: 'og.tsx', lineNumber: 12, columnNumber: 7 }
    const title = jsxDEV(
      'span',
      {
        style: { whiteSpace: 'nowrap', fontSize: 48 },
        children: 'Too long for the image',
      },
      undefined,
      false,
      source
    )
    // React keeps it as `_source`, which isn't enumerable.
    const reactTitle = { ...title, __source: undefined }
    Object.defineProperty(reactTitle, '_source', { value: source })
    for (const element of [title, reactTitle]) {
      const report = await run(page(element as any))
      expect(report.problems[0].element?.source).toBe('og.tsx:12:7')
      expect(String(report)).toContain(
        'div > span "Too long for the image" at og.tsx:12:7'
      )
    }
  })

  it('should describe the layout as text', async () => {
    const report = await run(
      page(
        <div className='card' style={{ display: 'flex', padding: 10 }}>
          <span>Title</span>
        </div>
      )
    )
    expect(report.outline()).toBe(
      [
        'div 0,0 400×200',
        '  div.card 10,10 380×39',
        '    span "Title" 20,20 31×19',
      ].join('\n')
    )
  })

  it('should throw an error that lists every problem with check()', async () => {
    const node = page([
      <span key='a' style={{ whiteSpace: 'nowrap', fontSize: 48 }}>
        A title that is far too long for this image
      </span>,
      <p key='b' style={{ margin: 0, color: '#999' }}>
        Low contrast
      </p>,
    ])
    const error = await check(node, { width: 400, height: 200, fonts }).catch(
      (e) => e
    )
    expect(error).toBeInstanceOf(CheckError)
    expect(error.report.problems.map((p) => p.rule)).toEqual([
      'text-clipped',
      'low-contrast',
    ])
    expect(error.message).toMatch(
      /^Satori found 1 error and 1 warning in the 400×200 image:\n\n✗ text-clipped: div > span\[key=a\] "A title that is far too long for this i…"\n {2}Up to [\d.]+px of the text is cut off by the edges of the image\.\n {2}Box: .+\n {2}Shorten the text.+\n\n! low-contrast: div > p\[key=b\] "Low contrast"/
    )
    // Warnings only fail with `strict`.
    const warnings = page(<p style={{ margin: 0, color: '#999' }}>Text</p>)
    await expect(
      check(warnings, { width: 400, height: 200, fonts })
    ).resolves.toMatchObject({ warnings: [{ rule: 'low-contrast' }] })
    await expect(
      check(warnings, { width: 400, height: 200, fonts, strict: true })
    ).rejects.toThrow(CheckError)
  })
})
