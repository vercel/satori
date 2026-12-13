import { it, describe, expect } from 'vitest'
import { initFonts, toImage } from './utils.js'
import satori from '../src/index.js'

const circle =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#eee"/></svg>'
  )

describe('filter', () => {
  let fonts
  initFonts((f) => (fonts = f))

  const frame = (children) => (
    <div
      style={{
        display: 'flex',
        width: 160,
        height: 100,
        background: '#111',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </div>
  )

  it('should not clip the filter of images to the image', async () => {
    const svg = await satori(
      frame(
        <>
          <img
            src={circle}
            width={40}
            height={40}
            style={{ filter: 'drop-shadow(0 0 8px white)', marginRight: 20 }}
          />
          <svg
            width='40'
            height='40'
            viewBox='0 0 40 40'
            style={{ filter: 'drop-shadow(0 0 8px white)' }}
          >
            <circle cx='20' cy='20' r='20' fill='#eee' />
          </svg>
        </>
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should blur rounded images beyond their corners', async () => {
    const svg = await satori(
      frame(
        <img
          src={circle}
          width={40}
          height={40}
          style={{ filter: 'blur(4px)', borderRadius: 8, objectFit: 'cover' }}
        />
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should blur the content of an element after its overflow clip', async () => {
    const svg = await satori(
      frame(
        <div
          style={{
            display: 'flex',
            position: 'relative',
            width: 80,
            height: 50,
            background: '#eee',
            overflow: 'hidden',
            filter: 'blur(4px)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: -10,
              top: -10,
              width: 50,
              height: 30,
              background: '#f60',
            }}
          />
        </div>
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should clip the filtered element with its clip path', async () => {
    const svg = await satori(
      frame(
        <div
          style={{
            display: 'flex',
            position: 'relative',
            width: 80,
            height: 50,
            background: '#eee',
            clipPath: 'inset(0 round 10px)',
            filter: 'blur(4px)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: -10,
              top: -10,
              width: 50,
              height: 30,
              background: '#f60',
            }}
          />
        </div>
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should blur text with background-clip: text', async () => {
    const svg = await satori(
      frame(
        <div
          style={{
            fontSize: 40,
            backgroundImage: 'linear-gradient(90deg, #f60, #0af)',
            backgroundClip: 'text',
            color: 'transparent',
            filter: 'blur(2px)',
          }}
        >
          Blur
        </div>
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should filter an element and its descendants as a group', async () => {
    const svg = await satori(
      frame(
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            color: '#fff',
            fontSize: 20,
            filter: 'grayscale(1) drop-shadow(4px 4px 0 #f60)',
          }}
        >
          <span>Parent</span>
          <span style={{ background: '#0af', marginTop: -6 }}>child</span>
        </div>
      ),
      { width: 160, height: 100, fonts }
    )
    // The child overlaps the parent's text, so the shadow is only cast by
    // the outline of both together.
    expect(svg.match(/<filter /g)).toHaveLength(1)
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  it('should apply chained filters in order', async () => {
    const box = (filter: string) => (
      <div
        style={{
          width: 30,
          height: 30,
          margin: 6,
          background: '#f60',
          filter,
        }}
      />
    )
    const svg = await satori(
      frame(
        <>
          {box('blur(2px) drop-shadow(0 0 4px #0af)')}
          {box('drop-shadow(4px 4px 0 #0af) blur(2px)')}
          {box('hue-rotate(180deg) opacity(50%)')}
        </>
      ),
      { width: 160, height: 100, fonts }
    )
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })

  describe('url()', () => {
    // Paints everything red, keeping the alpha.
    const definitions = (style = {}) => (
      <svg
        width={0}
        height={0}
        viewBox='0 0 1 1'
        style={{ position: 'absolute', ...style }}
      >
        <defs>
          <filter id='red' colorInterpolationFilters='sRGB'>
            <feColorMatrix
              type='matrix'
              values='0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'
            />
          </filter>
        </defs>
      </svg>
    )
    const render = async (
      box: Record<string, string | number>,
      svgStyle = {},
      errors?: string[]
    ) => {
      const svg = await satori(
        <div style={{ display: 'flex', width: 40, height: 40 }}>
          {definitions(svgStyle)}
          <div style={{ width: 20, height: 20, ...box }} />
        </div>,
        {
          width: 40,
          height: 40,
          fonts,
          onStyleError: errors
            ? (error) => errors.push(error.message)
            : undefined,
        }
      )
      return { svg, image: await toImage(svg, 40) }
    }

    it('should apply SVG filters of the document', async () => {
      const red = (await render({ background: 'red' })).image
      expect(
        (await render({ background: 'black', filter: 'url(#red)' })).image
      ).toEqual(red)
      // Like in browsers, filters of hidden SVGs can be referenced.
      expect(
        (
          await render(
            { background: 'black', filter: 'url("#red")' },
            { display: 'none' }
          )
        ).image
      ).toEqual(red)
    })

    it('should draw the gooey effect', async () => {
      const dot = (left: number) => (
        <div
          style={{
            position: 'absolute',
            top: 15,
            left,
            width: 50,
            height: 50,
            borderRadius: 25,
            background: '#e11',
          }}
        />
      )
      const svg = await satori(
        <div style={{ display: 'flex', width: 200, height: 80 }}>
          <svg
            width={0}
            height={0}
            viewBox='0 0 1 1'
            style={{ position: 'absolute' }}
          >
            <defs>
              <filter id='goo'>
                <feGaussianBlur
                  in='SourceGraphic'
                  stdDeviation='10'
                  result='blur'
                />
                <feColorMatrix
                  in='blur'
                  mode='matrix'
                  values='1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 19 -9'
                  result='goo'
                />
                <feComposite in='SourceGraphic' in2='goo' operator='atop' />
              </filter>
            </defs>
          </svg>
          <div
            style={{
              display: 'flex',
              width: 200,
              height: 80,
              position: 'relative',
              filter: 'url(#goo)',
            }}
          >
            {dot(45)}
            {dot(105)}
          </div>
        </div>,
        { width: 200, height: 80, fonts }
      )
      expect(await toImage(svg, 200)).toMatchImageSnapshot()
    })

    it('should apply filters in order', async () => {
      const { svg } = await render({
        background: 'black',
        filter: 'url(#red) opacity(0.5)',
      })
      // The SVG filter is applied first, inside of the other one.
      expect(svg).toMatch(
        /<g filter="url\(#satori_f-id-1-1\)"><filter id="satori_f-id-1"/
      )
    })

    it('should ignore the filters with a missing reference', async () => {
      const { svg, image } = await render({
        background: 'black',
        filter: 'url(#missing) blur(4px)',
      })
      expect(svg).not.toContain('filter=')
      expect(image).toEqual((await render({ background: 'black' })).image)
    })

    it('should report references to other documents', async () => {
      const errors: string[] = []
      await render({ filter: 'url(filters.svg#red)' }, {}, errors)
      await render({ backdropFilter: 'url(#red)' }, {}, errors)
      expect(errors).toEqual([
        'Unsupported `url()` in `filter`, only references to SVG filters of the document, e.g. `url(#filter)`, are supported.\n  in CSS rule `filter: url(filters.svg#red)`.',
        'Unsupported `url()` in `backdropFilter`.\n  in CSS rule `backdropFilter: url(#red)`.',
      ])
    })
  })

  it("should clip a filtered element by its ancestors' overflow after filtering", async () => {
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          width: 160,
          height: 100,
          background: '#000',
        }}
      >
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 20,
            top: 20,
            width: 120,
            height: 60,
            overflow: 'hidden',
            background: '#333',
          }}
        >
          <div
            style={{
              width: 160,
              height: 30,
              marginTop: 15,
              background: '#fff',
              filter: '--satori-chromatic-aberration(6px)',
            }}
          />
        </div>
      </div>,
      { width: 160, height: 100, fonts }
    )
    // The filter group is inside the clip, not clipped before filtering.
    expect(svg).toMatch(
      /<g clip-path="url\(#satori_cp-[^"]+\)"[^>]*>(?:(?!<\/g>)[\s\S])*<g filter="/
    )
    expect(svg).not.toMatch(/<g filter="[^"]*" clip-path/)
    expect(await toImage(svg, 160)).toMatchImageSnapshot()
  })
})
