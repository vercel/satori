import type { Category } from './types'

const category: Category = {
  id: 'og',
  title: 'Open Graph',
  description: 'Social cards at 1200×630 for blogs, docs, launches and more.',
  examples: [
    {
      id: 'og-blog',
      title: 'Blog post',
      description:
        'An editorial blog card with a balanced headline, an initials avatar and a byline.',
      width: 1200,
      height: 630,
      code: `// An editorial blog post card: a headline balanced across its lines, and a
// byline with an initials avatar, the date and the reading time.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    padding: '64px 80px',
    boxSizing: 'border-box',
    backgroundColor: '#f6f3ec',
    color: '#1c1917',
  }}
>
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 40,
          height: 40,
          borderRadius: 10,
          backgroundColor: '#1c1917',
          color: '#f6f3ec',
          fontSize: 24,
        }}
      >
        F
      </div>
      Fieldnotes
    </div>
    <div style={{ fontSize: 24, color: '#c2410c' }}>Engineering</div>
  </div>

  <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.04, letterSpacing: -3, textWrap: 'balance' }}>
    How we cut cold starts by 70% without rewriting our runtime
  </div>

  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 28,
      borderTop: '2px solid #1c1917',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: '#c2410c',
          color: 'white',
          fontSize: 24,
          fontWeight: 700,
        }}
      >
        MK
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 26, fontWeight: 700 }}>Maya Kerr</div>
        <div style={{ fontSize: 22, color: '#78716c' }}>Staff Engineer, Platform</div>
      </div>
    </div>
    <div style={{ display: 'flex', gap: 16, fontSize: 24, color: '#57534e' }}>
      <span>Dec 4, 2026</span>
      <span style={{ color: '#c2410c' }}>/</span>
      <span>9 min read</span>
    </div>
  </div>
</div>
`,
    },
    {
      id: 'og-docs',
      title: 'Docs page',
      description:
        'A documentation card with a breadcrumb, a product mark and a faded grid backdrop.',
      width: 1200,
      height: 630,
      code: `// A docs page card: a product mark, a breadcrumb in monospace, and a grid
// backdrop drawn with layered gradients that fades out to the left.

() => {
  const crumbs = ['Guides', 'Data fetching', 'Caching']
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: '64px 80px',
        boxSizing: 'border-box',
        backgroundColor: 'white',
        backgroundImage:
          'linear-gradient(to right, white 40%, rgba(255,255,255,0)), ' +
          'linear-gradient(#d9e2ec 1px, transparent 1px), ' +
          'linear-gradient(90deg, #d9e2ec 1px, transparent 1px)',
        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
        color: '#0f172a',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <svg width="44" height="44" viewBox="0 0 44 44">
          <rect width="44" height="44" rx="11" fill="#047857" />
          <path d="M12 12v20h20" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 12h12v12" stroke="#6ee7b7" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>Lattice</div>
        <div
          style={{
            padding: '4px 12px',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            fontSize: 20,
            color: '#475569',
          }}
        >
          Docs
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: 'Geist Mono', fontSize: 22, color: '#64748b' }}>
          {crumbs.map((crumb, i) => (
            <div key={crumb} style={{ display: 'flex', gap: 14, color: i === crumbs.length - 1 ? '#047857' : '#64748b' }}>
              {i > 0 ? <span style={{ color: '#cbd5e1' }}>/</span> : null}
              <span>{crumb}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2.5, textWrap: 'balance' }}>
          Revalidate cached data on demand
        </div>
        <div style={{ fontSize: 28, lineHeight: 1.45, color: '#475569', maxWidth: 820 }}>
          Purge a single route, a tag, or every page that read a record, the moment your data changes.
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, color: '#64748b' }}>
        <span style={{ fontFamily: 'Geist Mono' }}>lattice.dev/docs/caching</span>
        <span>Updated November 2026</span>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'og-launch',
      title: 'Product launch',
      description:
        'A restrained dark launch card: one accent color, a large headline and a search field drawn with boxes and SVG.',
      width: 1200,
      height: 630,
      code: `// A dark product launch card: a single accent color, a large headline, and
// a search field built from a bordered box, an SVG icon and a caret.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    padding: '64px 80px',
    boxSizing: 'border-box',
    backgroundColor: '#0c0b0a',
    color: 'white',
  }}
>
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, fontWeight: 700 }}>
      <svg width="40" height="40" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="15" stroke="white" strokeWidth="5" fill="none" />
        <circle cx="20" cy="20" r="5" fill="#fb923c" />
      </svg>
      Halo
    </div>
    <div style={{ fontSize: 24, color: '#a8a29e' }}>Version 2.0</div>
  </div>

  <div style={{ display: 'flex', flexDirection: 'column', gap: 44 }}>
    <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3.5, maxWidth: 900 }}>
      Search every table, the moment it changes.
    </div>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        height: 80,
        padding: '0 28px',
        borderRadius: 16,
        border: '1px solid #33302c',
        backgroundColor: '#161412',
        fontFamily: 'Geist Mono',
        fontSize: 26,
      }}
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#78716c" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L21 21" />
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
        overdue invoices, EU
        <div style={{ width: 3, height: 32, marginLeft: 4, backgroundColor: '#fb923c' }} />
      </div>
      <div style={{ fontSize: 22, color: '#a8a29e' }}>1,284 rows in 14 ms</div>
    </div>
  </div>

  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: '#a8a29e' }}>
    <div>Real-time, typo-tolerant indexing for Postgres.</div>
    <div style={{ color: 'white', fontWeight: 700 }}>Available today</div>
  </div>
</div>
`,
    },
    {
      id: 'og-changelog',
      title: 'Changelog',
      description:
        'A release card with a big version number and labeled change lines.',
      width: 1200,
      height: 630,
      code: `// A changelog card: a big monospace version number on a color panel, and
// change lines tagged by type, generated from an array.

() => {
  const types = {
    Added: ['#dcfce7', '#166534'],
    Improved: ['#dbeafe', '#1e40af'],
    Fixed: ['#fef3c7', '#92400e'],
    Removed: ['#fee2e2', '#991b1b'],
  }
  const changes = [
    ['Added', 'Preview deploys post a link on every pull request'],
    ['Improved', 'Workspace installs are 2.3x faster with a shared cache'],
    ['Fixed', 'Watch mode no longer misses renamed files on Linux'],
    ['Removed', 'The legacy tern.json config, replaced by tern.config.ts'],
  ]
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#fafaf9', color: '#1c1917' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 420,
          padding: '60px 56px',
          boxSizing: 'border-box',
          backgroundColor: '#ff5a1f',
          color: '#1c0a02',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 28, fontWeight: 700 }}>
          <span style={{ fontFamily: 'Geist Mono', fontSize: 30 }}>{'>_'}</span>
          Tern CLI
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 26 }}>Release</div>
          <div style={{ fontFamily: 'Geist Mono', fontSize: 96, letterSpacing: -6, lineHeight: 1 }}>4.2.0</div>
        </div>
        <div style={{ fontSize: 24 }}>December 12, 2026</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, padding: '0 64px', gap: 0 }}>
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1, marginBottom: 28 }}>What's new</div>
        {changes.map(([type, text], i) => (
          <div
            key={text}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              padding: '22px 0',
              borderTop: i === 0 ? '1px solid #e7e5e4' : 'none',
              borderBottom: '1px solid #e7e5e4',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                width: 128,
                flexShrink: 0,
                padding: '6px 0',
                borderRadius: 8,
                backgroundColor: types[type][0],
                color: types[type][1],
                fontSize: 20,
                fontWeight: 700,
              }}
            >
              {type}
            </div>
            <div style={{ fontSize: 25, lineHeight: 1.3, color: '#292524' }}>{text}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'og-event',
      title: 'Event ticket',
      description:
        'A conference ticket with a tear-off stub: notches and a dotted perforation centered on one axis.',
      width: 1200,
      height: 630,
      code: `// An event ticket with a tear-off stub. The perforation is a column of dots
// between two notches, all in the page color and centered in one strip.
// flexShrink: 0 keeps that strip at full width, so they share one axis.

() => {
  const page = '#16201b'
  const paper = '#f3eee3'
  const muted = '#6b7a72'
  const details = [['Date', 'Mar 18–19'], ['Doors', '8:30 AM'], ['Venue', 'Pier 48, San Francisco']]
  const notch = { position: 'absolute', left: 0, width: 48, height: 48, borderRadius: 24, backgroundColor: page }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', backgroundColor: page }}>
      <div style={{ display: 'flex', width: 1060, height: 480, borderRadius: 24, backgroundColor: paper, color: page }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, padding: '52px 40px 52px 60px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 26, color: '#23806f' }}>Two days of compilers and runtimes</div>
            <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2.5, lineHeight: 1 }}>Kernel Days 2027</div>
          </div>
          <div style={{ display: 'flex', gap: 44 }}>
            {details.map(([label, value]) => (
              <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 22, color: muted }}>{label}</div>
                <div style={{ fontSize: 28, fontWeight: 700, whiteSpace: 'nowrap' }}>{value}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 22, color: '#3d4a43' }}>Talks by Lin Zhao, Tomás Reyes, Priya Nair and 21 more</div>
        </div>

        {/* The tear line: a notch at each end and a column of dots between. */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
            width: 48,
            flexShrink: 0,
            padding: '44px 0',
          }}
        >
          <div style={{ ...notch, top: -24 }} />
          {Array.from({ length: 19 }, (_, i) => (
            <div key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: page, opacity: 0.35 }} />
          ))}
          <div style={{ ...notch, bottom: -24 }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 232, flexShrink: 0, padding: '52px 40px 52px 24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 22, color: muted }}>Admit one</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>General</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 22, color: muted }}>Ticket</div>
            <div style={{ fontFamily: 'Geist Mono', fontSize: 32 }}>KD-0412</div>
          </div>
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'og-repo',
      title: 'Repository',
      description:
        'A code repository card with stats drawn as inline SVG icons and a language bar.',
      width: 1200,
      height: 630,
      code: `// A repository card: owner and name, stats with small inline SVG icons,
// and a language breakdown bar along the bottom edge.

() => {
  const languages = [['TypeScript', 81.6, '#3178c6'], ['Rust', 12.1, '#dea584'], ['Other', 6.3, '#d1d5db']]
  const topics = ['state-machines', 'workflows', 'durable-execution']
  const icon = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: '#57606a', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
  function Stat({ children, value, label }) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 26, color: '#57606a' }}>
        {children}
        <span style={{ fontWeight: 700, color: '#1f2328' }}>{value}</span>
        <span>{label}</span>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', backgroundColor: 'white', color: '#1f2328' }}>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, padding: '88px 80px 60px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 48 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', fontSize: 76, letterSpacing: -2.5, lineHeight: 1.1 }}>
              <span style={{ color: '#57606a' }}>tidewater/</span>
              <span style={{ fontWeight: 700 }}>driftwood</span>
            </div>
            <div style={{ fontSize: 34, lineHeight: 1.45, color: '#57606a', maxWidth: 820 }}>
              Durable, typed state machines for long-running workflows. Zero dependencies, 3 kB gzipped.
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              {topics.map((topic) => (
                <div key={topic} style={{ padding: '6px 16px', borderRadius: 999, backgroundColor: '#ddf4ff', color: '#0969da', fontSize: 24 }}>
                  {topic}
                </div>
              ))}
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              width: 132,
              height: 132,
              borderRadius: 28,
              backgroundImage: 'linear-gradient(160deg, #0e7490, #164e63)',
            }}
          >
            <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#a5f3fc" strokeWidth="2" strokeLinecap="round">
              <path d="M2 9c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-1" />
              <path d="M2 15c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-1" />
            </svg>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
          <Stat value="12.4k" label="stars">
            <svg {...icon}>
              <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" />
            </svg>
          </Stat>
          <Stat value="861" label="forks">
            <svg {...icon}>
              <circle cx="6" cy="5" r="2.2" />
              <circle cx="18" cy="5" r="2.2" />
              <circle cx="12" cy="19" r="2.2" />
              <path d="M6 7.2V9a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7.2M12 12v4.8" />
            </svg>
          </Stat>
          <Stat value="148" label="contributors">
            <svg {...icon}>
              <circle cx="9" cy="8" r="3.5" />
              <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />
            </svg>
          </Stat>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 26, color: '#57606a' }}>
            <div style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: languages[0][2] }} />
            {languages[0][0]}
          </div>
        </div>
      </div>

      {/* Each language's share of the bar is its percentage of the code. */}
      <div style={{ display: 'flex', height: 16 }}>
        {languages.map(([name, share, color]) => (
          <div key={name} style={{ width: share + '%', backgroundColor: color }} />
        ))}
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'og-podcast',
      title: 'Podcast episode',
      description:
        'A podcast card with cover art from repeating gradients and a generated waveform.',
      width: 1200,
      height: 630,
      code: `// A podcast episode card: cover art from a repeating radial gradient, and
// a waveform of bars whose heights come from a formula, colored up to the
// playhead.

() => {
  const coral = '#ff8a65'
  const count = 84
  const played = 0.4 // 18:28 of 46:10
  const bars = Array.from({ length: count }, (_, i) =>
    10 + Math.round(Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.17) + 0.35 * Math.sin(i * 1.9)) * 58)
  )
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: '64px 72px 56px',
        boxSizing: 'border-box',
        backgroundColor: '#0d3a40',
        color: '#f4ede4',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 56 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            flexShrink: 0,
            width: 300,
            height: 300,
            padding: 24,
            boxSizing: 'border-box',
            borderRadius: 20,
            backgroundColor: coral,
            backgroundImage: 'repeating-radial-gradient(circle at 100% 0%, transparent 0, transparent 18px, rgba(13,58,64,0.18) 18px, rgba(13,58,64,0.18) 22px)',
            color: '#0d3a40',
            fontSize: 44,
            fontWeight: 700,
            lineHeight: 0.95,
            letterSpacing: -1.5,
          }}
        >
          <div>Signal</div>
          <div>& Noise</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', gap: 14, fontSize: 26 }}>
            <span style={{ color: coral, fontWeight: 700 }}>Episode 142</span>
            <span style={{ color: '#7fa3a6' }}>46 min</span>
          </div>
          <div style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.06, letterSpacing: -2, textWrap: 'balance' }}>
            The quiet economics of keeping open source alive
          </div>
          <div style={{ fontSize: 26, color: '#a9c4c6' }}>with Hana Ito, maintainer of Meridian</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: '#f4ede4', flexShrink: 0 }}>
          <svg width="24" height="24" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="#0d3a40" /></svg>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 1, height: 72 }}>
          {bars.map((h, i) => (
            <div key={i} style={{ width: 6, height: h, borderRadius: 3, backgroundColor: i < count * played ? coral : 'rgba(244,237,228,0.25)' }} />
          ))}
        </div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 22, color: '#a9c4c6' }}>18:28</div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'og-profile',
      title: 'Profile',
      description:
        'A profile card for Evil Rabbit: the name set large in white on black, with a monogram and a handle.',
      width: 1200,
      height: 630,
      code: `// A profile card: the name is the main graphic, set large and tight in
// white on black, with a hairline monogram and the handle in Geist Mono.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    padding: '72px 80px',
    boxSizing: 'border-box',
    backgroundColor: '#0a0a0a',
    color: '#ededed',
  }}
>
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 96,
        height: 96,
        borderRadius: 48,
        border: '1.5px solid #3d3d3d',
        fontSize: 36,
        fontWeight: 700,
        letterSpacing: -1.5,
      }}
    >
      ER
    </div>
    <svg width="40" height="35" viewBox="0 0 75 65" fill="#ededed">
      <path d="M37.59.25l36.95 64H.64l36.95-64z" />
    </svg>
  </div>

  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <div style={{ fontSize: 160, fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.06em' }}>
      Evil Rabbit
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 36 }}>
      <div style={{ fontSize: 34, color: '#a1a1a1', letterSpacing: -0.5 }}>Founding designer at Vercel</div>
      <div style={{ fontFamily: 'Geist Mono', fontSize: 26, color: '#7c7c7c' }}>@evilrabbit_</div>
    </div>
  </div>
</div>
`,
    },
  ],
}

export default category
