/**
 * Plain-text versions of the playground for agents: `/llms.txt`,
 * `/llms-full.txt`, `/examples/<id>.md` and `/spec.md`. Served by the API
 * routes in `pages/api/agents/`, see the rewrites in `next.config.mjs`.
 */

import type { NextApiRequest, NextApiResponse } from 'next'
import packageJson from 'satori/package.json'

import categories, {
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  examples,
  findExample,
} from '../examples'
import { specMarkdown } from './spec-markdown'

type Example = typeof examples[number]

const README = 'https://raw.githubusercontent.com/vercel/satori/main/README.md'

/** The origin the request was made to, for absolute links. */
export function originOf(req: NextApiRequest) {
  const host =
    (req.headers['x-forwarded-host'] as string) ||
    req.headers.host ||
    'og-playground.vercel.app'
  const proto =
    (req.headers['x-forwarded-proto'] as string) ||
    (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto.split(',')[0]}://${host.split(',')[0]}`
}

export function send(
  res: NextApiResponse,
  body: string,
  type = 'text/markdown'
) {
  res.setHeader('Content-Type', `${type}; charset=utf-8`)
  res.setHeader(
    'Cache-Control',
    'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800'
  )
  res.setHeader('Vary', 'Accept')
  res.status(200).send(body)
}

const intro = (origin: string) => `# Satori

> Satori turns JSX, HTML and CSS into SVG. This playground at ${origin} has ${examples.length} live, editable examples, each also available as Markdown with its full source.

Satori ${packageJson.version}. Things to know when writing JSX for it:

- Render with \`await satori(element, { width, height, fonts })\`. Satori draws only with the fonts you pass as \`{ name, data, weight, style }\`, in TTF, OTF or WOFF. \`loadAdditionalAsset\` loads fonts for other scripts and emoji on demand.
- Style with the \`style\` prop, the \`tw\` prop (Tailwind classes) or a \`<style>\` element. Layout follows CSS: \`div\` is a block, and flexbox, grid, inline layout, floats and positioning work as in browsers, with the limits listed in the README.
- 3D \`perspective\` is approximated by \`satori\` and drawn exactly by \`satori/experimental\`, which the playground uses.
- Give every \`<img>\` a width and height. Images can be URLs or data URIs.
- Satori also has CSS extensions that browsers don't have: more filters, long shadows, warped type and text on a path. They are specified in the spec below.
- The examples use Geist (400, 700), Geist Mono (400) and Material Icons, at ${DEFAULT_WIDTH}×${DEFAULT_HEIGHT} unless an example says otherwise.
- Use the URLs with \`?example=<id>\` to open an example in the playground.`

/** `/llms.txt`: an index, in the format of https://llmstxt.org. */
export function llmsTxt(origin: string) {
  const sections = categories.map(
    (category) =>
      `## ${category.title}\n\n${category.description}\n\n` +
      category.examples
        .map(
          (example) =>
            `- [${example.title}](${origin}/examples/${example.id}.md): ${example.description}`
        )
        .join('\n')
  )
  return (
    [
      intro(origin),
      `## Docs

- [README](${README}): the API, every supported CSS property and its limits, fonts, emoji, locales and images.
- [CSS extensions spec](${origin}/spec.md): Satori-only filter functions, long shadows, warping and text on a path, with syntax and defaults.`,
      ...sections,
      `## Optional

- [Everything in one file](${origin}/llms-full.txt): this index, every example's source and the spec.`,
    ].join('\n\n') + '\n'
  )
}

/** An example as Markdown, with its source. */
export function exampleMarkdown(example: Example, origin: string, level = 1) {
  const h = '#'.repeat(level)
  const width = example.width || DEFAULT_WIDTH
  const height = example.height || DEFAULT_HEIGHT
  const link = example.category.link
  return `${h} ${example.title}

${example.description}

- Category: ${example.category.title}
- Size: ${width}×${height}
- Playground: ${origin}/?example=${example.id}${
    link ? `\n- ${link.label}: ${origin}${link.href}.md` : ''
  }

\`\`\`jsx
${example.code.trim()}
\`\`\`
`
}

/** A standalone example page, with how to render it. */
export function examplePage(example: Example, origin: string) {
  const width = example.width || DEFAULT_WIDTH
  const height = example.height || DEFAULT_HEIGHT
  return `${exampleMarkdown(example, origin)}
## Render it

The code above is what the playground evaluates: a JSX element, or a function component that returns one. To render it yourself:

\`\`\`jsx
import satori from '${
    example.code.includes('perspective') ? 'satori/experimental' : 'satori'
  }'

const svg = await satori(element, {
  width: ${width},
  height: ${height},
  fonts: [
    { name: 'Geist', data: geistRegular, weight: 400, style: 'normal' },
    { name: 'Geist', data: geistBold, weight: 700, style: 'normal' },
  ],
})
\`\`\`

More examples: ${origin}/llms.txt
`
}

/** `/llms-full.txt`: the index, every example and the spec in one file. */
export function llmsFullTxt(origin: string) {
  const sections = categories.map(
    (category) =>
      `## ${category.title}\n\n${category.description}\n\n` +
      examples
        .filter((example) => example.category.id === category.id)
        .map((example) => exampleMarkdown(example, origin, 3))
        .join('\n')
  )
  const spec = specMarkdown(origin).replace(/^(#+) /gm, '$1## ')
  return [
    intro(origin),
    `Docs: ${README}`,
    '# Examples',
    ...sections,
    '# Spec of the CSS extensions',
    spec,
  ].join('\n\n')
}

export { findExample, specMarkdown }
