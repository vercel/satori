import type { Category } from './types'

const category: Category = {
  id: 'typography',
  title: 'Typography',
  description: 'Fonts, weights, wrapping, fitting and text effects.',
  examples: [
    {
      id: 'languages-emoji',
      title: 'Languages and emoji',
      description: 'Fallback fonts and emoji, loaded on demand for any script.',
      code: `// Fallback fonts and Emoji are dynamically loaded
// from Google Fonts and CDNs in this demo.

// You can also return a function component in the playground.
() => {
  function Label({ children }) {
    return <label style={{
      fontSize: 15,
      margin: '25px 0 10px',
      color: 'gray',
    }}>
      {children}
    </label>
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        padding: '10px 20px',
        boxSizing: 'border-box',
        justifyContent: 'center',
        fontFamily: 'Geist, "Material Icons"',
        fontSize: 28,
        backgroundColor: 'white',
      }}
      >
      <Label>Languages and font subsets</Label>
      <div>
        Hello! 你好! 안녕! こんにちは! Χαίρετε! Hallå!
      </div>
      <Label>Emoji</Label>
      <div>
        👋 😄 🎉 🎄 🦋
      </div>
      <Label>Icon font</Label>
      <div>
          &#xe766; &#xeb9b; &#xf089;
      </div>
      <Label>Lang attribute</Label>
      <div style={{ display: 'flex' }}>
        <span lang="ja-JP">
          骨茶
        </span>/
        <span lang="zh-CN">
          骨茶
        </span>/
        <span lang="zh-TW">
          骨茶
        </span>/
        <span lang="zh-HK">
          骨茶
        </span>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'type-scale',
      title: 'Type scale',
      description:
        'A type specimen: sizes, weights and letter spacing on a modular scale.',
      width: 800,
      height: 460,
      code: `// A type specimen: a modular scale of sizes, the two weights of Geist,
// and tighter tracking as the size grows.

() => {
  const scale = [
    [56, 700, -2.4, 'Display'],
    [40, 700, -1.4, 'Heading one'],
    [28, 700, -0.6, 'Heading two'],
    [20, 400, -0.2, 'Body large for introductions'],
    [15, 400, 0, 'Body text, set for long reading at small sizes'],
  ]

  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        backgroundColor: '#f2f0eb',
        color: '#111',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 250,
          padding: '36px 32px',
          backgroundColor: '#111',
          color: '#f2f0eb',
        }}
      >
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8c8a85' }}>
          Specimen 01
        </div>
        <div style={{ fontSize: 150, fontWeight: 700, lineHeight: 0.9, letterSpacing: -8 }}>
          Aa
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>Geist</div>
          <div style={{ fontSize: 14, color: '#8c8a85' }}>Regular 400 · Bold 700</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginTop: 10, fontSize: 15, color: '#e0ddd5' }}>
            <span style={{ letterSpacing: -1 }}>Tight</span>
            <span>Normal</span>
            <span style={{ letterSpacing: 3 }}>Loose</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, padding: '0 36px' }}>
        {scale.map(([size, weight, tracking, sample]) => (
          <div
            key={size}
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 20,
              padding: '10px 0',
              borderBottom: '1px solid #dcd8cf',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', width: 70, flexShrink: 0, fontFamily: 'Geist Mono', fontSize: 11, color: '#8c8a85' }}>
              <span>{size}px</span>
              <span>{weight} · {tracking}</span>
            </div>
            <div style={{ fontSize: size, fontWeight: weight, letterSpacing: tracking, lineHeight: 1.1, whiteSpace: 'nowrap' }}>
              {sample}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'text-wrap',
      title: 'Text wrapping',
      description:
        'textWrap balance and pretty next to the default, plus lineClamp and textOverflow ellipsis.',
      width: 800,
      height: 480,
      code: `// Compare how lines break: textWrap balance evens out a headline,
// pretty avoids a lonely last word, and lineClamp cuts text off with "…".

() => {
  const headline = 'Field notes from a year of building a product in public'
  const dek = 'How a team of four shipped forty releases and still answered every support email'

  function Label({ children }) {
    return <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#7c3aed', marginBottom: 8 }}>{children}</div>
  }

  function Panel({ children, style }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', padding: 20, borderRadius: 14, backgroundColor: 'white', border: '1px solid #e4e4e7', ...style }}>
        {children}
      </div>
    )
  }

  const title = { fontSize: 28, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.8, color: '#18181b', marginBottom: 20 }
  const text = { fontSize: 17, lineHeight: 1.5, color: '#52525b' }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 16,
        width: '100%',
        height: '100%',
        padding: 28,
        boxSizing: 'border-box',
        backgroundColor: '#f4f4f5',
      }}
    >
      <Panel>
        <Label>textWrap: wrap (default)</Label>
        <div style={title}>{headline}</div>
        <Label>textWrap: wrap (default)</Label>
        <div style={text}>{dek}</div>
      </Panel>
      <Panel>
        <Label>textWrap: balance</Label>
        <div style={{ ...title, textWrap: 'balance' }}>{headline}</div>
        <Label>textWrap: pretty</Label>
        <div style={{ ...text, textWrap: 'pretty' }}>{dek}</div>
      </Panel>
      <Panel style={{ gridColumn: 'span 2', flexDirection: 'row', gap: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <Label>lineClamp: 2</Label>
          <div style={{ ...text, display: 'block', lineClamp: 2 }}>
            We rewrote the editor twice, moved every server to a new region and
            answered every support email ourselves, which taught us more about
            the product than any dashboard ever did.
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', width: 260 }}>
          <Label>textOverflow: ellipsis</Label>
          <div style={{ ...text, color: '#18181b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            design-review-final-v3-approved.fig
          </div>
          <div style={{ ...text, color: '#18181b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            quarterly-roadmap-with-comments.pdf
          </div>
        </div>
      </Panel>
    </div>
  )
}
`,
    },
    {
      id: 'text-fit',
      title: 'Text fit',
      description:
        'textFit grows a headline until it fills its box, whatever its length.',
      width: 800,
      height: 460,
      code: `// textFit (CSS Text 5) scales the font size so each line fills the
// width of its box: short words get big, long phrases get smaller.

() => {
  const fit = { display: 'block', textFit: 'grow', fontSize: 16, fontWeight: 700, lineHeight: 1, letterSpacing: -0.5, textTransform: 'uppercase' }

  function Banner({ children, bg, fg }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', padding: '18px 22px', borderRadius: 12, backgroundColor: bg, color: fg }}>
        <div style={fit}>{children}</div>
      </div>
    )
  }

  function Note({ children }) {
    return <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#78716c' }}>{children}</div>
  }

  return (
    <div style={{ display: 'flex', gap: 28, width: '100%', height: '100%', padding: 32, boxSizing: 'border-box', backgroundColor: '#fafaf9' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 400 }}>
        <Note>textFit: grow · same width, three lengths</Note>
        <Banner bg="#dc2626" fg="#fff">Sale</Banner>
        <Banner bg="#1c1917" fg="#fde047">Final week</Banner>
        <Banner bg="#fde047" fg="#1c1917">Everything must go</Banner>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <Note>textFit: grow per-line-all</Note>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16,
            flex: 1,
            padding: 22,
            borderRadius: 12,
            backgroundColor: '#e7e5e4',
            color: '#1c1917',
          }}
        >
          <div style={{ ...fit, textFit: 'grow per-line-all', textTransform: 'none', lineHeight: 0.95 }}>
            Make<br />things<br />people<br />really love
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#57534e' }}>
            <span>Design week</span>
            <span>Hall B · 7 PM</span>
          </div>
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'text-effects',
      title: 'Text effects',
      description:
        'Text shadows, outlined text with WebkitTextStroke, gradient-filled text and decoration styles.',
      code: `// Text effects: layered textShadow, outlines with WebkitTextStroke,
// gradients clipped to the glyphs, and textDecoration styles.

() => {
  function Cell({ label, children }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 24px', borderRadius: 16, backgroundColor: '#16161d', border: '1px solid #26262f' }}>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#6b6b7b' }}>{label}</div>
        {children}
      </div>
    )
  }

  const big = { fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: -2 }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gridTemplateRows: '1fr 1fr',
        gap: 14,
        width: '100%',
        height: '100%',
        padding: 24,
        boxSizing: 'border-box',
        backgroundColor: '#0c0c10',
        color: '#f4f4f5',
      }}
    >
      <Cell label="textShadow">
        <div style={{ ...big, color: '#fde68a', textShadow: '3px 3px 0 #f97316, 6px 6px 0 #be123c' }}>
          Retro
        </div>
      </Cell>
      <Cell label="WebkitTextStroke · color: transparent">
        <div style={{ ...big, color: 'transparent', WebkitTextStroke: '1.5px #a5b4fc' }}>
          Outline
        </div>
      </Cell>
      <Cell label="backgroundClip: text">
        <div
          style={{
            ...big,
            backgroundImage: 'linear-gradient(90deg, #22d3ee, #a78bfa 50%, #f472b6)',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          Gradient
        </div>
      </Cell>
      <Cell label="textDecorationStyle">
        <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 22, rowGap: 6, fontSize: 24 }}>
          <span style={{ textDecoration: 'underline wavy #f472b6', textUnderlineOffset: 4 }}>wavy</span>
          <span style={{ textDecoration: 'underline dotted #22d3ee', textDecorationThickness: 3 }}>dotted</span>
          <span style={{ textDecoration: 'underline double #a3e635' }}>double</span>
          <span style={{ textDecoration: 'underline dashed #fbbf24' }}>dashed</span>
          <span style={{ textDecoration: 'line-through #f87171', textDecorationThickness: 2, color: '#a1a1aa' }}>$49</span>
          <span style={{ fontWeight: 700 }}>$29</span>
        </div>
      </Cell>
    </div>
  )
}
`,
    },
    {
      id: 'icons',
      title: 'Icon font',
      description:
        "Material Icons drawn from ligatures: an icon's name in the text becomes its glyph.",
      width: 800,
      height: 440,
      code: `// With an icon font like Material Icons, ligatures turn an icon's name,
// like "dark_mode", into its glyph. Set the font with fontFamily.

() => {
  const settings = [
    ['notifications', 'Notifications', 'Mentions, replies and reminders', true, '#f97316'],
    ['dark_mode', 'Dark appearance', 'Follows your system after sunset', true, '#6366f1'],
    ['cloud_sync', 'Sync across devices', 'Last synced 4 minutes ago', true, '#0ea5e9'],
    ['lock', 'Two-factor sign-in', 'Use an authenticator app', false, '#10b981'],
    ['translate', 'Language', 'English (United Kingdom)', null, '#ec4899'],
  ]

  function Icon({ name, size, color }) {
    return (
      <span style={{ fontFamily: 'Material Icons', fontSize: size, lineHeight: 1, color }}>
        {name}
      </span>
    )
  }

  function Toggle({ on }) {
    return (
      <div style={{ display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', width: 44, height: 26, padding: 3, borderRadius: 13, boxSizing: 'border-box', backgroundColor: on ? '#18181b' : '#d4d4d8' }}>
        <div style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: 'white' }} />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', backgroundColor: '#e9e7e2' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 560, padding: '8px 24px', borderRadius: 20, backgroundColor: 'white', boxShadow: '0 20px 40px rgba(0,0,0,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 0 12px', fontSize: 20, fontWeight: 700, color: '#18181b' }}>
          <Icon name="settings" size={22} color="#18181b" />
          Settings
        </div>
        {settings.map(([icon, title, detail, on, color]) => (
          <div key={icon} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '11px 0', borderTop: '1px solid #f0efec' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 10, backgroundColor: color }}>
              <Icon name={icon} size={22} color="white" />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 2 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#18181b' }}>{title}</span>
              <span style={{ fontSize: 14, color: '#71717a' }}>{detail}</span>
            </div>
            {on === null ? <Icon name="chevron_right" size={24} color="#a1a1aa" /> : <Toggle on={on} />}
          </div>
        ))}
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'vertical-text',
      title: 'Vertical text',
      description:
        'writingMode vertical-rl turns titles and labels a quarter for a poster layout.',
      width: 800,
      height: 460,
      code: `// writingMode: 'vertical-rl' lays out text top to bottom, turned a
// quarter, for spines, side labels and poster titles.

() => {
  const films = [
    ['Fri 12', 'The Long Light', 'Opening night', '19:30'],
    ['Sat 13', 'Harbor, Winter', 'Director in person', '18:00'],
    ['Sun 14', 'Six Small Rooms', 'Shorts program', '16:15'],
    ['Mon 15', 'After the Rain', 'Closing film', '20:00'],
  ]

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#efe9dd', color: '#1d1b16' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 132, backgroundColor: '#c2410c', color: '#efe9dd' }}>
        <div style={{ display: 'flex', writingMode: 'vertical-rl', fontSize: 64, fontWeight: 700, letterSpacing: -1, lineHeight: 1 }}>
          Northlight
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '36px 40px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.8 }}>Film Festival 2027</div>
          <div style={{ fontSize: 15, color: '#6b6457' }}>March 12–15</div>
        </div>
        <div style={{ display: 'flex', flex: 1, marginTop: 28, borderTop: '2px solid #1d1b16' }}>
          {films.map(([day, title, note, time], i) => (
            <div
              key={day}
              style={{
                display: 'flex',
                flex: 1,
                gap: 14,
                padding: '18px 14px 0',
                borderLeft: i ? '1px solid #cfc6b4' : 'none',
                marginBottom: 20,
              }}
            >
              <div style={{ display: 'flex', writingMode: 'vertical-rl', fontFamily: 'Geist Mono', fontSize: 13, color: '#c2410c' }}>
                {day}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, paddingBottom: 20 }}>
                <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
                <div style={{ fontSize: 13, color: '#6b6457' }}>{note}</div>
                <div style={{ marginTop: 'auto', fontSize: 30, fontWeight: 700, letterSpacing: -1, color: i === 0 ? '#c2410c' : '#1d1b16' }}>{time}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#6b6457' }}>
          <span>Odeon Hall · 214 Quay Street</span>
          <span>Tickets from $12</span>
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
