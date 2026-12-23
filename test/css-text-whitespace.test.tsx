import { describe, expect, it } from 'vitest'
import { preprocess } from '../src/text/processor.js'

describe('css-text-3 white space', () => {
  it('collapses IFC edge spaces on a block', () => {
    const { processedContent } = preprocess('  hi  ', { whiteSpace: 'normal' })
    expect(processedContent).toBe('hi')
  })

  it('keeps edge spaces when the text is a flex item', () => {
    const { processedContent } = preprocess(
      '  hi  ',
      { whiteSpace: 'normal' },
      undefined,
      true
    )
    expect(processedContent).toBe(' hi ')
  })
})
