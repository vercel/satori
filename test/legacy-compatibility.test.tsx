import { it, describe, expect } from 'vitest'
import type { ReactNode } from 'react'

import { initFonts, toImage } from './utils.js'
import satori, { type LegacyCompatibilityOptions } from '../src/index.js'

const image =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#e33"/></svg>'
  )

describe('legacyCompatibility', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const render = async (
    element: ReactNode,
    legacyCompatibility?: LegacyCompatibilityOptions
  ) =>
    toImage(
      await satori(element, {
        width: 200,
        height: 100,
        fonts,
        legacyCompatibility,
      }),
      200
    )

  /** The border boxes of the elements with a `key`. */
  const boxes = async (
    element: ReactNode,
    legacyCompatibility?: LegacyCompatibilityOptions
  ) => {
    const result: Record<string, number[]> = {}
    await satori(element, {
      width: 200,
      height: 100,
      fonts,
      legacyCompatibility,
      onNodeDetected: (node) => {
        if (node.key !== undefined) {
          result[node.key] = [node.left, node.top, node.width, node.height]
        }
      },
    })
    return result
  }

  it('should lay out elements as flex containers with display: flex', async () => {
    const tree = (display?: string) => (
      <div
        style={{ display, width: 200, height: 100, flexDirection: 'column' }}
      >
        <div
          style={{
            display: display ?? 'block',
            height: 50,
            alignItems: 'center',
            justifyContent: 'center',
            background: 'gold',
          }}
        >
          Centered
        </div>
        <span style={{ display, gap: 10 }}>
          <b style={{ display }}>a</b>
          <i style={{ display }}>b</i>
        </span>
      </div>
    )
    expect(await render(tree(), { display: 'flex' })).toEqual(
      await render(tree('flex'))
    )
  })

  it('should clamp lines in flex containers with display: flex', async () => {
    const text =
      'A long title that wraps onto more lines than the clamp allows here'
    const box = {
      width: 120,
      height: 100,
      alignItems: 'center',
      lineHeight: '20px',
      background: 'gold',
    } as const
    // Both are flex containers whose text is clamped, and centered.
    const block = await render(
      <div style={{ ...box, display: 'block', lineClamp: 2 }}>{text}</div>,
      { display: 'flex' }
    )
    const webkitBox = await render(
      <div
        style={{
          ...box,
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: 2,
          textOverflow: 'ellipsis',
        }}
      >
        {text}
      </div>,
      { display: 'flex' }
    )
    expect(block).toEqual(webkitBox)
    expect(block).not.toEqual(
      await render(<div style={{ ...box, display: 'flex' }}>{text}</div>, {
        display: 'flex',
      })
    )
  })

  it('should size the top-level element to its content with display: flex', async () => {
    const tree = (
      <div key='root' style={{ display: 'flex', padding: 10 }}>
        Hi
      </div>
    )
    const { root: modern } = await boxes(tree)
    const { root: legacy } = await boxes(tree, { display: 'flex' })
    expect(modern[2]).toBe(200)
    expect(legacy[2]).toBeLessThan(100)
    expect(legacy[3]).toBe(modern[3])
  })

  it('should compute the em margins of presets with their own font size with display: flex', async () => {
    const tree = (
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 20 }}>
        <h1 key='h1' style={{ fontSize: 48 }}>
          Title
        </h1>
      </div>
    )
    // 0.67em of the preset's 2em.
    expect((await boxes(tree, { display: 'flex' })).h1[1]).toBeCloseTo(26.8, 0)
  })

  it('should default to border-box with boxSizing: border-box', async () => {
    const tree = (boxSizing?: 'border-box') => (
      <div
        style={{
          display: 'flex',
          width: 200,
          height: 100,
          padding: 10,
          gap: 10,
          boxSizing,
        }}
      >
        <div
          style={{
            width: 60,
            height: 40,
            padding: 10,
            border: '5px solid black',
            boxSizing,
          }}
        />
        <img
          src={image}
          width={60}
          style={{ padding: 6, border: '2px solid black', boxSizing }}
        />
      </div>
    )
    expect(await render(tree(), { boxSizing: 'border-box' })).toEqual(
      await render(tree('border-box'))
    )
  })

  it('should default to position: relative with position: relative', async () => {
    const tree = (
      <div style={{ display: 'flex', width: 200, height: 100 }}>
        <div
          style={{
            display: 'flex',
            marginLeft: 50,
            marginTop: 30,
            width: 100,
            height: 50,
          }}
        >
          <div
            key='child'
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              width: 20,
              height: 20,
            }}
          />
        </div>
      </div>
    )
    expect((await boxes(tree)).child.slice(0, 2)).toEqual([10, 10])
    expect(
      (await boxes(tree, { position: 'relative' })).child.slice(0, 2)
    ).toEqual([60, 40])
  })

  it('should draw borders without a style with borderStyle: solid', async () => {
    const tree = (borderStyle?: 'solid') => (
      <div
        style={{
          display: 'flex',
          width: 200,
          height: 100,
          padding: 10,
          gap: 10,
        }}
      >
        <div
          style={{
            width: 50,
            height: 50,
            borderWidth: 4,
            borderColor: 'red',
            borderStyle,
          }}
        />
        <div
          style={{ width: 50, height: 50, border: '4px blue', borderStyle }}
        />
        <div
          style={{
            width: 50,
            height: 50,
            background: 'green',
            borderStyle: borderStyle && 'none',
          }}
        />
      </div>
    )
    expect(await render(tree(), { borderStyle: 'solid' })).toEqual(
      await render(tree('solid'))
    )
  })

  it('should use the flex defaults of Yoga', async () => {
    const tree = (explicit: boolean) => (
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          width: 200,
          height: 100,
          alignContent: explicit ? 'flex-start' : undefined,
        }}
      >
        {['red', 'green', 'blue'].map((color) => (
          <div
            key={color}
            style={{
              display: 'flex',
              width: 120,
              height: 20,
              background: color,
              flexShrink: explicit ? 0 : undefined,
            }}
          />
        ))}
      </div>
    )
    expect(
      await render(tree(false), { flexShrink: 0, alignContent: 'flex-start' })
    ).toEqual(await render(tree(true)))

    const shrinking = (
      <div style={{ display: 'flex', width: 100 }}>
        <div key='item' style={{ display: 'flex' }}>
          <div style={{ width: 300, height: 10, flexShrink: 0 }} />
        </div>
      </div>
    )
    expect((await boxes(shrinking)).item[2]).toBe(300)
    expect((await boxes(shrinking, { minSize: 0 })).item[2]).toBe(100)
  })

  it('should size and stretch SVGs like Satori 0.29', async () => {
    const tree = (
      <div style={{ display: 'flex', width: 200 }}>
        <svg key='svg' viewBox='0 0 24 12' preserveAspectRatio='xMidYMid meet'>
          <rect width='24' height='12' fill='red' />
        </svg>
      </div>
    )
    expect((await boxes(tree)).svg.slice(2)).toEqual([200, 100])
    expect((await boxes(tree, { svgSize: 'viewBox' })).svg.slice(2)).toEqual([
      24, 12,
    ])

    const svg = (legacyCompatibility?: LegacyCompatibilityOptions) =>
      satori(tree, { width: 200, height: 100, fonts, legacyCompatibility })
    expect(await svg()).toContain('preserveAspectRatio="xMidYMid meet"')
    expect(await svg({ svgAspectRatio: 'stretch' })).toContain(
      'preserveAspectRatio="none"'
    )
  })
})
