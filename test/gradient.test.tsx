import { it, describe, expect } from 'vitest'

import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

describe('Gradient', () => {
  let fonts
  initFonts((f) => (fonts = f))

  describe('linear-gradient', () => {
    it('should support linear-gradient', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'linear-gradient(to right, red, blue)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(svg).not.toContain('<pattern')
      const id = svg.match(/<linearGradient id="([^"]+)"/)?.[1]
      expect(svg).toContain(`fill="url(#${id})"`)
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('keeps the pattern for a shifted or tiled gradient', async () => {
      for (const style of [
        { backgroundPosition: '10px 0' },
        { backgroundSize: '50px 50px' },
      ]) {
        const svg = await satori(
          <div
            style={{
              ...style,
              width: 100,
              height: 100,
              backgroundImage: 'linear-gradient(to right, red, blue)',
            }}
          />,
          { width: 100, height: 100, fonts }
        )
        expect(svg).toContain('<pattern')
      }
    })

    it('should support repeating linear-gradient', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'linear-gradient(45deg, white, blue)',
            backgroundSize: '50px 50px',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support linear-gradient with transparency', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'green',
            backgroundImage: 'linear-gradient(45deg, rgba(255, 0, 0, 0), blue)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support linear-gradient with omitted orientation', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'green',
            backgroundImage: 'linear-gradient(red, blue)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support using background instead of backgroundImage', async () => {
      const svg = await satori(
        <div
          style={{
            background: 'linear-gradient(to right, red, black)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support multiple direction keywords', async () => {
      const svg = await satori(
        <div
          style={{
            background: 'linear-gradient(to right top, red, blue)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support other degree unit', async () => {
      const svgs = await Promise.all(
        [
          'linear-gradient(0.5turn, red, blue)',
          `linear-gradient(${Math.PI}rad, red, blue)`,
          `linear-gradient(200grad, red, blue)`,
        ].map((background) =>
          satori(
            <div
              style={{
                background,
                height: '100%',
                width: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )

      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })
  })

  describe('radial-gradient', () => {
    it('should support radial-gradient', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'radial-gradient(circle at 25px 25px, blue, red)',
            backgroundSize: '100px 100px',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should make sense if x of y is zero', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'radial-gradient(circle at 0px 0%, blue, red)',
            backgroundSize: '100px 100px',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support radial-gradient with unspecified <ending-shape>', async () => {
      const svg = await satori(
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              backgroundColor: 'rgb(225, 168, 211)',
              height: '100%',
              width: '100%',
              backgroundImage:
                'radial-gradient(at 3% 42%, rgb(228, 105, 236) 0px, transparent 50%)',
            }}
          ></div>
        </div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support default value', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'radial-gradient(blue, red)',
            backgroundSize: '100px 100px',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support releative unit', async () => {
      const svgs = await Promise.all(
        [
          'radial-gradient(ellipse at 1em 25px,blue, red)',
          'radial-gradient(circle at 1rem 25px,blue, red)',
          'radial-gradient(circle at 2vw 25px,blue, red)',
          'radial-gradient(circle at 1vh 50%,blue, red)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                backgroundSize: '100px 100px',
                height: '100%',
                width: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )
      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })

    it('should support rg-size with rg-extent-keyword', async () => {
      const svgs = await Promise.all(
        [
          'radial-gradient(closest-corner at 50% 50%, yellow, green)',
          'radial-gradient(farthest-side at left bottom, red, yellow 50px, green)',
          'radial-gradient(closest-side at 20px 30px, red, yellow, green)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                backgroundSize: '100px 100px',
                height: '100%',
                width: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )

      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })

    it('should support explicitly setting rg-size', async () => {
      const svgs = await Promise.all(
        [
          'radial-gradient(20% 20% at top left, yellow, blue)',
          'radial-gradient(30px at top left, yellow, blue)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                backgroundSize: '100px 100px',
                height: '100%',
                width: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )

      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })
  })

  it('should support advanced usage', async () => {
    const svg = await satori(
      <div
        style={{
          backgroundColor: 'yellow',
          backgroundImage:
            'radial-gradient(circle at 45px 45px, red, transparent 40%), radial-gradient(circle at 5px 5px, blue, transparent 40%)',
          backgroundSize: '50px 50px',
          backgroundRepeat: 'repeat-y',
          height: '100%',
          width: '100%',
        }}
      ></div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should resolve gradient layers in the correct order', async () => {
    const svg = await satori(
      <div
        style={{
          backgroundColor: 'yellow',
          backgroundImage:
            'radial-gradient(circle at 45px 45px, red, red 60%, transparent 60%), radial-gradient(circle at 5px 5px, blue, blue 60%, transparent 60%)',
          backgroundSize: '50px 50px',
          backgroundRepeat: 'repeat-y',
          height: '100%',
          width: '100%',
        }}
      ></div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should render gradient patterns in the correct object space', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '50%',
            height: '50%',
            backgroundImage: 'linear-gradient(to bottom, red, blue)',
          }}
        ></div>
      </div>,
      {
        width: 100,
        height: 100,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should calculate the gradient angle and length correctly', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          backgroundColor: 'blue',
          backgroundImage:
            'linear-gradient(-15deg, green 20px, transparent 10px), linear-gradient(to top, red 10px, transparent 10px), linear-gradient(to left, red 10px, transparent 10px), linear-gradient(470deg, orange 10px, transparent 10px), linear-gradient(-470deg, black 30px, transparent 10px)',
        }}
      ></div>,
      {
        width: 300,
        height: 100,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should calculate the gradient angle and length correctly with offset', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          backgroundColor: 'blue',
          backgroundImage:
            'linear-gradient(-15deg, green 20px, transparent 10px), linear-gradient(to top, red 10px, transparent 10px), linear-gradient(to left, red 10px, transparent 10px), linear-gradient(470deg, orange 10px, transparent 10px), linear-gradient(-470deg, black 30px, transparent 10px)',
          backgroundSize: '100px 50px',
          backgroundPosition: '25px 25px',
        }}
      ></div>,
      {
        width: 200,
        height: 300,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should be able to render grid backgrounds', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          textAlign: 'center',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          flexWrap: 'nowrap',
          backgroundColor: 'white',
          backgroundImage:
            'linear-gradient(#222222 1px , transparent 1px ),linear-gradient(to right, #222222 1px , transparent 1px )',
          backgroundSize: '100px 100px',
        }}
      ></div>,
      {
        width: 300,
        height: 300,
        fonts,
      }
    )
    expect(await toImage(svg, 300)).toMatchImageSnapshot()
  })

  describe('repeating-linear-gradient', async () => {
    it('should support repeating-linear-gradient', async () => {
      const svgs = await Promise.all(
        [
          'repeating-linear-gradient(to right, red, blue 50%)',
          'repeating-linear-gradient(to right top, red, blue 30%)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                width: '100%',
                height: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )
      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })

    it('should support degree', async () => {
      const svgs = await Promise.all(
        [
          'repeating-linear-gradient(30deg, red, blue 50%)',
          'repeating-linear-gradient(150deg, red, blue 30%)',
          'repeating-linear-gradient(-15deg, red, blue 30%)',
          'repeating-linear-gradient(210deg, red, blue 30%)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                width: '100%',
                height: '100%',
              }}
            ></div>,
            {
              width: 200,
              height: 100,
              fonts,
            }
          )
        )
      )

      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })

    it('should support background-size and background-repeat', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage: 'repeating-linear-gradient(30deg, red, blue 30%)',
            backgroundSize: '50px 25px',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 200,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should support multiple repeating-linear-gradient', async () => {
      const svg = await satori(
        <div
          style={{
            backgroundColor: 'white',
            backgroundImage:
              'repeating-linear-gradient(rgba(77, 159, 12, .1), #4d9f0c 40px), repeating-linear-gradient(0.25turn, rgba(63, 135, 166, .3), #3f87a6 20px)',
            height: '100%',
            width: '100%',
          }}
        ></div>,
        {
          width: 200,
          height: 100,
          fonts,
        }
      )
      expect(await toImage(svg, 100)).toMatchImageSnapshot()
    })

    it('should compute correct cycle', async () => {
      const svgs = await Promise.all(
        [
          `repeating-linear-gradient(45deg, #606dbc, #606dbc 5px, #465298 5px, #465298 10px)`,
          `repeating-linear-gradient(45deg, #606dbc, #606dbc 5px, #465298 5px, #465298 10%)`,
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                width: '100px',
                height: '100px',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )
      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })
  })

  describe('repeating-radial-gradient', async () => {
    it('should support repeating-radial-gradient', async () => {
      const svgs = await Promise.all(
        [
          'repeating-radial-gradient(circle, red, blue 20%)',
          'repeating-radial-gradient(circle 5px at 20% 20%, blue, blue 10px, red 10px,red 20px)',
          'repeating-radial-gradient(circle closest-corner at 10% 10%,red,black 5%,blue 5%,green 10%)',
          'repeating-radial-gradient(ellipse 10% 10% at 10% 10%, #e66465, #9198e5 10%)',
          'repeating-radial-gradient(ellipse closest-corner at 10% 10%, #e66465, #9198e5 10%)',
          'repeating-radial-gradient(ellipse 20% 10% at 20% 20%, blue, blue 10px, red 10px,red 20px)',
        ].map((backgroundImage) =>
          satori(
            <div
              style={{
                backgroundColor: 'white',
                backgroundImage,
                width: '100%',
                height: '100%',
              }}
            ></div>,
            {
              width: 100,
              height: 100,
              fonts,
            }
          )
        )
      )
      for (const svg of svgs) {
        expect(await toImage(svg, 100)).toMatchImageSnapshot()
      }
    })
  })

  it('should support gradient with color background', async () => {
    const svg = await satori(
      <div
        style={{
          height: '100%',
          width: '100%',
          background: 'linear-gradient(90deg, #fff 0%, #50ff5050 50%), #fff',
        }}
      ></div>,
      {
        width: 300,
        height: 100,
        fonts,
      }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should support color stops with two positions', async () => {
    const svg = await satori(
      <div style={{ display: 'flex', flexWrap: 'wrap', width: 100 }}>
        <div
          style={{
            width: 50,
            height: 50,
            backgroundImage:
              'linear-gradient(90deg, red 0 30%, blue 30% 60%, green 60%)',
          }}
        />
        <div
          style={{
            width: 50,
            height: 50,
            backgroundImage:
              'repeating-linear-gradient(45deg, #ccc 0 5px, #fff 5px 10px)',
          }}
        />
        <div
          style={{
            width: 50,
            height: 50,
            backgroundImage:
              'repeating-radial-gradient(circle, #ccc 0 5px, #fff 5px 10px)',
          }}
        />
        <div
          style={{
            width: 50,
            height: 50,
            backgroundImage:
              'radial-gradient(rgb(255, 0, 0) 0 20%, rgba(0, 0, 255, 0.5) 20% 50%, transparent 50%)',
          }}
        />
      </div>,
      { width: 100, height: 100, fonts }
    )
    expect(await toImage(svg, 100)).toMatchImageSnapshot()
  })

  it('should support conic gradients', async () => {
    const box = (style) => (
      <div style={{ width: 70, height: 70, margin: 4, ...style }} />
    )
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          width: 240,
          height: 160,
          background: '#fff',
        }}
      >
        {box({
          backgroundImage:
            'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
          borderRadius: 35,
        })}
        {box({
          backgroundImage: 'conic-gradient(from 45deg at 30% 40%, #f60, #0af)',
        })}
        {box({
          backgroundImage: 'repeating-conic-gradient(#999 0 25%, #fff 0 50%)',
          backgroundSize: '20px 20px',
        })}
        {box({
          background: 'conic-gradient(rgba(255,0,0,1), rgba(0,0,255,0)), #fc0',
        })}
        {box({ backgroundImage: 'conic-gradient(red, 20%, blue)' })}
        {box({
          background: '#0af',
          maskImage: 'conic-gradient(black, transparent)',
        })}
      </div>,
      { width: 240, height: 160, fonts }
    )
    expect(await toImage(svg, 240)).toMatchImageSnapshot()
  })

  it('should show the background through transparent stops of radial gradients', async () => {
    const gradients = [
      'radial-gradient(circle, transparent 45%, black 46%)',
      'radial-gradient(closest-side, #f00, #00f)',
      'radial-gradient(circle closest-side at 30% 40%, #ff0, #0a0 60%, #00f)',
      'radial-gradient(ellipse farthest-corner at 20% 80%, #fff, transparent 50%, #000)',
      'radial-gradient(30px 15px at 50% 50%, #f0f, #0ff)',
      'radial-gradient(circle at 100% 0, rgba(255,0,0,0.5), rgba(0,0,255,0.8) 70%)',
      'radial-gradient(0 0 at 50% 50%, red, blue)',
      'radial-gradient(farthest-side at 0 50%, transparent 30%, #333 31%, #333 50%, transparent 51%)',
      'repeating-radial-gradient(circle, #f00 0 6px, transparent 6px 12px)',
      'radial-gradient(circle 15px, #000, #fff), linear-gradient(red, blue)',
    ]
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: 8,
          width: '100%',
          height: '100%',
          background: '#eee',
        }}
      >
        {gradients.map((backgroundImage) => (
          <div
            style={{
              width: 52,
              height: 60,
              backgroundColor: '#fc0',
              backgroundImage,
            }}
          />
        ))}
        <div
          style={{
            width: 52,
            height: 60,
            background: 'conic-gradient(#22c55e 0 70%, #e2e8f0 0)',
            maskImage: 'radial-gradient(circle, transparent 45%, black 46%)',
          }}
        />
      </div>,
      { width: 260, height: 220, fonts }
    )
    expect(await toImage(svg, 260)).toMatchImageSnapshot()
  })

  it('should support math functions in the positions of color stops', async () => {
    const render = (style: Record<string, string>) =>
      satori(
        <div style={{ display: 'flex', width: 100, height: 100, ...style }} />,
        {
          width: 100,
          height: 100,
          fonts,
        }
      )
    expect(
      await render({
        backgroundImage:
          'linear-gradient(to right, red calc(50% - 10px), blue max(60px, 10%))',
      })
    ).toBe(
      await render({
        backgroundImage: 'linear-gradient(to right, red 40px, blue 60px)',
      })
    )
    expect(
      await render({
        backgroundImage: 'radial-gradient(red calc(10% + 5px), blue)',
      })
    ).toBe(await render({ backgroundImage: 'radial-gradient(red 15px, blue)' }))
    expect(
      await render({
        backgroundColor: 'red',
        maskImage:
          'linear-gradient(to right, transparent, black 24px, black calc(100% - 20%), transparent)',
      })
    ).toBe(
      await render({
        backgroundColor: 'red',
        maskImage:
          'linear-gradient(to right, transparent, black 24px, black 80%, transparent)',
      })
    )
  })
})
