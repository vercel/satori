import type { NextApiRequest, NextApiResponse } from 'next'
import { Resvg } from '@resvg/resvg-js'
import { renderMapSvg } from '../../utils/map-svg'

export const config = {
  api: { responseLimit: '8mb' },
}

export default async function map(req: NextApiRequest, res: NextApiResponse) {
  const q = req.query
  const center = String(q.center || '40.7128,-74.006').split(',')
  const lat = Number(center[0])
  const lng = Number(center[1])
  const zoom = Number(q.zoom || 12)
  const width = Math.min(1200, Math.max(32, Number(q.w || q.width || 400)))
  const height = Math.min(1200, Math.max(32, Number(q.h || q.height || 220)))
  const color = String(q.color || '#f57c00')
  const raster = String(q.format) === 'png'
  const rasterLabels = q.rasterLabels !== '0'
  let geojson
  if (typeof q.geojson === 'string' && q.geojson) {
    try {
      geojson = JSON.parse(q.geojson)
    } catch {
      res.status(400).send('bad geojson')
      return
    }
  }
  const label = typeof q.label === 'string' ? q.label : undefined
  const svg = await renderMapSvg({
    lat,
    lng,
    zoom,
    width,
    height,
    color,
    geojson,
    label,
    rasterLabels,
  })
  res.setHeader('Cache-Control', 'no-store')
  if (raster) {
    const png = Buffer.from(
      new Resvg(svg, {
        fitTo: { mode: 'width', value: Math.round(width * 2) },
      })
        .render()
        .asPng()
    )
    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Content-Length', String(png.length))
    res.status(200).end(png)
    return
  }
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8')
  res.status(200).send(svg)
}
