#!/usr/bin/env node
// Downloads static TTF files of a Google Fonts family for Satori.
//
//   node font.mjs "Family Name" [weight ...] [--dir fonts]
//
// Writes <dir>/<Family>-<weight>.ttf for each weight (default 400) and prints
// the entries for Satori's `fonts` option. A weight the family doesn't have
// is reported and skipped.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const dirAt = args.indexOf('--dir')
const dir = dirAt === -1 ? 'fonts' : args[dirAt + 1]
const rest = args.filter(
  (_, i) => dirAt === -1 || (i !== dirAt && i !== dirAt + 1)
)
const [family, ...weightArgs] = rest
if (!family) {
  console.error('usage: node font.mjs "Family Name" [weight ...] [--dir fonts]')
  process.exit(1)
}
const weights = weightArgs.length ? weightArgs.map(Number) : [400]
const slug = family.replace(/\s+/g, '')
mkdirSync(dir, { recursive: true })

const entries = []
for (const weight of weights) {
  // Without a browser user agent, Google Fonts serves static TrueType files.
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
      family
    )}:wght@${weight}`
  )
  if (!css.ok) {
    console.error(`${family} ${weight}: not available (${css.status})`)
    continue
  }
  const url = (await css.text()).match(/url\((https:[^)]+\.ttf)\)/)?.[1]
  if (!url) {
    console.error(`${family} ${weight}: no TTF in the response`)
    continue
  }
  const file = join(dir, `${slug}-${weight}.ttf`)
  writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()))
  entries.push({ file, weight })
}

for (const { file, weight } of entries) {
  console.log(
    `{ name: '${family}', data: readFileSync(join(process.cwd(), '${file}')), weight: ${weight}, style: 'normal' },`
  )
}
if (!entries.length) process.exit(1)
