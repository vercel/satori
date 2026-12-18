// Renders every playground example the way the playground does (buble, as
// react-live compiles it, then Satori with the playground's fonts, then
// resvg), and fails on any error. Writes each PNG and a contact sheet per
// category to the output directory, to review them at a glance.
//
//   node scripts/check-examples.mjs [--out <dir>] [category-or-example-id...]
//
// Satori is the workspace package, so build it first (`pnpm build` at the
// repository root). Dynamic fonts and emoji aren't loaded here, so scripts
// other than Latin draw as missing glyphs.

import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const esbuild = require('esbuild')
const React = require('react')
const { Resvg } = require('@resvg/resvg-js')
const satori = (await import('satori/experimental')).default
const buble = createRequire(require.resolve('react-live'))('buble')
let sharp
try {
  sharp = require('sharp')
} catch {}

const args = process.argv.slice(2)
let out = '/tmp/satori-playground-examples'
const filters = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i]
  else filters.push(args[i])
}

// The examples are TypeScript modules: bundle them to evaluate here.
const { outputFiles } = esbuild.buildSync({
  entryPoints: [join(root, 'examples/index.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
})
const module = { exports: {} }
new Function('module', 'exports', outputFiles[0].text)(module, module.exports)
const { default: categories, DEFAULT_WIDTH, DEFAULT_HEIGHT } = module.exports

const font = (file) => readFileSync(join(root, 'public', file))
const fonts = [
  {
    name: 'Geist',
    data: font('geist-400-normal.ttf'),
    weight: 400,
    style: 'normal',
  },
  {
    name: 'Geist',
    data: font('geist-700-normal.ttf'),
    weight: 700,
    style: 'normal',
  },
  {
    name: 'Geist Mono',
    data: font('geist-mono-400-normal.ttf'),
    weight: 400,
    style: 'normal',
  },
  {
    name: 'Material Icons',
    data: font('material-icons-base-400-normal.woff'),
    weight: 400,
    style: 'normal',
  },
]

/** The element of an example's code, as react-live evaluates it. */
function evaluate(code) {
  const source = `return (${code.trim().replace(/;$/, '')})`
  const { code: compiled } = buble.transform(source, {
    objectAssign: 'Object.assign',
    transforms: { dangerousForOf: true, dangerousTaggedTemplateString: true },
  })
  const result = new Function('React', compiled)(React)
  return typeof result === 'function' ? React.createElement(result) : result
}

const seen = new Set()
let failed = 0
let count = 0
for (const category of categories) {
  const sheet = []
  for (const example of category.examples) {
    if (seen.has(example.id)) {
      console.error(`✗ ${example.id}: duplicate id`)
      failed++
    }
    seen.add(example.id)
    if (
      filters.length &&
      !filters.includes(category.id) &&
      !filters.includes(example.id)
    ) {
      continue
    }
    count++
    const width = example.width || DEFAULT_WIDTH
    const height = example.height || DEFAULT_HEIGHT
    const start = performance.now()
    try {
      if (!example.title || !example.description) {
        throw new Error('needs a title and a description')
      }
      const svg = await satori(evaluate(example.code), { width, height, fonts })
      const png = new Resvg(svg, { fitTo: { mode: 'width', value: width } })
        .render()
        .asPng()
      mkdirSync(join(out, category.id), { recursive: true })
      writeFileSync(join(out, category.id, `${example.id}.png`), png)
      sheet.push({ example, png, width, height })
      console.log(
        `✓ ${category.id}/${example.id} (${width}×${height}, ${Math.round(
          performance.now() - start
        )}ms)`
      )
    } catch (error) {
      failed++
      console.error(`✗ ${category.id}/${example.id}: ${error.message}`)
    }
  }
  // A contact sheet of the category, each image scaled to 600px wide.
  if (sharp && sheet.length) {
    const cell = 600
    const gap = 16
    const columns = Math.min(2, sheet.length)
    const rows = []
    for (let i = 0; i < sheet.length; i += columns) {
      rows.push(sheet.slice(i, i + columns))
    }
    const heights = rows.map((row) =>
      Math.max(...row.map(({ width, height }) => (height * cell) / width))
    )
    const composite = []
    let y = gap
    for (const [r, row] of rows.entries()) {
      for (const [c, { png, width, height }] of row.entries()) {
        composite.push({
          input: await sharp(png)
            .resize(cell, Math.round((height * cell) / width))
            .toBuffer(),
          left: gap + c * (cell + gap),
          top: Math.round(y),
        })
      }
      y += heights[r] + gap
    }
    await sharp({
      create: {
        width: gap + columns * (cell + gap),
        height: Math.round(y),
        channels: 3,
        background: '#e5e5e5',
      },
    })
      .composite(composite)
      .png()
      .toFile(join(out, `${category.id}.png`))
  }
}

console.log(
  `\n${count - failed} of ${count} examples rendered${
    failed ? `, ${failed} failed` : ''
  }. Images are in ${out}.`
)
process.exit(failed ? 1 : 0)
