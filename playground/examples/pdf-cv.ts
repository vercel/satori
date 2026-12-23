import type { Example } from './types'

/** Sample A4 CV: sidebar on the right, first page only; main column flows. */
const example: Example = {
  id: 'pdf-cv',
  title: 'Paged CV',
  description:
    'A made-up A4 CV. The sidebar is on the right on page 1. The main column fills the page and continues.',
  width: 794,
  height: 1123,
  renderType: 'pdf',
  code: `// Print CV: main column flows across pages. Sidebar is on the right, page 1 only.
() => {
  const C = '#E51B88'
  const ink = '#1c1917'
  const muted = '#57534e'
  const photo =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="125" height="125"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9a8d4"/><stop offset="1" stop-color="#9d174d"/></linearGradient></defs><rect width="125" height="125" fill="url(#g)"/><circle cx="62" cy="48" r="22" fill="#fff"/><ellipse cx="62" cy="108" rx="40" ry="32" fill="#fff"/></svg>'
    )
  const cover = (color) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220"><rect width="400" height="220" fill="' +
        color +
        '"/></svg>'
    )
  function generateFakeQR({
    size = 256,
    modules = 29,
    seed = 0x4d495241,
    foreground = '#000',
    background = '#fff',
    quietZone = 4,
  } = {}) {
    let state = seed >>> 0
    function random() {
      state = (state * 1664525 + 1013904223) >>> 0
      return state / 4294967296
    }
    const matrix = Array.from({ length: modules }, () => Array(modules).fill(null))
    function finder(x, y) {
      for (let dy = -1; dy <= 7; dy++) {
        for (let dx = -1; dx <= 7; dx++) {
          const px = x + dx
          const py = y + dy
          if (px < 0 || py < 0 || px >= modules || py >= modules) continue
          if (dx === -1 || dy === -1 || dx === 7 || dy === 7) {
            matrix[py][px] = false
            continue
          }
          const edge = dx === 0 || dy === 0 || dx === 6 || dy === 6
          const center = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
          matrix[py][px] = edge || center
        }
      }
    }
    finder(0, 0)
    finder(modules - 7, 0)
    finder(0, modules - 7)
    for (let i = 8; i < modules - 8; i++) {
      matrix[6][i] = i % 2 === 0
      matrix[i][6] = i % 2 === 0
    }
    function alignment(cx, cy) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x >= modules || y >= modules) continue
          matrix[y][x] = Math.max(Math.abs(dx), Math.abs(dy)) !== 1
        }
      }
    }
    if (modules >= 25) alignment(modules - 7, modules - 7)
    for (let y = 0; y < modules; y++) {
      for (let x = 0; x < modules; x++) {
        if (matrix[y][x] === null) matrix[y][x] = random() > 0.5
      }
    }
    const total = modules + quietZone * 2
    const rects = []
    for (let y = 0; y < modules; y++) {
      for (let x = 0; x < modules; x++) {
        if (matrix[y][x]) {
          rects.push(
            '<rect x="' +
              (x + quietZone) +
              '" y="' +
              (y + quietZone) +
              '" width="1" height="1"/>'
          )
        }
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 ' +
      total +
      ' ' +
      total +
      '" shape-rendering="crispEdges"><rect width="' +
      total +
      '" height="' +
      total +
      '" fill="' +
      background +
      '"/><g fill="' +
      foreground +
      '">' +
      rects.join('') +
      '</g></svg>'
    )
  }
  const qr =
    'data:image/svg+xml,' +
    encodeURIComponent(generateFakeQR({ size: 128, quietZone: 2 }))
  const dotSrc =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"><circle cx="9" cy="9" r="5" fill="#E51B88" stroke="#faf8f5" stroke-width="4"/></svg>'
    )
  const h2 = {
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    margin: '0 0 8px',
    opacity: 0.9,
  }
  const Meter = ({ n }) => (
    <div style={{ display: 'flex', gap: 2, width: 64, height: 8, marginLeft: 'auto' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: 8,
            borderRadius: 1,
            background: i <= n ? '#fff' : 'rgba(255,255,255,0.3)',
          }}
        />
      ))}
    </div>
  )
  const Icon = ({ name }) => (
    <div
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: C,
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Material Icons',
        lineHeight: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {name}
    </div>
  )
  const Job = ({ company, role, dates, children, last, first }) => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'stretch',
        breakInside: 'avoid',
        marginBottom: last ? 32 : 0,
      }}
    >
      <div
        style={{
          width: 28,
          marginRight: 10,
          flexShrink: 0,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            zIndex: 0,
            top: first ? 9 : 0,
            bottom: last ? 8 : 0,
            left: 13,
            width: 2,
            backgroundColor: C,
          }}
        />
        <img
          src={dotSrc}
          width={18}
          height={18}
          style={{ position: 'relative', zIndex: 1 }}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: children ? 'space-between' : 'flex-start', flexDirection: children ? 'row' : 'column' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontWeight: 700, lineHeight: '18px' }}>{company}</div>
            {role ? <div style={{ fontSize: 12, color: muted }}>{role}</div> : null}
          </div>
          <div style={{ fontSize: 11, color: muted, marginLeft: children ? 12 : 0, marginTop: children ? 0 : 2, fontFamily: 'Geist Mono' }}>{dates}</div>
        </div>
        <div
          style={{
            paddingTop: 6,
            paddingBottom: last ? 8 : 20,
            fontSize: 12,
            lineHeight: 1.45,
            color: ink,
          }}
        >
          {children || ' '}
        </div>
      </div>
    </div>
  )
  return (
    <Document title="CV — Mira Holm" lang="en">
      <style>{\`
        @page { size: A4; background-color: #faf8f5; }
      \`}</style>
      <div
        style={{
          display: 'flow-root',
          width: 794,
          fontFamily: 'Geist',
          fontSize: 12,
          color: ink,
        }}
      >
        <div
          style={{
            float: 'right',
            width: 262,
            height: '100vh',
            minHeight: '100vh',
            maxHeight: '100vh',
            overflow: 'hidden',
            boxSizing: 'border-box',
            padding: '38px 19px',
            marginLeft: 32,
            backgroundImage: 'linear-gradient(180deg, #E51B88 0%, #9d174d 100%)',
            color: '#fff',
            fontSize: 11,
            lineHeight: 1.35,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, alignItems: 'center', textAlign: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.6, marginBottom: 4 }}>Velora</div>
            <div style={{ fontSize: 10, letterSpacing: 0.4, opacity: 0.9 }}>Find the right match</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              flex: 1,
              minHeight: 0,
            }}
          >
            <h2 style={h2}>Contact</h2>
            <Link href="mailto:mira.holm@example.com" style={{ color: '#fff', marginBottom: 2 }}>
              mira.holm@example.com
            </Link>
            <div style={{ marginBottom: 10 }}>+46 70 123 45 67</div>
            <h2 style={h2}>Top skills</h2>
            {[
              ['Figma', 5],
              ['Design systems', 5],
              ['User research', 4],
              ['CSS', 4],
              ['Proto', 3],
            ].map(([name, n]) => (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span>{name}</span>
                <Meter n={n} />
              </div>
            ))}
            <h2 style={{ ...h2, marginTop: 8 }}>Languages</h2>
            <div style={{ marginBottom: 3 }}><b>Swedish</b>  Native</div>
            <div style={{ marginBottom: 3 }}><b>English</b>  Full working</div>
            <div style={{ marginBottom: 3 }}><b>German</b>  Limited working</div>
            <div style={{ marginBottom: 10 }}><b>French</b>  Minimum working</div>
            <h2 style={h2}>Availability</h2>
            <div style={{ marginBottom: 8 }}>From 1 April 2027</div>
            <h2 style={h2}>Workplace</h2>
            <div style={{ marginBottom: 4 }}>Hybrid near Stockholm, 25 km</div>
            <div
              style={{
                borderRadius: 8,
                overflow: 'hidden',
                marginBottom: 8,
                width: '100%',
                aspectRatio: '16 / 9',
              }}
            >
              <Map
                center={[59.3293, 18.0686]}
                zoom={8}
                width={224}
                height={126}
                color={C}
                label="Stockholm"
                labelColor="#fff"
                raster
                rasterLabels={false}
                geojson={{
                  type: 'Feature',
                  properties: { subType: 'Circle', radius: 25000 },
                  geometry: { type: 'Point', coordinates: [18.0686, 59.3293] },
                }}
              />
            </div>
            <h2 style={h2}>Work extent</h2>
            <div style={{ marginBottom: 8 }}>Full time</div>
            <h2 style={h2}>GitHub</h2>
            <Link href="https://github.com/example" style={{ color: '#fff', marginBottom: 8 }}>
              github.com/mira-holm
            </Link>
            <h2 style={h2}>Statistics</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span>Average rating</span>
              <span style={{ marginLeft: 'auto', fontWeight: 700 }}>8,4 / 10</span>
            </div>
            <div>1 240 hours in Velora</div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                backgroundColor: '#fff',
                borderRadius: 8,
                overflow: 'hidden',
                marginBottom: 6,
                maskImage: 'url("' + qr + '")',
                maskSize: '100% 100%',
                maskRepeat: 'no-repeat',
                maskMode: 'luminance',
              }}
            />
            <Link href="https://velora.example" style={{ color: '#fff', fontSize: 9, textAlign: 'center' }}>
              View full profile on velora.example
            </Link>
            <div style={{ fontSize: 9, opacity: 0.85, marginTop: 4 }}>Powered by Velora Ltd</div>
          </div>
        </div>
        <div
          style={{
            display: 'block',
            padding: 38,
            boxDecorationBreak: 'clone',
          }}
        >
          <div
            style={{
              display: 'flex',
              padding: 16,
              marginBottom: 16,
              backgroundColor: '#fff',
              borderRadius: 10,
              borderLeft: '4px solid ' + C,
              boxShadow: '0 1px 0 rgba(28,25,23,0.06)',
              breakInside: 'avoid',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h2 style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase' }}>Recommended by Northwind</h2>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: muted }}>
                "Mira turns messy briefs into clear product stories." — Kim Vale, Velora
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <img src={photo} width={72} height={72} style={{ borderRadius: 36, objectFit: 'cover' }} />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <h1 style={{ margin: 0, fontSize: 36, fontWeight: 700, letterSpacing: -1.2 }}>Mira Holm</h1>
              <div style={{ fontSize: 13, color: muted }}>Product designer · 34 years</div>
            </div>
          </div>
          <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: '12px 0 6px' }}>Pitch</h2>
          <p style={{ margin: '0 0 8px', lineHeight: 1.5 }}>
            Product designer with 11 years across SaaS, hiring platforms and civic tools.
            I pair research with tight visual systems. Portfolio is below.
          </p>
          <p style={{ margin: '0 0 16px', lineHeight: 1.5 }}>
            I like constraints: A4, a sidebar, and a timeline that must survive page breaks.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, breakInside: 'avoid', breakAfter: 'avoid' }}>
            <Icon name="work" />
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0 }}>Work experience</h2>
          </div>
          <div style={{ display: 'block' }}>
            <Job first company="Northwind Labs" role="Staff product designer" dates="Mar 2023 — ongoing">
              Lead design for the matching engine. Built a token system, ran 18 interviews,
              and shipped a CV export that print and PDF share. Mentored three designers.
            </Job>
            <Job company="Fjordline" role="Senior product designer" dates="Jan 2020 — Feb 2023 · 3 yrs 1 mo">
              Redesigned booking flows. Cut checkout time 22%. Introduced weekly design critiques
              and a living Figma library used by engineering. Ran service blueprints with ops.
            </Job>
            <Job company="Harbor Civic" role="Product designer" dates="Jun 2017 — Dec 2019 · 2 yrs 6 mo">
              Case handling for permits. Accessibility review (WCAG 2.1 AA). Mapped 40
              staff journeys and replaced a 12-step form with three.
            </Job>
            <Job company="Pixel & Pine" role="Designer" dates="Aug 2014 — May 2017 · 2 yrs 9 mo">
              Brand and web for Nordic startups. Illustration, motion, and a small design ops kit.
            </Job>
            <Job company="Studio Kite (freelance)" role="Visual designer" dates="2012 — 2014" last>
              Posters, identity, and a magazine that still uses the grid.
            </Job>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 10px', breakInside: 'avoid', breakAfter: 'avoid' }}>
            <Icon name="school" />
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0 }}>Education</h2>
          </div>
          <div style={{ display: 'block' }}>
            <Job first company="MFA Interaction design" role="Konstfack, Stockholm" dates="2012 — 2014">
              Thesis on print-to-screen systems for public services.
            </Job>
            <Job company="BFA Graphic design" role="HDK-Valand, Gothenburg" dates="2009 — 2012" last>
              Type, image, and a semester in Berlin.
            </Job>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 10px', breakInside: 'avoid', breakAfter: 'avoid' }}>
            <Icon name="emoji_events" />
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0 }}>Awards and achievements</h2>
          </div>
          <div style={{ display: 'block' }}>
            <Job first company="Swedish Design Awards — shortlist" role="Harbor Civic" dates="12 May 2024">
              Public-service form redesign. Three steps instead of twelve.
            </Job>
            <Job company="Core77 Design Awards — notable" role="Fjordline booking" dates="2022">
              Checkout cut by 22%. Jury note on the living Figma library.
            </Job>
            <Job company="European Design Awards — bronze" role="Konstfack thesis" dates="2014" last>
              Print-to-screen systems for public services.
            </Job>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 10px', breakInside: 'avoid', breakAfter: 'avoid' }}>
            <Icon name="verified" />
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0 }}>Certificates</h2>
          </div>
          <div style={{ display: 'block' }}>
            <Job first company="NN/g UX Certification" role="Nielsen Norman Group" dates="2021" />
            <Job company="IAAP CPACC" role="Accessibility" dates="2022" last />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 10px', breakInside: 'avoid', breakAfter: 'avoid' }}>
            <Icon name="sports" />
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0 }}>Hobbies</h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {[
              ['40 m', 'Amateur radio', 'Night nets, QRP, and a small shack in the attic.'],
              ['Ink', 'Linocut', 'Posters for local gigs. Two colours, one block.'],
              ['Trail', 'Winter walks', 'Tyresta on Sundays. Sketchbook in the pack.'],
              ['Type', 'Letterpress', 'A tabletop press and a drawer of wood type.'],
            ].map(([tag, title, line]) => (
              <div
                key={title}
                style={{
                  width: 210,
                  backgroundColor: '#fff',
                  borderRadius: 10,
                  border: '1px solid #e7e0d4',
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  breakInside: 'avoid',
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: C }}>{tag}</div>
                <div style={{ fontWeight: 700, margin: '4px 0 4px' }}>{title}</div>
                <div style={{ fontSize: 12, lineHeight: 1.4, color: muted }}>{line}</div>
              </div>
            ))}
          </div>
          <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: '8px 0' }}>Skills</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {['Figma', 'Design systems', 'User research', 'CSS', 'Proto', 'HTML', 'A11y', 'Workshop', 'Copy', 'Satori'].map(
              (name) => (
                <div
                  key={name}
                  style={{
                    backgroundColor: C,
                    color: '#fff',
                    borderRadius: 999,
                    padding: '6px 14px',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {name}
                </div>
              )
            )}
          </div>
          <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: '8px 0' }}>Languages</h2>
          <div style={{ columnCount: 2, columnGap: 16, fontSize: 12, marginBottom: 16 }}>
            <div style={{ marginBottom: 6 }}>Swedish — Native</div>
            <div style={{ marginBottom: 6 }}>English — Full working</div>
            <div style={{ marginBottom: 6 }}>German — Limited working</div>
            <div style={{ marginBottom: 6 }}>French — Minimum working</div>
            <div style={{ marginBottom: 6 }}>Norwegian — Full working</div>
            <div>Danish — Limited working</div>
          </div>
          <h2 id="portfolio" style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.8, textTransform: 'uppercase', margin: '8px 0 6px' }}>
            Portfolio
          </h2>
          <div style={{ marginBottom: 8, color: muted }}>Selected covers. Open a card on Velora for all slides.</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              ['Matching UI', '#0070f3'],
              ['Civic permits', '#7820bc'],
              ['Booking', '#e5484d'],
              ['Design tokens', '#0f766e'],
            ].map(([title, color]) => (
              <div
                key={title}
                style={{
                  width: 220,
                  backgroundColor: '#fff',
                  borderRadius: 10,
                  border: '1px solid #e7e0d4',
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  breakInside: 'avoid',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{title}</div>
                <img src={cover(color)} width={204} height={112} style={{ borderRadius: 6 }} />
                <Link href="https://velora.example" style={{ color: C, fontSize: 11, marginTop: 6 }}>
                  View whole portfolio on Velora
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Document>
  )
}
`,
}

export default example
