import type { Category } from './types'

const category: Category = {
  id: 'layout',
  title: 'Layout',
  description:
    'Flexbox, block, grid and positioning, laid out like browsers do.',
  examples: [
    {
      id: 'block',
      title: 'Block layout',
      description:
        'Children of a block container stack vertically and fill its width.',
      code: `// Children of a block container stack vertically and fill its width, and
// the vertical margins between them collapse, like in browsers.

<div
  style={{
    display: 'block',
    height: '100%',
    width: '100%',
    padding: '40px 56px',
    boxSizing: 'border-box',
    backgroundColor: '#fbfcfd',
    color: '#0f172a',
  }}
>
  <div style={{ fontSize: 17, fontWeight: 700, color: '#0369a1', marginBottom: 24 }}>
    Changelog
  </div>
  {/* The 24px margins above and below collapse into one. */}
  <h1
    style={{
      fontSize: 44,
      lineHeight: 1.1,
      letterSpacing: -1.5,
      margin: '24px 0 16px',
    }}
  >
    PDF exports now embed every font you use
  </h1>
  <p
    style={{
      fontSize: 20,
      lineHeight: 1.5,
      color: '#475569',
      margin: '16px 0 32px',
    }}
  >
    Exported documents look the same on any machine, even one without your
    typefaces installed. Only the glyphs you use are included.
  </p>
  <div
    style={{
      display: 'flex',
      gap: 16,
      paddingTop: 16,
      borderTop: '1px solid #e2e8f0',
      fontSize: 17,
      color: '#64748b',
    }}
  >
    <span style={{ color: '#0f172a', fontWeight: 700 }}>Version 4.1</span>
    <span>October 14, 2026</span>
  </div>
</div>
`,
    },
    {
      id: 'grid',
      title: 'Grid',
      description: 'Named grid areas, fr tracks, minmax() and spanning items.',
      code: `// Place items in named grid areas, and size tracks with fr, minmax()
// and repeat(), like in browsers.

() => {
  function Tile({ area, children, style }) {
    return (
      <div
        style={{
          gridArea: area,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 20,
          borderRadius: 16,
          backgroundColor: '#1e293b',
          ...style,
        }}
      >
        {children}
      </div>
    )
  }

  function Label({ children }) {
    return <div style={{ fontSize: 16, color: '#94a3b8' }}>{children}</div>
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gridTemplateRows: 'repeat(2, 1fr)',
        gridTemplateAreas: '"hero hero builds uptime" "hero hero regions regions"',
        gap: 16,
        height: '100%',
        width: '100%',
        padding: 32,
        boxSizing: 'border-box',
        backgroundColor: '#0f172a',
        color: 'white',
      }}
    >
      <Tile
        area="hero"
        style={{ backgroundColor: '#c7d2fe', color: '#1e1b4b' }}
      >
        <div style={{ fontSize: 16, fontWeight: 700, color: '#4338ca' }}>
          Satori
        </div>
        <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 }}>
          CSS Grid, with named areas
        </div>
      </Tile>
      <Tile area="builds">
        <Label>Build time</Label>
        <div style={{ fontSize: 40, fontWeight: 700 }}>1.2s</div>
      </Tile>
      <Tile area="uptime">
        <Label>Uptime</Label>
        <div style={{ fontSize: 40, fontWeight: 700 }}>99.9%</div>
      </Tile>
      <Tile area="regions">
        <Label>42 regions</Label>
        {/* As many 14px columns as fit, stretched to fill the row. */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(14px, 1fr))',
            gap: 6,
          }}
        >
          {Array.from({ length: 42 }, (_, i) => (
            <div
              key={i}
              style={{
                height: 14,
                borderRadius: 4,
                backgroundColor: i % 5 === 2 ? '#a5b4fc' : '#334155',
              }}
            />
          ))}
        </div>
      </Tile>
    </div>
  )
}
`,
    },
    {
      id: 'grid-lanes',
      title: 'Grid lanes',
      description:
        'Waterfall columns with display: grid-lanes. HTML mode may differ if the browser has no Grid Lanes.',
      code: `// Grid Lanes (CSS Grid Level 3): tracks in one axis, packing in the other.
// Items go into the shortest column. Chromium HTML mode may not match Satori.

() => {
  const cards = [
    ['Dawn', 72, '#1e3a5f'],
    ['Harbor', 120, '#0f766e'],
    ['Ridge', 88, '#7c2d12'],
    ['Glass', 56, '#1e1b4b'],
    ['Field', 104, '#365314'],
    ['Ember', 64, '#9a3412'],
    ['Mist', 96, '#334155'],
    ['Coral', 48, '#9f1239'],
  ]
  return (
    <div
      style={{
        display: 'grid-lanes',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 12,
        width: '100%',
        height: '100%',
        padding: 24,
        boxSizing: 'border-box',
        backgroundColor: '#0c0a09',
      }}
    >
      {cards.map(([title, height, color]) => (
        <div
          key={title}
          style={{
            height,
            borderRadius: 12,
            padding: 12,
            backgroundColor: color,
            color: 'white',
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          {title}
        </div>
      ))}
    </div>
  )
}
`,
    },
    {
      id: 'grid-lanes-brick',
      title: 'Grid lanes rows',
      description:
        'Brick packing: grid-template-rows sets the lanes; items stack along the inline axis.',
      code: `// Rows as lanes: items pack left to right into the shortest row.

() => {
  const cards = [
    [90, '#1d4ed8'], [140, '#0f766e'], [70, '#b45309'],
    [110, '#7c3aed'], [60, '#be123c'], [160, '#365314'],
    [80, '#0e7490'], [120, '#9a3412'],
  ]
  return (
    <div
      style={{
        display: 'grid-lanes',
        gridTemplateRows: 'repeat(3, 1fr)',
        gap: 10,
        width: '100%',
        height: '100%',
        padding: 24,
        boxSizing: 'border-box',
        backgroundColor: '#fafafa',
      }}
    >
      {cards.map(([width, color], i) => (
        <div
          key={i}
          style={{
            width,
            borderRadius: 10,
            backgroundColor: color,
          }}
        />
      ))}
    </div>
  )
}
`,
    },
    {
      id: 'flexbox',
      title: 'Flexbox',
      description:
        'Wrapping, gaps, growing and shrinking items, and alignment in a toolbar and a tag cloud.',
      code: `// Flexbox: the search field grows to fill the toolbar while the buttons
// keep their size, and tags wrap onto new lines with even gaps.

() => {
  const tags = [
    ['Design systems', 24], ['Typography', 18], ['Accessibility', 31],
    ['Color', 12], ['Motion', 9], ['Layout', 27], ['Icons', 15],
    ['Dark mode', 8], ['Forms', 22], ['Data tables', 6], ['Onboarding', 11],
    ['Empty states', 5],
  ]

  function Note({ children }) {
    return <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#a8a29e' }}>{children}</div>
  }

  function Button({ children, primary }) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
          height: 44,
          padding: '0 18px',
          borderRadius: 10,
          fontSize: 16,
          fontWeight: primary ? 700 : 400,
          color: primary ? 'white' : '#44403c',
          backgroundColor: primary ? '#ea580c' : 'white',
          border: primary ? '1px solid #ea580c' : '1px solid #e7e5e4',
        }}
      >
        {children}
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
        width: '100%',
        height: '100%',
        padding: '36px 40px',
        boxSizing: 'border-box',
        backgroundColor: '#f6f5f1',
        color: '#1c1917',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Note>search: flexGrow 1 · buttons: flexShrink 0</Note>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, height: 44, padding: '0 14px', borderRadius: 10, backgroundColor: 'white', border: '1px solid #e7e5e4', color: '#a8a29e', fontSize: 16 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a8a29e" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            Search 2,481 articles
          </div>
          <Button>Filter</Button>
          <Button>Sort: Newest</Button>
          <Button primary>New article</Button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Note>flexWrap: wrap · gap: 10</Note>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {tags.map(([name, count], i) => (
            <div
              key={name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 999,
                fontSize: 15,
                backgroundColor: i === 2 ? '#1c1917' : 'white',
                color: i === 2 ? 'white' : '#292524',
                border: i === 2 ? '1px solid #1c1917' : '1px solid #e7e5e4',
              }}
            >
              {name}
              <span style={{ fontSize: 13, color: '#a8a29e' }}>{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', fontSize: 15, color: '#78716c' }}>
        <span>12 of 40 tags · Accessibility selected</span>
        <Note>justifyContent: space-between</Note>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'positioning',
      title: 'Positioning',
      description:
        'Absolute and relative positioning with zIndex: stacked cards, badges and an avatar group.',
      code: `// position: absolute places elements against their nearest positioned
// ancestor, and zIndex decides which one is drawn on top.

() => {
  const people = [
    ['ML', '#f472b6', '#c026d3'], ['JR', '#38bdf8', '#2563eb'],
    ['AK', '#fbbf24', '#ea580c'], ['TS', '#4ade80', '#0d9488'],
  ]

  function Avatar({ initials, from, to, size, style }) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          borderRadius: size,
          backgroundImage: 'linear-gradient(135deg, ' + from + ', ' + to + ')',
          fontSize: size * 0.36,
          fontWeight: 700,
          color: 'white',
          ...style,
        }}
      >
        {initials}
      </div>
    )
  }

  function Caption({ children }) {
    return <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#71717a' }}>{children}</div>
  }

  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        padding: '44px 48px',
        boxSizing: 'border-box',
        gap: 56,
        backgroundColor: '#09090b',
        color: '#fafafa',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1 }}>
        <Caption>position: absolute · zIndex: 3, 2, 1</Caption>
        <div style={{ display: 'flex', position: 'relative', height: 200 }}>
          {[2, 1, 0].map((i) => (
            <div
              key={i}
              style={{
                position: 'absolute', top: 56 - i * 18, left: i * 18, right: i * 18, height: 120,
                zIndex: 3 - i,
                borderRadius: 16,
                border: '1px solid #3f3f46',
                backgroundColor: ['#27272a', '#1f1f23', '#18181b'][i],
                boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
              }}
            />
          ))}
          <div style={{ display: 'flex', position: 'absolute', top: 56, left: 0, right: 0, height: 120, zIndex: 4, alignItems: 'center', gap: 16, padding: '0 22px' }}>
            <Avatar initials="ML" from="#f472b6" to="#c026d3" size={48} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>Maya Lin replied</div>
              <div style={{ fontSize: 15, color: '#a1a1aa' }}>Looks great, ship it on Monday.</div>
            </div>
            <div style={{ fontSize: 13, color: '#71717a' }}>2m</div>
          </div>
        </div>
        <div style={{ fontSize: 15, color: '#a1a1aa' }}>3 new notifications</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: 260 }}>
        <Caption>badges: absolute, top / right</Caption>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, height: 120 }}>
          <div style={{ display: 'flex', position: 'relative' }}>
            <Avatar initials="JR" from="#38bdf8" to="#2563eb" size={88} />
            <div style={{ display: 'flex', position: 'absolute', top: -4, right: -6, alignItems: 'center', justifyContent: 'center', minWidth: 28, height: 28, padding: '0 8px', borderRadius: 14, backgroundColor: '#ef4444', border: '3px solid #09090b', fontSize: 14, fontWeight: 700 }}>
              12
            </div>
            <div style={{ display: 'flex', position: 'absolute', bottom: 2, right: 2, width: 24, height: 24, borderRadius: '50%', backgroundColor: '#22c55e', border: '4px solid #09090b' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 20, fontWeight: 700 }}>Jonah Reyes</div>
            <div style={{ fontSize: 15, color: '#22c55e' }}>Online</div>
          </div>
        </div>
        <Caption>overlap: marginLeft -14 · zIndex</Caption>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {people.map(([initials, from, to], i) => (
            <Avatar
              key={initials}
              initials={initials}
              from={from}
              to={to}
              size={48}
              style={{ position: 'relative', zIndex: 10 - i, marginLeft: i ? -14 : 0, border: '3px solid #09090b' }}
            />
          ))}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, marginLeft: -14, borderRadius: 24, backgroundColor: '#27272a', border: '3px solid #09090b', fontSize: 15, color: '#d4d4d8' }}>
            +5
          </div>
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'bento',
      title: 'Bento grid',
      description:
        'A service dashboard in bento tiles, placed by grid auto-flow with row and column spans.',
      width: 800,
      height: 480,
      code: `// A bento grid: tiles span several columns or rows, and grid auto-flow
// packs them into a 4 × 3 grid in source order.

() => {
  function Tile({ span, children, style }) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 20,
          borderRadius: 20,
          backgroundColor: 'white',
          border: '1px solid #e7e2d6',
          ...span,
          ...style,
        }}
      >
        {children}
      </div>
    )
  }

  function Label({ children, color }) {
    return <div style={{ fontSize: 15, color: color || '#77725f' }}>{children}</div>
  }

  const bars = [38, 52, 44, 61, 57, 72, 66, 84, 79, 96]
  const deploys = [['Mon', 2], ['Tue', 4], ['Wed', 3], ['Thu', 5], ['Fri', 0]]
  const shades = ['#ebe7dc', '#d9e6c8', '#c4dba8', '#6f9a7f', '#2f5c47', '#14352a']

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        gap: 12,
        width: '100%',
        height: '100%',
        padding: 24,
        boxSizing: 'border-box',
        backgroundColor: '#f4f1ea',
        color: '#1a1a17',
      }}
    >
      <Tile span={{ gridColumn: 'span 2', gridRow: 'span 2' }} style={{ backgroundColor: '#14352a', border: 'none', color: '#ecfccb' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#a3e635' }}>Checkout API</div>
          <Label color="#7fa38f">Requests, last 10 days</Label>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 110 }}>
            {bars.map((h, i) => (
              <div key={i} style={{ flex: 1, height: h + '%', borderRadius: 4, backgroundColor: i === bars.length - 1 ? '#a3e635' : '#2f5c47' }} />
            ))}
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1 }}>
            Traffic up 31% since the winter sale began
          </div>
        </div>
      </Tile>
      <Tile>
        <Label>Latency</Label>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
          <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>38</span>
          <span style={{ fontSize: 18, color: '#77725f' }}>ms p95</span>
        </div>
      </Tile>
      <Tile span={{ gridRow: 'span 2' }} style={{ backgroundColor: '#d9f99d', border: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>No alerts</div>
          <Label color="#4d7c0f">All checks passing</Label>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 15 }}>
          {[['Error rate', '0.02%'], ['Card declines', '1.4%'], ['Cache hits', '97%']].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '1px solid #a3c96a' }}>
              <span>{k}</span>
              <span style={{ fontWeight: 700 }}>{v}</span>
            </div>
          ))}
        </div>
      </Tile>
      <Tile>
        <Label>Uptime, 90 days</Label>
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>99.99%</div>
      </Tile>
      <Tile span={{ gridColumn: 'span 3' }} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Label>Deploys this week</Label>
          <div style={{ fontSize: 20, fontWeight: 700 }}>14 shipped, none rolled back</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {deploys.map(([day, n]) => (
            <div key={day} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 10, fontSize: 16, fontWeight: 700, backgroundColor: shades[n], color: n > 2 ? '#ecfccb' : '#55704a' }}>
                {n}
              </div>
              <div style={{ fontSize: 12, color: '#77725f' }}>{day}</div>
            </div>
          ))}
        </div>
      </Tile>
      <Tile style={{ backgroundColor: '#1a1a17', border: 'none', color: 'white' }}>
        <Label color="#a3a094">Regions</Label>
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>42</div>
      </Tile>
    </div>
  )
}
`,
    },
    {
      id: 'floats',
      title: 'Floats',
      description:
        'A drop cap and a pull quote floated beside an article, with the text wrapping around them.',
      width: 800,
      height: 520,
      code: `// Floats: a drop cap floats left and a pull quote floats right, and the
// lines of the paragraphs wrap around them like in a magazine.

<div
  style={{
    display: 'block',
    width: '100%',
    height: '100%',
    padding: '40px 56px',
    boxSizing: 'border-box',
    backgroundColor: '#fbf8f3',
    color: '#26221c',
  }}
>
  <div style={{ fontSize: 16, fontWeight: 700, color: '#b4532a' }}>
    Essay · Cities
  </div>
  <h1 style={{ margin: '10px 0 22px', fontSize: 40, lineHeight: 1.08, letterSpacing: -1.2 }}>
    The quiet return of the neighborhood bakery
  </h1>
  <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: '#3d372e' }}>
    <span
      style={{
        float: 'left',
        margin: '6px 12px 0 0',
        fontSize: 78,
        lineHeight: 0.8,
        fontWeight: 700,
        color: '#b4532a',
      }}
    >
      B
    </span>
    efore sunrise, the street smells of butter and burnt sugar. The ovens on
    Calder Lane were lit at three, as they have been for most of a century,
    and by six a line has formed outside: nurses off the night shift, a
    cyclist with a wet jacket, two students splitting a loaf still warm from the rack.
  </p>
  <p style={{ margin: '14px 0 0', fontSize: 16, lineHeight: 1.6, color: '#3d372e' }}>
    <span
      style={{
        float: 'right',
        width: 230,
        margin: '4px 0 8px 28px',
        padding: '14px 0',
        borderTop: '3px solid #26221c',
        borderBottom: '1px solid #26221c',
        fontSize: 22,
        lineHeight: 1.3,
        fontWeight: 700,
        letterSpacing: -0.4,
        color: '#26221c',
      }}
    >
      “People don't come for the bread. They come to be known by name.”
    </span>
    Small bakeries were supposed to vanish, squeezed out by supermarkets and
    rising rents. Instead, a new generation of bakers is reopening shuttered
    storefronts, milling local grain and selling out by noon. They keep
    hours that suit the dough rather than the customer, and the customers,
    it turns out, don't mind. What they sell is a ritual as much as a
    product: a reason to walk somewhere, every morning, and be greeted.
  </p>
</div>
`,
    },
    {
      id: 'lists',
      title: 'Lists',
      description:
        'Ordered and unordered lists with nested items and different marker styles, as release notes.',
      code: `// Lists with markers: ordered and unordered, nested, with
// listStyleType values like decimal-leading-zero, circle and strings.

() => {
  function Heading({ children, type }) {
    return (
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid #e2e8f0' }}>
        <span style={{ fontSize: 17, fontWeight: 700, color: '#0f766e' }}>{children}</span>
        <span style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#94a3b8' }}>{type}</span>
      </div>
    )
  }

  const item = { margin: '0 0 6px', paddingLeft: 6 }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: '36px 48px',
        boxSizing: 'border-box',
        backgroundColor: 'white',
        color: '#0f172a',
        fontSize: 16,
        lineHeight: 1.45,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 24 }}>
        <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>Release 4.2</span>
        <span style={{ fontSize: 16, color: '#64748b' }}>December 16, 2026</span>
      </div>
      <div style={{ display: 'flex', gap: 48 }}>
        <div style={{ display: 'block', flex: 1.2 }}>
          <Heading type="decimal-leading-zero › circle">New</Heading>
          <ol style={{ margin: 0, paddingLeft: 28, listStyleType: 'decimal-leading-zero' }}>
            <li style={item}>Offline mode for projects and comments</li>
            <li style={item}>
              Faster search
              <ul style={{ margin: '4px 0 2px', paddingLeft: 22, listStyleType: 'circle', color: '#475569' }}>
                <li style={item}>Results while you type</li>
                <li style={item}>Filters for author and date</li>
              </ul>
            </li>
            <li style={item}>Keyboard shortcuts for every action</li>
            <li style={item}>Export boards as PDF</li>
          </ol>
        </div>
        <div style={{ display: 'block', flex: 1 }}>
          <Heading type={'"→ "'}>Fixed</Heading>
          <ul style={{ margin: '0 0 22px', paddingLeft: 22, listStyleType: '"→ "' }}>
            <li style={item}>Dates in the wrong time zone</li>
            <li style={item}>Blurry avatars on large screens</li>
            <li style={item}>Duplicate email notifications</li>
          </ul>
          <Heading type="lower-alpha">To upgrade</Heading>
          <ol style={{ margin: 0, paddingLeft: 24, listStyleType: 'lower-alpha' }}>
            <li style={item}>Back up your workspace</li>
            <li style={item}>Run the migration</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
`,
    },
  ],
}

export default category
