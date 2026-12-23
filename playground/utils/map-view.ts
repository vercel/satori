/** Leaflet Web Mercator tile size. MapLibre Liberty uses 512px (zoom − 1). */
export const TILE = 256

const EARTH = 40075016.686

/** Leaflet zoom so `meters` maps to the view, with the same padding as MapLibre fit. */
export function leafletZoomToFitMeters(
  lat: number,
  meters: number,
  width: number,
  height: number,
  pad = 16
) {
  const rPx = Math.max(8, (Math.min(width, height) - 2 * pad) / 2)
  const metersPerPx = meters / rPx
  const z = Math.log2(
    (Math.cos((lat * Math.PI) / 180) * EARTH) / (TILE * metersPerPx)
  )
  return Math.max(0, Math.min(22, z))
}

export function maplibreZoom(leafletZ: number) {
  return Math.max(0, leafletZ - 1)
}
