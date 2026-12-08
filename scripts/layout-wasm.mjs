/**
 * Makes `layout.wasm` match the Rust sources, so that only changes to them
 * need Rust and crates.io:
 *
 * 1. Nothing to do if they were made from the current sources.
 * 2. Otherwise, downloads the prebuilt ones for the sources, which CI uploads
 *    for every commit to `main`, see `.github/workflows/ci.yml`.
 * 3. Otherwise, e.g. after changing the sources or offline, builds them with
 *    Cargo, see `build-layout-wasm.mjs`.
 *
 * `--source`, or `SATORI_LAYOUT_WASM=source`, always builds them with Cargo,
 * which CI does so that published packages never contain downloaded binaries.
 * `--pack` writes the archive that CI uploads, and prints its name.
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as tar from 'tar'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const crate = join(root, 'crates', 'layout')
/** Which sources the outputs were made from, and how. */
const stampPath = join(root, 'target', 'layout-wasm.json')

/** The files that the outputs are built from, besides `crates/layout`. */
const INPUTS = [
  'Cargo.toml',
  'Cargo.lock',
  'rust-toolchain.toml',
  'scripts/build-layout-wasm.mjs',
  'scripts/vendor-layout-crates.mjs',
]

/** The files of the outputs, relative to the root. */
const OUTPUTS = ['layout.wasm']

/** Where CI uploads the prebuilt outputs, by the hash of their sources. */
const RELEASE_URL =
  process.env.SATORI_LAYOUT_WASM_URL ??
  'https://github.com/vercel/satori/releases/download/layout-wasm'

/**
 * Hashes everything that the outputs are built from: the crate, the Cargo
 * workspace and toolchain, and the build scripts. Line endings are normalized,
 * so checkouts with CRLF hash the same.
 */
export function inputsHash() {
  const files = [...INPUTS, 'crates/layout/Cargo.toml']
  for (const dir of ['src', 'patches']) {
    for (const entry of readdirSync(join(crate, dir), {
      recursive: true,
      withFileTypes: true,
    })) {
      if (entry.isFile()) {
        const path = join(entry.parentPath ?? entry.path, entry.name)
        files.push(relative(root, path).split(sep).join('/'))
      }
    }
  }
  files.sort()

  const hash = createHash('sha256')
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')
    hash.update(`${file}\0${text}\0`)
  }
  return hash.digest('hex').slice(0, 16)
}

function readStamp() {
  try {
    return JSON.parse(readFileSync(stampPath, 'utf8'))
  } catch {
    return undefined
  }
}

function writeStamp(hash, origin) {
  mkdirSync(dirname(stampPath), { recursive: true })
  writeFileSync(stampPath, JSON.stringify({ hash, origin }) + '\n')
}

function isFresh(hash, origins) {
  const stamp = readStamp()
  return (
    stamp?.hash === hash &&
    origins.includes(stamp.origin) &&
    OUTPUTS.every((file) => existsSync(join(root, file)))
  )
}

const archiveName = (hash) => `layout-wasm-${hash}.tgz`

/** Downloads the prebuilt outputs, or returns `false` if there are none. */
async function download(hash) {
  const url = `${RELEASE_URL}/${archiveName(hash)}`
  let response
  try {
    response = await fetch(url)
  } catch (error) {
    console.warn(`Couldn't download ${url}: ${error.message}`)
    return false
  }
  if (response.status === 404) return false
  if (!response.ok) {
    console.warn(`Couldn't download ${url}: ${response.status}`)
    return false
  }

  const dir = mkdtempSync(join(tmpdir(), 'satori-layout-wasm-'))
  try {
    const archive = join(dir, 'archive.tgz')
    writeFileSync(archive, Buffer.from(await response.arrayBuffer()))
    tar.x({ file: archive, cwd: dir, sync: true })
    for (const file of OUTPUTS) {
      if (!existsSync(join(dir, file))) {
        throw new Error(`${url} doesn't contain ${file}`)
      }
    }
    if (!WebAssembly.validate(readFileSync(join(dir, 'layout.wasm')))) {
      throw new Error(`${url} doesn't contain a valid layout.wasm`)
    }
    for (const file of OUTPUTS) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      copyFileSync(join(dir, file), join(root, file))
    }
  } catch (error) {
    console.warn(`Couldn't use ${url}: ${error.message}`)
    return false
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(
    `Downloaded the prebuilt layout.wasm for the Rust sources (${hash})`
  )
  return true
}

function hasCargo() {
  try {
    execFileSync('cargo', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

async function buildFromSource(hash) {
  if (!hasCargo()) {
    throw new Error(
      `There's no prebuilt layout.wasm for the Rust sources (${hash}), ` +
        'because they were changed or are newer than the last commit to ' +
        '`main` that CI built. Install Rust with https://rustup.rs to build ' +
        'it, or update your branch from `main`.'
    )
  }
  rmSync(stampPath, { force: true })
  execFileSync(
    process.execPath,
    [join(root, 'scripts', 'build-layout-wasm.mjs')],
    { cwd: root, stdio: 'inherit' }
  )
  writeStamp(hash, 'cargo')
}

const args = process.argv.slice(2)
const source =
  args.includes('--source') || process.env.SATORI_LAYOUT_WASM === 'source'
const hash = inputsHash()

if (args.includes('--pack')) {
  // Only outputs built from source are uploaded.
  if (!isFresh(hash, ['cargo'])) await buildFromSource(hash)
  const name = archiveName(hash)
  const dir = mkdtempSync(join(tmpdir(), 'satori-layout-wasm-'))
  try {
    for (const file of OUTPUTS) {
      mkdirSync(dirname(join(dir, file)), { recursive: true })
      copyFileSync(join(root, file), join(dir, file))
    }
    tar.c(
      {
        file: join(root, name),
        cwd: dir,
        gzip: true,
        portable: true,
        sync: true,
      },
      OUTPUTS
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(name)
} else if (source) {
  if (!isFresh(hash, ['cargo'])) await buildFromSource(hash)
} else if (!isFresh(hash, ['cargo', 'download'])) {
  if (await download(hash)) writeStamp(hash, 'download')
  else await buildFromSource(hash)
}
