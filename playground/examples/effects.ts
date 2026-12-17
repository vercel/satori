import type { Category } from './types'

const category: Category = {
  id: 'effects',
  title: 'Effects',
  description: 'Shadows, transforms, filters, clipping and corner shapes.',
  examples: [
    {
      id: 'shadows',
      title: 'Shadows',
      description: 'Layered soft shadows, an inset well and a colored glow.',
      code: `// boxShadow takes a list: stack soft layers for depth, use inset for a
// pressed-in field, and a colored spread for a glow.

() => {
  const column = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', height: 230 }
  const caption = { fontSize: 14, fontFamily: 'Geist Mono', color: '#64748b' }
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'space-around', padding: '0 24px', boxSizing: 'border-box', backgroundColor: '#eef1f6', color: '#0f172a' }}>
      <div style={column}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 210,
            padding: 22,
            borderRadius: 18,
            backgroundColor: '#fff',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 8px rgba(15, 23, 42, 0.06), 0 12px 24px rgba(15, 23, 42, 0.08), 0 32px 64px rgba(15, 23, 42, 0.12)',
          }}
        >
          <div style={{ display: 'flex', width: 40, height: 40, borderRadius: 12, backgroundColor: '#dbeafe', color: '#2563eb', alignItems: 'center', justifyContent: 'center', fontFamily: 'Material Icons', fontSize: 24 }}>
            event
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 16 }}>Design review</div>
          <div style={{ fontSize: 15, color: '#64748b', marginTop: 4 }}>Today, 14:30 · Room 4</div>
        </div>
        <div style={caption}>4 layered shadows</div>
      </div>
      <div style={column}>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', width: 210, height: 56, padding: '0 18px', boxSizing: 'border-box', borderRadius: 28, backgroundColor: '#e3e8f0', boxShadow: 'inset 0 2px 6px rgba(15, 23, 42, 0.18), inset 0 -1px 0 rgba(255, 255, 255, 0.9)', color: '#64748b', fontSize: 16 }}>
            <div style={{ fontFamily: 'Material Icons', fontSize: 22, marginRight: 10 }}>search</div>
            Search files
          </div>
          <div style={{ display: 'flex', marginTop: 18, width: 210, height: 56, borderRadius: 28, backgroundColor: '#eef1f6', boxShadow: '6px 6px 14px #c9d0db, -6px -6px 14px #ffffff', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700 }}>
            Upload
          </div>
        </div>
        <div style={caption}>inset and soft relief</div>
      </div>
      <div style={column}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 210, padding: 22, borderRadius: 18, backgroundColor: '#14112b', color: '#fff', boxShadow: '0 0 0 1px rgba(167, 139, 250, 0.5), 0 0 24px rgba(139, 92, 246, 0.55), 0 0 64px rgba(236, 72, 153, 0.35)' }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#c4b5fd' }}>Pro plan</div>
          <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 10 }}>
            <div style={{ fontSize: 40, fontWeight: 700 }}>$12</div>
            <div style={{ fontSize: 15, color: '#a5a3c4', marginLeft: 6 }}>/ month</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14, padding: '9px 0', borderRadius: 10, backgroundColor: '#8b5cf6', fontSize: 15, fontWeight: 700 }}>
            Upgrade
          </div>
        </div>
        <div style={caption}>colored glow</div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'transforms',
      title: 'Transforms',
      description:
        'A fan of rotated, skewed and scaled tickets, and a transit pass tilted in 3D with perspective.',
      code: `// rotate, skew and scale arrange a fan of tickets; perspective with
// rotateX/rotateY tilts a transit pass in 3D.

() => {
  const ticket = (color, transform, x, y) => ({
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    position: 'absolute',
    left: x,
    top: y,
    width: 170,
    height: 230,
    padding: 18,
    boxSizing: 'border-box',
    borderRadius: 14,
    backgroundColor: color,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
    transform: transform,
  })
  const seat = { fontSize: 32, fontWeight: 700, letterSpacing: -1, lineHeight: 1 }
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#101418', color: '#fff' }}>
      <div style={{ display: 'flex', position: 'relative', width: 400, height: '100%' }}>
        <div style={ticket('#f4a259', 'rotate(-16deg) skewY(-6deg)', 50, 95)}>
          <div style={seat}>11</div>
        </div>
        <div style={ticket('#5b8e7d', 'rotate(10deg) skewY(6deg)', 180, 85)}>
          <div style={{ ...seat, alignSelf: 'flex-end' }}>13</div>
        </div>
        <div style={{ ...ticket('#f2f0e6', 'rotate(-3deg) scale(1.08)', 115, 70), color: '#101418' }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#bc4b51' }}>Row F, seat 12</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>Night Ferry</div>
            <div style={{ fontSize: 14, marginTop: 8, color: '#555' }}>Sat 21:00 · Pier 3</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', perspective: 700 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 300,
            height: 190,
            padding: 24,
            boxSizing: 'border-box',
            borderRadius: 18,
            backgroundImage: 'linear-gradient(135deg, #3a7bd5, #6f42c1 60%, #c2185b)',
            boxShadow: '0 30px 60px rgba(0, 0, 0, 0.5)',
            transform: 'rotateY(-28deg) rotateX(14deg) rotateZ(-4deg)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
            <div style={{ fontWeight: 700 }}>Harbour Line</div>
            <div style={{ opacity: 0.8 }}>Zones 1–3</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: -1, lineHeight: 1 }}>Monthly pass</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 12, opacity: 0.8 }}>
              <div>Mira Okafor</div>
              <div>Until 30 September</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'filters',
      title: 'Filters',
      description:
        'blur, grayscale, hue-rotate and drop-shadow, and a frosted glass panel with backdropFilter.',
      code: `// filter changes how an element and its children look; backdropFilter
// blurs whatever is behind the element, for frosted glass.

() => {
  const Scene = ({ filter, label }) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', position: 'relative', width: 150, height: 110, borderRadius: 14, overflow: 'hidden', filter: filter }}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(#ff9a5a, #ffd36e 55%, #3aa6b9 55%, #1d5f8a)' }} />
        <div style={{ position: 'absolute', left: 52, top: 20, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff4c2' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 58, height: 4, backgroundColor: 'rgba(255, 255, 255, 0.5)' }} />
      </div>
      <div style={{ fontSize: 13, fontFamily: 'Geist Mono', color: '#fff', marginTop: 8 }}>{label}</div>
    </div>
  )
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', padding: '0 36px', boxSizing: 'border-box', backgroundColor: '#1b1033', overflow: 'hidden' }}>
      {/* Colorful blobs behind the glass. The content is positioned too, so
          it paints above them. */}
      <div style={{ position: 'absolute', left: -40, top: -60, width: 300, height: 300, borderRadius: 150, backgroundColor: '#ff4d8d' }} />
      <div style={{ position: 'absolute', left: 170, top: 180, width: 260, height: 260, borderRadius: 130, backgroundColor: '#ffb703' }} />
      <div style={{ position: 'absolute', left: 520, top: -80, width: 340, height: 340, borderRadius: 170, backgroundColor: '#3a86ff' }} />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          width: 260,
          padding: 26,
          borderRadius: 24,
          backgroundColor: 'rgba(255, 255, 255, 0.16)',
          border: '1px solid rgba(255, 255, 255, 0.35)',
          backdropFilter: 'blur(24px) saturate(1.4)',
          color: '#fff',
        }}
      >
        <div style={{ fontSize: 15, opacity: 0.85 }}>Lisbon · Now</div>
        <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -3, lineHeight: 1.1 }}>21°</div>
        <div style={{ fontSize: 17, fontWeight: 700 }}>Clear, light breeze</div>
        <div style={{ fontSize: 15, opacity: 0.85, marginTop: 4 }}>Sunset at 20:41</div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, width: 318, marginLeft: 'auto', position: 'relative' }}>
        <Scene filter="blur(3px)" label="blur(3px)" />
        <Scene filter="grayscale(1)" label="grayscale(1)" />
        <Scene filter="hue-rotate(150deg)" label="hue-rotate(150deg)" />
        <Scene filter="drop-shadow(0 8px 10px rgba(0, 0, 0, 0.6)) contrast(1.3)" label="drop-shadow" />
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'clip-path',
      title: 'Clip paths',
      description:
        'polygon(), circle(), ellipse(), inset() and path() shapes in a poster.',
      code: `// clipPath cuts an element to a basic shape or an SVG path; here each
// shape is a gradient block, labeled with the function that cut it.

() => {
  const shape = (left, top, size, clipPath, background) => ({
    position: 'absolute',
    left: left,
    top: top,
    width: size,
    height: size,
    clipPath: clipPath,
    backgroundImage: background,
  })
  const label = (left, top) => ({ position: 'absolute', left: left, top: top, fontSize: 12, fontFamily: 'Geist Mono', color: '#6b5e4e' })
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#f3ebdd', color: '#1d1a16' }}>
      <div style={shape(300, 40, 150, 'polygon(50% 0, 100% 100%, 0 100%)', 'linear-gradient(#e63946, #b5179e)')} />
      <div style={label(338, 200)}>polygon()</div>
      <div style={shape(470, 40, 150, 'circle(50%)', 'radial-gradient(circle at 30% 30%, #ffd166, #f77f00)')} />
      <div style={label(512, 200)}>circle()</div>
      <div style={shape(640, 40, 130, 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0 50%)', 'linear-gradient(135deg, #06d6a0, #118ab2)')} />
      <div style={label(670, 200)}>hexagon</div>
      <div style={shape(300, 214, 150, 'ellipse(50% 32%)', 'linear-gradient(90deg, #118ab2, #073b4c)')} />
      <div style={label(340, 362)}>ellipse()</div>
      <div style={shape(470, 214, 150, 'inset(26px 0 round 32px 0)', 'repeating-linear-gradient(45deg, #1d1a16 0 6px, #f3ebdd 6px 12px)')} />
      <div style={label(522, 362)}>inset()</div>
      <div style={shape(640, 222, 130, "path('M65 120 C10 85 0 50 18 28 C36 6 60 14 65 34 C70 14 94 6 112 28 C130 50 120 85 65 120 Z')", 'linear-gradient(#ff6b9a, #e63946)')} />
      <div style={label(686, 362)}>path()</div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'absolute', left: 44, top: 44, bottom: 44, width: 220 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#e63946' }}>Workshop 04</div>
          <div style={{ fontSize: 50, fontWeight: 700, letterSpacing: -2, lineHeight: 1, marginTop: 14 }}>Cut it out.</div>
          <div style={{ fontSize: 17, lineHeight: 1.45, color: '#4a4238', marginTop: 16, textWrap: 'balance' }}>
            Six shapes, one property. Every gradient stays inside its line.
          </div>
        </div>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Thursdays · Hall B</div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'corner-shapes',
      title: 'Corner shapes',
      description:
        'cornerShape turns a border radius into squircle, bevel, scoop or notch corners.',
      code: `// cornerShape changes the curve a borderRadius draws: the same 34px radius
// gives round, squircle, bevel, scoop or notch corners, or a mix.

() => {
  const tiles = [
    { shape: 'round', icon: 'circle', color: '#2563eb' },
    { shape: 'squircle', icon: 'apps', color: '#7c3aed' },
    { shape: 'bevel', icon: 'diamond', color: '#059669' },
    { shape: 'scoop', icon: 'local_florist', color: '#d97706' },
    { shape: 'notch', icon: 'confirmation_number', color: '#dc2626' },
    { shape: 'scoop bevel', icon: 'bookmark', color: '#0f172a' },
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', justifyContent: 'center', padding: '0 40px', boxSizing: 'border-box', backgroundColor: '#f8fafc', color: '#0f172a' }}>
      <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>One radius, six corners</div>
      <div style={{ fontSize: 17, color: '#64748b', marginTop: 6 }}>borderRadius: 34px with a different cornerShape on each tile</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 52 }}>
        {tiles.map((tile) => (
          <div key={tile.shape} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 100,
                height: 100,
                borderRadius: 34,
                cornerShape: tile.shape,
                backgroundColor: tile.color,
                border: '3px solid rgba(255, 255, 255, 0.35)',
                color: '#fff',
                fontFamily: 'Material Icons',
                fontSize: 40,
              }}
            >
              {tile.icon}
            </div>
            <div style={{ fontSize: 14, fontFamily: 'Geist Mono', color: '#475569', marginTop: 14 }}>{tile.shape}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
`,
    },
  ],
}

export default category
