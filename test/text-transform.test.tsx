import { it, describe, expect } from 'vitest'

import { initFonts } from './utils.js'
import satori from '../src/index.js'
import {
  processTextTransform,
  updatePrecedingContext,
} from '../src/text/processor.js'

describe('textTransform', () => {
  let fonts
  initFonts((f) => (fonts = f))

  it('should put text in full-width forms', () => {
    expect(processTextTransform('Hello, World! 123', 'full-width')).toBe(
      'Ｈｅｌｌｏ，　Ｗｏｒｌｄ！　１２３'
    )
    // Halfwidth forms are replaced by their full-width forms, and the voiced
    // sound mark is a combining one.
    expect(processTextTransform('¥¯₩ ｱｶﾞﾊﾟｰ｡ ﾠﾡ', 'full-width')).toBe(
      '￥￣￦　アカ\u3099ハ\u309aー。　ㅤㄱ'
    )
    expect(processTextTransform('ＡＢ　漢字かな', 'full-width')).toBe(
      'ＡＢ　漢字かな'
    )
  })

  it('should make small kana full-size', () => {
    expect(
      processTextTransform(
        'ぁぃっゎァヵㇰㇿｧｯ\u{1b132}\u{1b167}',
        'full-size-kana'
      )
    ).toBe('あいつわアカクロｱﾂこン')
  })

  it('should combine keywords in order', () => {
    expect(processTextTransform('hello world', 'capitalize full-width')).toBe(
      'Ｈｅｌｌｏ　Ｗｏｒｌｄ'
    )
    expect(
      processTextTransform('abc ぁ', 'full-size-kana uppercase full-width')
    ).toBe('ＡＢＣ　あ')
  })

  it('should not capitalize the middle of a word split across inline elements', async () => {
    // The second span continues the word, so its first letter stays
    // lowercase, while the next word is still capitalized.
    expect(
      processTextTransform('lo world', 'capitalize', undefined, 'hel')
    ).toBe('lo World')
    expect(processTextTransform('spaper', 'capitalize', undefined, 'new')).toBe(
      'spaper'
    )
    // A split after whitespace starts a new word.
    expect(
      processTextTransform('world', 'capitalize', undefined, 'hello ')
    ).toBe('World')

    // Only a bounded context before a run is kept, however long the
    // preceding word is, and it still tells a continued word from a
    // new one, including across an apostrophe and combining marks.
    const longContext = updatePrecedingContext('', 'a'.repeat(1000) + 'hel')
    expect(longContext.length).toBeLessThanOrEqual(18)
    expect(
      processTextTransform('lo world', 'capitalize', undefined, longContext)
    ).toBe('lo World')
    expect(updatePrecedingContext(longContext, 'lo world ')).toBe('')
    // No-break spaces separate words too, including the narrow one,
    // which word segmentation does not break between letters.
    for (const separator of ['\u00a0', '\u202f']) {
      expect(updatePrecedingContext('', `hello${separator}`)).toBe('')
      expect(
        processTextTransform(
          'world',
          'capitalize',
          undefined,
          updatePrecedingContext('', `hello${separator}`)
        )
      ).toBe('World')
      expect(updatePrecedingContext('', `hello${separator}wor`)).toBe('wor')
      expect(
        processTextTransform(
          'ld',
          'capitalize',
          undefined,
          updatePrecedingContext('', `hello${separator}wor`)
        )
      ).toBe('ld')
      expect(
        processTextTransform(
          'lo world',
          'capitalize',
          undefined,
          updatePrecedingContext('', 'a'.repeat(1000) + separator + 'hel')
        )
      ).toBe('lo World')
    }
    expect(
      processTextTransform(
        't stop',
        'capitalize',
        undefined,
        updatePrecedingContext('', "don'" + '\u0301'.repeat(100))
      )
    ).toBe('t Stop')

    for (const [element, expected] of [
      [
        <div style={{ display: 'block', textTransform: 'capitalize' }}>
          <span>hel</span>
          <span>lo world</span>
        </div>,
        'HelloWorld',
      ],
      [
        <div style={{ display: 'block', textTransform: 'capitalize' }}>
          <span>hello </span>
          <span>world</span>
        </div>,
        'HelloWorld',
      ],
    ] as const) {
      const svg = await satori(element, {
        width: 200,
        height: 50,
        fonts,
        embedFont: false,
      })
      expect(svg.replace(/<[^>]*>/g, '')).toContain(expected)
    }
  })

  it('should transform text with and without inline elements', async () => {
    for (const element of [
      <div style={{ textTransform: 'full-width' }}>ab 12</div>,
      <div style={{ textTransform: 'full-width' }}>
        ab <span>12</span>
      </div>,
    ]) {
      const svg = await satori(element, {
        width: 200,
        height: 50,
        fonts,
        embedFont: false,
      })
      expect(svg.replace(/<[^>]*>/g, '')).toContain('ａｂ')
      expect(svg.replace(/<[^>]*>/g, '')).toContain('１２')
    }
  })
})
