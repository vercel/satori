/**
 * Copies the spec of Satori's CSS extensions (`../spec`) into `public/spec/`,
 * where the playground serves it at `/spec`. The page links its images
 * relatively, so they're made absolute: `/spec` has no trailing slash. The
 * page also points agents to its Markdown version, `/spec.md`.
 */

import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const playground = join(dirname(fileURLToPath(import.meta.url)), '..')
const from = join(playground, '..', 'spec')
const to = join(playground, 'public', 'spec')

rmSync(to, { recursive: true, force: true })
mkdirSync(join(to, 'images'), { recursive: true })
writeFileSync(
  join(to, 'index.html'),
  readFileSync(join(from, 'index.html'), 'utf8')
    .replace(/(src|href)="images\//g, '$1="/spec/images/')
    // For agents: the same page as Markdown.
    .replace(
      '</head>',
      '<link rel="alternate" type="text/markdown" href="/spec.md">\n</head>'
    )
)
// The page shows the JPEGs; the SVGs next to them are the tests' fixtures.
for (const file of readdirSync(join(from, 'images'))) {
  if (file.endsWith('.jpg')) {
    cpSync(join(from, 'images', file), join(to, 'images', file))
  }
}
