#!/usr/bin/env node
// Draws the raw material for one card: one device (from devices.md: a form or
// a spell, see spells.md), three worlds, three verbs and three finishes (from
// worlds.md, verbs.md and finishes.md). The device is the commitment; the
// worlds and verbs are options for the metaphor.
//
//   node draw.mjs [--part device|world|verb|finish] [--seed n] [--json]
//
// --part redraws only that part. --seed makes a draw repeatable.

import { readFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** Numbered entries of a pool file ("12. name (technique)"), with their ## family. */
function pool(file) {
  const entries = []
  let family = ''
  for (const line of readFileSync(join(here, '..', file), 'utf8').split('\n')) {
    const heading = line.match(/^## (.+)/)
    if (heading) family = heading[1].trim()
    const entry = line.match(/^(\d+)\. (.+)$/)
    if (entry)
      entries.push({ n: Number(entry[1]), name: entry[2].trim(), family })
  }
  return entries
}

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? undefined : args[i + 1]
}
const part = option('part')
const seed = option('seed')

let state = seed === undefined ? 0 : Number(seed) >>> 0
const pick = (list) => {
  if (seed === undefined) return list[randomInt(list.length)]
  state = (state + 0x6d2b79f5) >>> 0
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return list[Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * list.length)]
}

const parts = {
  device: pool('devices.md'),
  world: pool('worlds.md'),
  verb: pool('verbs.md'),
  finish: pool('finishes.md'),
}
// How many distinct entries each part draws.
const HOW_MANY = { device: 1, world: 3, verb: 3, finish: 3 }

/** `k` distinct entries, in pool order. */
const pickSome = (list, k) => {
  const rest = [...list]
  const chosen = []
  while (chosen.length < k && rest.length) {
    const item = pick(rest)
    chosen.push(item)
    rest.splice(rest.indexOf(item), 1)
  }
  return chosen.sort((a, b) => a.n - b.n)
}
if (part && !parts[part]) {
  console.error(`--part must be one of: ${Object.keys(parts).join(', ')}`)
  process.exit(1)
}
const names = part ? [part] : Object.keys(parts)

const draw = Object.fromEntries(
  names.map((name) => [name, pickSome(parts[name], HOW_MANY[name])])
)

if (args.includes('--json')) {
  console.log(JSON.stringify(draw, null, 2))
} else {
  for (const name of names) {
    console.log(`${name}:`)
    for (const item of draw[name]) {
      const spell = item.family.startsWith('Spells')
        ? ' → read its entry in spells.md'
        : ''
      console.log(`  ${item.n}. ${item.name}${spell}`)
    }
  }
}
