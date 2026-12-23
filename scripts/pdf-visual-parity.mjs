/**
 * Raster-compare Satori SVG→PNG vs satori/pdf→PNG.
 * Usage: node scripts/pdf-visual-parity.mjs
 */
import { spawn } from 'node:child_process'

const child = spawn(
  process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
  ['vitest', 'run', 'test/pdf-visual.test.tsx'],
  { stdio: 'inherit', shell: true }
)
child.on('exit', (code) => process.exit(code ?? 1))
