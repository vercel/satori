import { describe, expect, it } from 'vitest'
import { unzlibSync } from 'fflate'
import satori from '../src/index.js'
import { lastDisplayList } from '../src/satori.js'
import { paginate, writePdf } from '../src/pdf.js'
import { initFonts } from './utils.js'

const image =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg=='

const phrase = 'Hello! 你好! 안녕! こんにちは! Χαίρετε! Hallå!'

function overlayHex(s: string) {
  let h = ''
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h += (c >> 8).toString(16).padStart(2, '0')
    h += (c & 255).toString(16).padStart(2, '0')
  }
  return h
}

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

describe('text copy', () => {
  let fonts
  initFonts((f) => {
    fonts = f
  })

  it('records Unicode and emoji on the display list', async () => {
    await satori(<div style={{ fontSize: 16 }}>Hi 👋 {phrase}</div>, {
      width: 400,
      height: 80,
      fonts,
      graphemeImages: { '👋': image },
    })
    const str = (lastDisplayList?.ops || [])
      .filter((o): o is Extract<typeof o, { t: 'text' }> => o.t === 'text')
      .map((o) => o.str)
      .join('')
    expect(str).toContain('Hi')
    expect(str).toContain('👋')
    expect(str).toContain('你好')
    expect(str).toContain('안녕')
    expect(str).toContain('こんにちは')
    expect(str).toContain('Χαίρετε')
    expect(str).toContain('Hallå')
  })

  it('puts Unicode and emoji in the PDF search overlay', async () => {
    const { pages } = await paginate(
      <div style={{ fontSize: 16 }}>Hi 👋 {phrase}</div>,
      {
        fonts,
        page: { size: [400, 80], margin: 0 },
        width: 400,
        graphemeImages: { '👋': image },
      }
    )
    expect(pages[0].textRuns?.map((r) => r.str).join('')).toContain(phrase)
    const bytes = await writePdf({
      pages,
      ua: false,
      image: { compress: false },
    })
    const body = decode(bytes).toLowerCase()
    expect(decode(bytes)).toContain('/Encoding /Identity-H')
    expect(decode(bytes)).not.toContain('WinAnsiEncoding')
    for (const piece of [
      '你',
      '好',
      '안',
      '녕',
      'こ',
      'ん',
      'に',
      'ち',
      'は',
      'å',
      '👋',
    ]) {
      expect(body).toContain(overlayHex(piece))
    }
  })
})
