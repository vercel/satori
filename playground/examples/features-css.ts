import type { Example } from './types'

const examples: Example[] = [
  {
    id: 'corner-shape-squircle',
    title: 'Squircle corners',
    description:
      'cornerShape draws the same borderRadius as a round, squircle, bevel or scoop corner.',
    width: 640,
    height: 320,
    code: `// cornerShape changes the curve that borderRadius draws. Every tile
// has borderRadius: 36px; only cornerShape differs.

() => {
  const shapes = ['round', 'squircle', 'bevel', 'scoop']
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '100%', padding: '0 48px', boxSizing: 'border-box', backgroundColor: '#fff' }}>
      {shapes.map((shape) => (
        <div key={shape} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 112,
              height: 112,
              borderRadius: 36,
              cornerShape: shape,
              backgroundColor: '#171717',
              color: '#fff',
              fontFamily: 'Material Icons',
              fontSize: 48,
            }}
          >
            photo_camera
          </div>
          <div style={{ marginTop: 20, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{shape}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'aspect-ratio-object-fit',
    title: 'Aspect ratio and object fit',
    description:
      'Square frames from aspectRatio, filled by a wide image with objectFit and objectPosition.',
    width: 640,
    height: 320,
    code: `// aspectRatio: 1 makes each frame square from its width alone; objectFit
// and objectPosition decide how the 2:1 picture fills that square.

() => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">' +
    '<rect width="400" height="200" fill="#dbeafe"/>' +
    '<circle cx="70" cy="64" r="32" fill="#f59e0b"/>' +
    '<path d="M180 200 L290 56 L400 200 Z" fill="#171717"/>' +
    '<rect y="168" width="400" height="32" fill="#65a30d"/>' +
    '</svg>'
  const src = 'data:image/svg+xml,' + encodeURIComponent(svg)
  const frames = [
    { fit: 'fill', position: 'center', label: 'fill' },
    { fit: 'contain', position: 'center', label: 'contain' },
    { fit: 'cover', position: 'left', label: 'cover, left' },
    { fit: 'cover', position: 'right', label: 'cover, right' },
  ]
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: '#fff' }}>
      {frames.map((frame) => (
        <div key={frame.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', width: 120, aspectRatio: '1', border: '1px solid #ebebeb', borderRadius: 12, overflow: 'hidden', backgroundColor: '#fafafa' }}>
            <img src={src} style={{ width: '100%', height: '100%', objectFit: frame.fit, objectPosition: frame.position }} />
          </div>
          <div style={{ marginTop: 18, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{frame.label}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'math-functions',
    title: 'Math functions',
    description:
      'Bar widths from calc(), min(), max(), clamp() and round() against the same 300px track.',
    width: 640,
    height: 320,
    code: `// calc(), min(), max(), clamp() and round() in widths. Each bar's
// percentage is of the same 300px track; round() snaps to 40px steps.

() => {
  const rows = [
    ['calc(100% - 60px)', '240px'],
    ['min(50%, 120px)', '120px'],
    ['max(20%, 180px)', '180px'],
    ['clamp(80px, 90%, 260px)', '260px'],
    ['round(55%, 40px)', '160px'],
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18, width: '100%', height: '100%', padding: '0 32px', boxSizing: 'border-box', backgroundColor: '#fff', fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>
      {rows.map((row) => (
        <div key={row[0]} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 200, color: '#171717' }}>{row[0]}</div>
          <div
            style={{
              display: 'flex',
              width: 300,
              height: 28,
              backgroundImage: 'linear-gradient(to right, #ebebeb 1px, transparent 1px)',
              backgroundSize: '40px 100%',
              borderRight: '1px solid #ebebeb',
            }}
          >
            <div style={{ width: row[0], backgroundColor: '#171717', borderRadius: 4 }} />
          </div>
          <div>{row[1]}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'cascade-layers',
    title: 'Cascade layers',
    description:
      'With @layer, a later layer wins over an earlier one whatever the specificity, and unlayered rules win over both.',
    width: 640,
    height: 320,
    code: `// @layer orders the cascade: the theme layer beats the base layer even
// against an id selector, and rules outside any layer beat both.

() => {
  const css = [
    '@layer base, theme;',
    '.badge { border: 1px solid transparent }',
    '@layer theme { .badge { background: #171717; color: #fff } }',
    '@layer base {',
    '  .badge { background: #ebebeb; color: #171717 }',
    '  #pinned.badge { background: #0070f3; color: #fff }',
    '}',
    '.badge.outline { background: #fff; color: #171717; border-color: #d4d4d4 }',
  ].join(' ')
  const badge = { display: 'flex', padding: '10px 22px', borderRadius: 999, fontSize: 20 }
  const caption = { marginTop: 22, fontFamily: 'Geist Mono', fontSize: 13, color: '#666', textAlign: 'center', lineHeight: 1.6 }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', backgroundColor: '#fff' }}>
      <style>{css}</style>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className="badge" style={badge}>Ready</div>
        <div style={caption}>.badge<br />theme beats base</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div id="pinned" className="badge" style={badge}>Ready</div>
        <div style={caption}>#pinned.badge in base<br />still loses to theme</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className="badge outline" style={badge}>Ready</div>
        <div style={caption}>.badge.outline<br />unlayered wins</div>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'registered-properties',
    title: 'Registered properties',
    description:
      '@property registers a custom property that does not inherit, so nested elements fall back to its initial value.',
    width: 640,
    height: 320,
    code: `// @property with inherits: false keeps a custom property on the element
// that sets it: children get its initial-value instead.

() => {
  const css = [
    '@property --accent { syntax: "<color>"; inherits: false; initial-value: #a3a3a3 }',
    '.card { --tone: #0070f3; --accent: #0070f3 }',
    '.card.plain { border-color: var(--tone) }',
    '.card.plain .dot { background: var(--tone) }',
    '.card.registered { border-color: var(--accent) }',
    '.card.registered .dot { background: var(--accent) }',
  ].join(' ')
  const card = { display: 'flex', alignItems: 'center', gap: 14, width: 200, padding: '22px 24px', borderWidth: 2, borderStyle: 'solid', borderRadius: 14, fontSize: 20, color: '#171717' }
  const dot = { width: 16, height: 16, borderRadius: 999 }
  const caption = { marginTop: 18, fontFamily: 'Geist Mono', fontSize: 13, color: '#666', lineHeight: 1.6, fontVariantLigatures: 'none' }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', backgroundColor: '#fff' }}>
      <style>{css}</style>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="card plain" style={card}><div className="dot" style={dot} />Production</div>
        <div style={caption}>--tone, unregistered<br />the dot inherits blue</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="card registered" style={card}><div className="dot" style={dot} />Production</div>
        <div style={caption}>--accent, inherits: false<br />the dot gets initial-value</div>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'flex-order',
    title: 'Visual order',
    description:
      'The same three children in DOM order, reversed with row-reverse, and rearranged with order.',
    width: 640,
    height: 320,
    code: `// The same DOM three times: flexDirection: row-reverse flips the row,
// and order moves one child without touching the markup.

() => {
  const steps = ['Draft', 'Review', 'Publish']
  const rows = [
    { label: 'row', direction: 'row', order: [0, 0, 0] },
    { label: 'row-reverse', direction: 'row-reverse', order: [0, 0, 0] },
    { label: 'Publish: order -1', direction: 'row', order: [0, 0, -1] },
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: '#fff' }}>
      {rows.map((row) => (
        <div key={row.label} style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ width: 170, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{row.label}</div>
          <div style={{ display: 'flex', flexDirection: row.direction, flex: 1, gap: 10 }}>
            {steps.map((step, i) => (
              <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, padding: '12px 16px', border: '1px solid #ebebeb', borderRadius: 10, order: row.order[i], fontSize: 18, color: '#171717', backgroundColor: step === 'Publish' ? '#f5f5f5' : '#fff' }}>
                <div style={{ fontFamily: 'Geist Mono', fontSize: 13, color: '#a3a3a3' }}>{i + 1}</div>
                {step}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'background-clip',
    title: 'Background clip',
    description:
      'backgroundClip stops a background at the outer edge of the border, the padding box or the content box.',
    width: 640,
    height: 320,
    code: `// backgroundClip sets where a background stops: under the dashed border,
// inside it at the padding box, or behind the content only.

() => {
  const box = { display: 'flex', width: 136, height: 136, padding: 16, border: '8px dashed #171717', borderRadius: 16, boxSizing: 'border-box' }
  const content = { display: 'flex', flex: 1, border: '1px dashed rgba(255, 255, 255, 0.6)' }
  const clips = ['border-box', 'padding-box', 'content-box']
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', padding: '0 36px', boxSizing: 'border-box', backgroundColor: '#fff' }}>
      {clips.map((clip) => (
        <div key={clip} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ ...box, backgroundColor: '#0070f3', backgroundClip: clip }}>
            <div style={content} />
          </div>
          <div style={{ marginTop: 18, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{clip}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'mask-fade',
    title: 'Fade with a mask',
    description:
      'maskImage with a linear-gradient fades the bottom of a list that overflows its box.',
    width: 640,
    height: 320,
    code: `// maskImage: linear-gradient(...) fades out a list that overflows its
// box, instead of cutting the last row in half.

() => {
  const commits = [
    ['a452447', 'Satori CSS extensions'],
    ['24b6e98', 'Delete pnpm-store'],
    ['6c2b468', 'Use wuff for WOFF2'],
    ['e5952e1', 'Use harfrust for shaping'],
    ['4405da9', 'Use wasm-bindgen'],
    ['a5383db', 'Use Rust edition 2024'],
    ['672a828', 'Build layout.wasm in CI'],
  ]
  const list = (mask) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 270, height: 220, overflow: 'hidden', borderTop: '1px solid #ebebeb', maskImage: mask }}>
        {commits.map((commit) => (
          <div key={commit[0]} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid #ebebeb', fontSize: 15, color: '#171717', whiteSpace: 'nowrap' }}>
            <div style={{ fontFamily: 'Geist Mono', fontSize: 13, color: '#666', paddingTop: 2 }}>{commit[0]}</div>
            {commit[1]}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 18, fontFamily: 'Geist Mono', fontSize: 12, color: '#666' }}>{mask}</div>
    </div>
  )
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', backgroundColor: '#fff' }}>
      {list('none')}
      {list('linear-gradient(black 40%, transparent)')}
    </div>
  )
}
`,
  },
  {
    id: 'transform-origin',
    title: 'Transform origin',
    description:
      'The same rotate(25deg) about the center, the top left corner and the bottom right corner.',
    width: 640,
    height: 320,
    code: `// transformOrigin sets the point a transform turns around. Each square
// is rotate(25deg); the dashed outline is where it was, the dot the origin.

() => {
  const origins = [
    { value: 'center', x: 50, y: 50 },
    { value: 'top left', x: 0, y: 0 },
    { value: 'bottom right', x: 100, y: 100 },
  ]
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', backgroundColor: '#fff' }}>
      {origins.map((origin) => (
        <div key={origin.value} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', position: 'relative', width: 100, height: 100, margin: 30, border: '1px dashed #a3a3a3' }}>
            <div style={{ position: 'absolute', inset: -1, backgroundColor: 'rgba(23, 23, 23, 0.9)', transform: 'rotate(25deg)', transformOrigin: origin.value }} />
            <div style={{ position: 'absolute', left: origin.x - 6, top: origin.y - 6, width: 12, height: 12, borderRadius: 999, backgroundColor: '#0070f3', border: '2px solid #fff' }} />
          </div>
          <div style={{ marginTop: 8, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{origin.value}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'perspective-card',
    title: 'Perspective',
    description:
      'A card turned with rotateY inside a parent with perspective, next to the same card facing the viewer.',
    width: 640,
    height: 320,
    code: `// perspective on the parent gives 3D depth to rotateY() on the card.
// In satori this is approximated; satori/experimental draws it exactly.

() => {
  const card = (transform) => (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 200, height: 130, padding: 20, borderRadius: 14, border: '1px solid #ebebeb', backgroundColor: '#fff', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)', transform: transform }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#666' }}>
        <div>Library card</div>
        <div style={{ fontFamily: 'Geist Mono' }}>0427</div>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#171717', letterSpacing: -0.5 }}>Ada Lovelace</div>
    </div>
  )
  const caption = { marginTop: 30, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', backgroundColor: '#fafafa' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {card('none')}
        <div style={caption}>transform: none</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', perspective: 500 }}>
        {card('rotateY(-40deg)')}
        <div style={caption}>perspective: 500px; rotateY(-40deg)</div>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'image-rendering',
    title: 'Image rendering',
    description:
      'image-rendering: pixelated keeps pixel art as blocks; smooth interpolates when the image is scaled.',
    width: 640,
    height: 320,
    code: `// CSS Images 3 image-rendering. pixelated uses nearest-neighbor (PDF
// omits /Interpolate). smooth / high-quality interpolate (PDF /Interpolate true).

() => {
  const art =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADElEQVR4nGP4z4AEAA0BAQD2u9KzAAAAAElFTkSuQmCC'
  const tile = (mode, src, label) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <img
        src={src}
        width={120}
        height={120}
        style={{ imageRendering: mode, width: 120, height: 120 }}
      />
      <div style={{ marginTop: 16, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>{label}</div>
    </div>
  )
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: '100%', padding: '0 32px', boxSizing: 'border-box', backgroundColor: '#fff' }}>
      {tile('pixelated', art, 'pixelated')}
      {tile('smooth', art, 'smooth')}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div
          style={{
            width: 120,
            height: 120,
            imageRendering: 'smooth',
            backgroundImage: 'radial-gradient(circle at 30% 20%, #fde68a, #ea580c 55%, #7c2d12)',
          }}
        />
        <div style={{ marginTop: 16, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>smooth gradient</div>
      </div>
    </div>
  )
}
`,
  },
]

export default examples
