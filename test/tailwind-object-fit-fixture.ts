import satori, { type SatoriOptions } from '../src/index.js'

const fixture =
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40">' +
  '<path fill="red" d="M0 0h30v40H0z"/>' +
  '<path fill="blue" d="M30 0h50v40H30z"/></svg>'
const src =
  'data:image/svg+xml;base64,' + Buffer.from(fixture).toString('base64')

export const coverGeometry = [-60, 0, 240, 120]
export const containGeometry = [0, 30, 120, 60]

export async function renderFitGeometry(
  fonts: SatoriOptions['fonts'],
  {
    tw,
    objectFit,
    tailwindConfig,
  }: {
    tw?: string
    objectFit?: 'cover' | 'contain'
    tailwindConfig?: SatoriOptions['tailwindConfig']
  }
) {
  const svg = await satori(
    {
      type: 'img',
      props: {
        src,
        tw,
        style: {
          display: 'block',
          width: 120,
          height: 120,
          boxSizing: 'border-box',
          borderWidth: 0,
          borderStyle: 'solid',
          ...(objectFit ? { objectFit } : {}),
        },
      },
    },
    { width: 120, height: 120, fonts, tailwindConfig }
  )

  const image = svg.match(/<image\b[^>]*>/)?.[0]
  if (!image) throw new Error('Expected an SVG image')

  return ['x', 'y', 'width', 'height'].map((attribute) => {
    const value = image.match(new RegExp('\\s' + attribute + '="([^"]+)"'))?.[1]
    if (value === undefined) throw new Error('Missing image ' + attribute)
    return Number(value)
  })
}
