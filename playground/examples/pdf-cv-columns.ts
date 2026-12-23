import type { Example } from './types'

/** Two-column A4 CV with Material Icons. */
const example: Example = {
  id: 'pdf-cv-columns',
  title: 'Two-column CV',
  description:
    'A made-up A4 CV in two columns: skills and hobbies on the left, experience on the right. Material Icons for contact and hobbies.',
  width: 794,
  height: 1123,
  renderType: 'pdf',
  code: `// Two-column print CV. Ligatures in Material Icons draw the glyphs.
() => {
  const accent = '#f57c00'
  const ink = '#2d3436'
  const muted = '#7f8c8d'
  const band = '#2c3e50'
  const photo =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="125" height="125"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs><rect width="125" height="125" fill="url(#g)"/><circle cx="62" cy="48" r="22" fill="#fff"/><ellipse cx="62" cy="108" rx="40" ry="32" fill="#fff"/></svg>'
    )

  const Icon = ({ name, size = 18, color = accent }) => (
    <span style={{ fontFamily: 'Material Icons', fontSize: size, lineHeight: 1, color }}>
      {name}
    </span>
  )

  const Heading = ({ children, color = accent, rule = false }) => (
    <div style={{ display: 'flex', flexDirection: 'column', margin: '0 0 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', color }}>
          {children}
        </h2>
        <Icon name="play_arrow" size={16} color={color} />
      </div>
      {rule ? <hr style={{ width: '100%', border: 0, borderTop: '2px solid ' + ink, margin: '8px 0 0' }} /> : null}
    </div>
  )

  const Skill = ({ name, n }) => (
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 6 }}>{name}</div>
      <div style={{ display: 'flex', height: 7, backgroundColor: '#e5e7eb' }}>
        <div style={{ width: n + '%', backgroundColor: ink }} />
      </div>
    </div>
  )

  const Job = ({ title, dates, children }) => (
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 16, breakInside: 'avoid' }}>
      <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.8, textTransform: 'uppercase' }}>{title}</div>
      <div style={{ fontSize: 11, color: muted, margin: '2px 0 6px' }}>{dates}</div>
      <div style={{ fontSize: 12, lineHeight: 1.5, color: '#4b5563' }}>{children}</div>
    </div>
  )

  return (
    <Document title="CV — John Anderson" lang="en">
      <Page
        size="A4"
        style={{ padding: '36px 40px 40px', fontFamily: 'Geist', color: ink, backgroundColor: '#fff' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: band, color: '#fff', minHeight: 148 }}>
            <div style={{ display: 'flex', alignItems: 'center', padding: '18px 16px 18px 22px', flexShrink: 0 }}>
              <div
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 56,
                  border: '5px solid ' + accent,
                  overflow: 'hidden',
                  backgroundColor: '#fff',
                }}
              >
                <img src={photo} width={112} height={112} style={{ objectFit: 'cover' }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '16px 28px 16px 8px' }}>
              <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 1, lineHeight: 1, color: accent }}>JOHN</div>
              <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 1, lineHeight: 1, marginTop: 4 }}>ANDERSON</div>
              <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: 5, textTransform: 'uppercase', marginTop: 12 }}>
                Web developer
              </div>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 28px 10px 22px',
              backgroundColor: '#243447',
              color: '#fff',
              fontSize: 11,
            }}
          >
            {[
              ['call', '+123 456 789'],
              ['language', 'www.websitename.com'],
              ['location_on', 'Ur17, 11th Floor, Road Street NY 1234'],
            ].map(([icon, line]) => (
              <div key={line} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'Material Icons',
                    fontSize: 13,
                    color: '#fff',
                  }}
                >
                  {icon}
                </div>
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 36 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
            <Heading rule>About me</Heading>
            <p style={{ margin: '0 0 22px', fontSize: 12, lineHeight: 1.55, color: muted }}>
              Front-end developer with 11 years across product teams. I like tight visual
              systems, accessible HTML, and a layout that still works in print.
            </p>
            <Heading rule>My skills</Heading>
            <Skill name="Photoshop" n={92} />
            <Skill name="Illustrator" n={80} />
            <Skill name="Indesign" n={70} />
            <Skill name="MS Office" n={88} />
            <Skill name="HTML 5" n={95} />
            <Skill name="CSS" n={90} />
            <Heading>Hobbies</Heading>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 22, marginTop: 4 }}>
              {['flight', 'menu_book', 'sports_soccer', 'sports', 'music_note', 'edit', 'fitness_center', 'pool'].map(
                (name) => (
                  <div
                    key={name}
                    style={{
                      width: '22%',
                      height: 36,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'Material Icons',
                      fontSize: 28,
                      color: accent,
                    }}
                  >
                    {name}
                  </div>
                )
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#eceff1', padding: '18px 20px 8px' }}>
              <Heading rule>Experience</Heading>
              <Job title="Soft Design Studios" dates="2014 – 2018 Present">
                Lead front-end for the design system. Shipped the CV export that print and PDF share.
              </Job>
              <Job title="Web Tech Ltd" dates="2010 – 2014">
                Redesigned booking flows. Cut checkout time 22%. Introduced weekly design critiques.
              </Job>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#eceff1', padding: '18px 20px 8px' }}>
              <Heading rule>Education</Heading>
              <Job title="Certificate of Web Training" dates="2010 – 2013">
                Type, layout, and a semester on accessible document systems.
              </Job>
              <Job title="Bachelor of Art Director" dates="2007 – 2009">
                Visual communication. Thesis on print-to-screen grids.
              </Job>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 28 }}>
          <Heading rule>Reference</Heading>
          <div style={{ display: 'flex', gap: 24, paddingTop: 4 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', flex: 1, fontSize: 12, lineHeight: 1.5 }}>
                <div style={{ fontWeight: 700 }}>Mr. Michael Johns</div>
                <div style={{ color: muted }}>Manager / company</div>
                <div>T: +1 0123 456 789</div>
                <div>E: johnsanderson@gmail.com</div>
              </div>
            ))}
          </div>
        </div>
      </Page>
    </Document>
  )
}
`,
}

export default example
