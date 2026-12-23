import type { Category } from './types'

const category: Category = {
  id: 'maps',
  title: 'Leaflet maps',
  description:
    'Map paints OpenFreeMap Liberty in the browser, then Satori embeds the PNG. GeoJSON uses simplestyle-spec 1.1.0. Point + radius (metres) still draws a geodesic circle.',
  link: {
    label: 'OpenFreeMap Liberty',
    href: 'https://tiles.openfreemap.org/styles/liberty',
  },
  examples: [
    {
      id: 'map-stockholm',
      title: 'Workplace radius',
      description:
        'A 16:9 Liberty map of Stockholm with a 25 km GeoJSON circle. Map is in the playground scope.',
      width: 800,
      height: 450,
      renderType: 'svg',
      code: `// Map is a Leaflet-style helper: center is [lat, lng], GeoJSON is [lng, lat].
// Liberty paints on a local canvas; Satori embeds the PNG.
() => {
  const C = '#E51B88'
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        position: 'relative',
        backgroundColor: '#1c1917',
        fontFamily: 'Geist',
        color: '#faf8f5',
      }}
    >
      <Map
        center={[59.3293, 18.0686]}
        zoom={8}
        width={800}
        height={450}
        color={C}
        raster
        style={{ width: 800, height: 450, aspectRatio: 'auto' }}
        geojson={{
          type: 'Feature',
          properties: { subType: 'Circle', radius: 25000 },
          geometry: { type: 'Point', coordinates: [18.0686, 59.3293] },
        }}
      />
      <div style={{ position: 'absolute', left: 20, top: 16, display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: C, marginBottom: 4 }}>
          Leaflet · OpenFreeMap Liberty
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.6, textShadow: '0 1px 8px #1c1917' }}>
          Hybrid near Stockholm, 25 km
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'map-two-cities',
      title: 'Two maps',
      description:
        'Two Liberty maps in one card: New York and Berlin, each with a work-area circle.',
      width: 800,
      height: 450,
      renderType: 'svg',
      code: `// Two Map views. Each GeoJSON Point uses subType Circle and radius in metres.
// Satori default box-sizing is content-box: padding on width 100% overflows
// the 800×450 canvas (checkerboard, stretched PNG, a second PDF page).
() => {
  const mw = 368
  const mh = 207
  const Frame = ({ title, center, radius, color }) => (
    <div style={{ display: 'flex', flexDirection: 'column', width: mw }}>
      <div style={{ display: 'flex', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{title}</div>
      <div style={{ display: 'flex', borderRadius: 10, overflow: 'hidden', width: mw, height: mh }}>
        <Map
          center={center}
          zoom={9}
          width={mw}
          height={mh}
          color={color}
          raster
          style={{ width: mw, height: mh }}
          geojson={{
            type: 'Feature',
            properties: { subType: 'Circle', radius },
            geometry: { type: 'Point', coordinates: [center[1], center[0]] },
          }}
        />
      </div>
    </div>
  )
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        backgroundColor: '#faf8f5',
        fontFamily: 'Geist',
        color: '#1c1917',
        padding: 20,
      }}
    >
      <div style={{ display: 'flex', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#0f766e', marginBottom: 4 }}>
        Leaflet · GeoJSON circles
      </div>
      <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, letterSpacing: -0.5, marginBottom: 16 }}>
        Offices
      </div>
      <div style={{ display: 'flex', flexDirection: 'row', gap: 16 }}>
        <Frame title="New York · 8 km" center={[40.758, -73.985]} radius={8000} color="#0f766e" />
        <Frame title="Berlin · 12 km" center={[52.52, 13.405]} radius={12000} color="#c2410c" />
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'map-pdf-page',
      title: 'Map on a PDF page',
      description: 'A4 Page with a Liberty map. Open the PDF tab.',
      width: 794,
      height: 1123,
      renderType: 'pdf',
      code: `// Same Map helper inside Document / Page. Liberty is a PNG from the local canvas.
() => (
  <Document title="Map note" lang="en">
    <Page size="A4" style={{ padding: 40, boxSizing: 'border-box', fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#c2410c' }}>
        Fieldnotes
      </div>
      <h1 style={{ margin: '8px 0 6px', fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>
        Site visit
      </h1>
      <p style={{ margin: '0 0 18px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
        OpenFreeMap Liberty, Leaflet projection. The pink ring is a GeoJSON circle, 6 km.
      </p>
      <div style={{ borderRadius: 12, overflow: 'hidden', width: '100%', aspectRatio: '16 / 9' }}>
        <Map
          center={[59.3293, 18.0686]}
          zoom={10}
          width={714}
          color="#c2410c"
          raster
          geojson={{
            type: 'Feature',
            properties: { subType: 'Circle', radius: 6000 },
            geometry: { type: 'Point', coordinates: [18.0686, 59.3293] },
          }}
        />
      </div>
      <p style={{ margin: '16px 0 0', fontSize: 12, color: '#78716c' }}>
        tiles.openfreemap.org/styles/liberty · © OpenMapTiles · OpenStreetMap
      </p>
    </Page>
  </Document>
)
`,
    },
  ],
}

export default category
