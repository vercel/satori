/**
 * Compare the playground Liberty SVG map to Chromium + MapLibre
 * (https://tiles.openfreemap.org/styles/liberty).
 *
 *   pnpm exec vitest run test/map-liberty.test.ts
 *
 * Writes test/map-liberty-out/{ours,chrome,diff}.png
 */
import { describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import pixelmatch from 'pixelmatch'
import Sharp from 'sharp'
import { Browser } from './fidelity/chrome.ts'
import { renderMapSvg, zoomToFitCircle } from '../playground/utils/map-svg.ts'

const LAT = 59.3293
const LNG = 18.0686
const RADIUS = 25000
const W = 448
const H = 252
const outDir = join(process.cwd(), 'test', 'map-liberty-out')

function rasterSvg(svg: string, width: number) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng()
}

async function pngRgba(buf: Buffer) {
  const { data, info } = await Sharp(buf).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  })
  return { data, width: info.width, height: info.height }
}

/** Share of pixels in the right 40% that look like Liberty water (blue). */
function rightWaterShare(data: Buffer, width: number, height: number) {
  const x0 = Math.floor(width * 0.6)
  let water = 0
  let n = 0
  for (let y = 0; y < height; y++) {
    for (let x = x0; x < width; x++) {
      const i = (y * width + x) * 4
      n++
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      if (b > r + 15 && b > g + 8 && b > 140) water++
    }
  }
  return n ? water / n : 0
}

describe('Liberty map vs Chromium MapLibre', () => {
  it('Stockholm workplace: water, labels, and Chrome overlay', async () => {
    const z = zoomToFitCircle(LAT, RADIUS, W, H)
    const svg = await renderMapSvg({
      lat: LAT,
      lng: LNG,
      zoom: z,
      width: W,
      height: H,
      color: '#E51B88',
      geojson: {
        type: 'Feature',
        properties: { subType: 'Circle', radius: RADIUS },
        geometry: { type: 'Point', coordinates: [LNG, LAT] },
      },
    })
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'ours.svg'), svg)
    expect(svg).toMatch(/data-label="Stockholm"/i)

    const oursPng = Buffer.from(rasterSvg(svg, W))
    await writeFile(join(outDir, 'ours.png'), oursPng)
    const ours = await pngRgba(oursPng)
    const water = rightWaterShare(ours.data, ours.width, ours.height)
    expect(water, `right-side water share ${water}`).toBeGreaterThan(0.28)

    let browser: Browser | undefined
    try {
      browser = await Browser.launch()
      const page = await browser.newPage()
      await page.setViewport(W, H)
      const zMl = Math.max(0, z - 1)
      const html = `<!doctype html><html><head><link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css"><style>html,body,#m{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#f8f4f0}</style></head><body><div id="m"></div><script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"><\/script><script>const map=new maplibregl.Map({container:'m',style:'https://tiles.openfreemap.org/styles/liberty',center:[${LNG},${LAT}],zoom:${zMl},interactive:false,attributionControl:false,fadeDuration:0,pixelRatio:1});map.once('idle',()=>{window.__idle=true});<\/script></body></html>`
      await page.goto(
        'data:text/html;charset=utf-8,' + encodeURIComponent(html)
      )
      await page.evaluate(
        `new Promise((resolve) => {
            const t = setInterval(() => { if (window.__idle) { clearInterval(t); resolve(true) } }, 50)
            setTimeout(() => { clearInterval(t); resolve(false) }, 25000)
          })`
      )
      const chromePng = await page.screenshot(W, H)
      await writeFile(join(outDir, 'chrome.png'), chromePng)
      const chrome = await pngRgba(chromePng)
      const diff = Buffer.alloc(ours.data.length)
      const mismatched = pixelmatch(
        ours.data,
        chrome.data,
        diff,
        ours.width,
        ours.height,
        { threshold: 0.2 }
      )
      await writeFile(
        join(outDir, 'diff.png'),
        await Sharp(diff, {
          raw: { width: ours.width, height: ours.height, channels: 4 },
        })
          .png()
          .toBuffer()
      )
      const share = mismatched / (ours.width * ours.height)
      await writeFile(
        join(outDir, 'score.json'),
        JSON.stringify(
          { leafletZoom: z, maplibreZoom: zMl, water, mismatch: share },
          null,
          2
        )
      )
      expect(share, `mismatch ${share}`).toBeLessThan(0.42)
    } finally {
      await browser?.close()
    }
  }, 60000)
})
