import type { Category } from './types'

const category: Category = {
  id: 'data',
  title: 'Data & charts',
  description: 'Dashboards, charts and stats, drawn with boxes and inline SVG.',
  examples: [
    {
      id: 'data-dashboard',
      title: 'KPI dashboard',
      description:
        'Stat tiles with deltas and a daily bar chart made of boxes, computed from one array.',
      code: `// A KPI dashboard: the stat tiles and the bar chart are all computed from
// one array of daily revenue, so the numbers always agree.

() => {
  const daily = [1290, 1410, 1380, 1520, 1610, 1180, 1050, 1470, 1560, 1630, 1590, 1720, 1240, 1120,
    1580, 1690, 1740, 1810, 1770, 1300, 1210, 1760, 1850, 1920, 1880, 2140, 1460, 1390, 1940, 2010]
  const orders = 712
  const revenue = daily.reduce((sum, n) => sum + n, 0)
  const max = Math.max(...daily)
  const money = (n) => '$' + n.toLocaleString('en-US')
  const tiles = [
    ['Revenue', '$' + (revenue / 1000).toFixed(1) + 'k', '+12.4%', true],
    ['Orders', orders.toLocaleString('en-US'), '+8.1%', true],
    ['Avg. order', money(Math.round(revenue / orders)), '+3.9%', true],
    ['Refund rate', '1.8%', '+0.3 pt', false],
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', height: '100%', padding: 28, boxSizing: 'border-box', backgroundColor: '#f4f5f7', color: '#111827' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: -0.5 }}>Storefront overview</div>
        <div style={{ padding: '4px 12px', borderRadius: 8, border: '1px solid #d1d5db', backgroundColor: 'white', fontSize: 14, color: '#4b5563' }}>
          Nov 17 – Dec 16
        </div>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        {tiles.map(([label, value, delta, good]) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, padding: '14px 16px', borderRadius: 12, backgroundColor: 'white', border: '1px solid #e5e7eb' }}>
            <div style={{ fontSize: 14, color: '#6b7280' }}>{label}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -1 }}>{value}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: good ? '#047857' : '#b91c1c' }}>{delta}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 12, padding: '16px 18px', borderRadius: 12, backgroundColor: 'white', border: '1px solid #e5e7eb' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
          <span style={{ fontWeight: 700 }}>Daily revenue</span>
          <span style={{ color: '#6b7280' }}>Peak {money(max)} on Dec 12</span>
        </div>
        {/* Each bar's height is its share of the busiest day. */}
        <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1, gap: 5, borderBottom: '1px solid #e5e7eb' }}>
          {daily.map((n, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: (n / max) * 100 + '%',
                borderRadius: '3px 3px 0 0',
                backgroundColor: n === max ? '#2563eb' : '#bfdbfe',
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#9ca3af' }}>
          <span>Nov 17</span>
          <span>Dec 1</span>
          <span>Dec 16</span>
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'data-line-chart',
      title: 'Line chart',
      description:
        'An area chart drawn as inline SVG paths, with axis labels placed on the same scale.',
      code: `// A line and area chart: the paths are built from the data as SVG, and
// the axis labels are absolutely positioned divs on the same scale.

() => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const users = [12.1, 13.4, 13.0, 15.2, 16.8, 16.1, 18.9, 21.4, 22.0, 24.7, 27.3, 29.8]
  const W = 660
  const H = 220
  const top = 30
  const x = (i) => (i / (users.length - 1)) * W
  const y = (v) => H - (v / top) * H
  const line = users.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ')
  const area = line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z'
  const last = users[users.length - 1]
  const growth = Math.round((last / users[0] - 1) * 100)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '28px 56px 0 36px', boxSizing: 'border-box', backgroundColor: '#0b0f14', color: '#e6edf3' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 15, color: '#8b98a5' }}>Monthly active users, 2026</div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1.5 }}>{last}k</div>
        </div>
        <div style={{ padding: '4px 10px', borderRadius: 6, backgroundColor: 'rgba(52,211,153,0.14)', color: '#34d399', fontSize: 15, fontWeight: 700 }}>
          +{growth}% since January
        </div>
      </div>

      <div style={{ display: 'flex', position: 'relative', marginTop: 32, marginLeft: 48, width: W, height: H }}>
        {[0, 10, 20, 30].map((v) => (
          <div key={v} style={{ position: 'absolute', left: -48, top: y(v) - 9, width: 36, textAlign: 'right', fontSize: 13, color: '#6b7785' }}>
            {v ? v + 'k' : '0'}
          </div>
        ))}
        {months.map((m, i) => (
          <div key={m} style={{ position: 'absolute', left: x(i) - 20, top: H + 10, width: 40, textAlign: 'center', fontSize: 13, color: '#6b7785' }}>
            {m}
          </div>
        ))}
        {/* 12px of room around the plot keeps the end point's ring unclipped. */}
        <svg
          width={W + 24}
          height={H + 24}
          viewBox={[-12, -12, W + 24, H + 24].join(' ')}
          style={{ position: 'absolute', left: -12, top: -12 }}
        >
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#34d399" stopOpacity="0.35" />
              <stop offset="1" stopColor="#34d399" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[10, 20, 30].map((v) => (
            <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="#1f2a35" strokeDasharray="4 6" />
          ))}
          <line x1="0" x2={W} y1={H} y2={H} stroke="#2d3a47" />
          <path d={area} fill="url(#fill)" />
          <path d={line} fill="none" stroke="#34d399" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(11)} cy={y(last)} r="7" fill="#0b0f14" stroke="#34d399" strokeWidth="3" />
        </svg>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'data-progress',
      title: 'Progress ring',
      description:
        'A goal card with a circular progress ring drawn with an SVG strokeDasharray.',
      code: `// A goal card: the ring is an SVG circle whose strokeDasharray draws the
// filled share of its circumference, and the breakdown adds up to the total.

() => {
  const goal = 240000
  const parts = [['New business', 112300, '#e4572e'], ['Expansion', 51800, '#f29e4c'], ['Renewals', 22300, '#2e8b8b']]
  const closed = parts.reduce((sum, p) => sum + p[1], 0)
  const share = closed / goal
  const daysLeft = 23
  const r = 96
  const circumference = 2 * Math.PI * r
  const money = (n) => '$' + n.toLocaleString('en-US')
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 48, width: '100%', height: '100%', padding: '0 56px', boxSizing: 'border-box', backgroundColor: '#fbf4e8', color: '#2b1d14' }}>
      <div style={{ display: 'flex', position: 'relative', alignItems: 'center', justifyContent: 'center', width: 240, height: 240, flexShrink: 0 }}>
        <svg width="240" height="240" viewBox="0 0 240 240" style={{ position: 'absolute', top: 0, left: 0 }}>
          <circle cx="120" cy="120" r={r} fill="none" stroke="#efdcc2" strokeWidth="22" />
          <circle
            cx="120"
            cy="120"
            r={r}
            fill="none"
            stroke="#e4572e"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={circumference * share + ' ' + circumference}
            transform="rotate(-90 120 120)"
          />
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: -2 }}>{Math.round(share * 100)}%</div>
          <div style={{ fontSize: 15, color: '#8a6f5c' }}>of Q4 quota</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#e4572e' }}>West region sales</div>
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>{money(closed)}</div>
          <div style={{ fontSize: 16, color: '#8a6f5c' }}>closed of {money(goal)} goal</div>
        </div>
        <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#efdcc2' }}>
          {parts.map(([name, value, color]) => (
            <div key={name} style={{ width: (value / goal) * 100 + '%', backgroundColor: color }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {parts.map(([name, value, color]) => (
            <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16 }}>
              <div style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
              <span style={{ flex: 1 }}>{name}</span>
              <span style={{ fontWeight: 700 }}>{money(value)}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 15, color: '#8a6f5c', paddingTop: 12, borderTop: '1px solid #ead6ba' }}>
          {daysLeft} days left: {money(Math.round((goal - closed) / daysLeft / 10) * 10)} a day to close the gap
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'data-leaderboard',
      title: 'Leaderboard',
      description:
        'A ranked table with initials avatars and bars scaled to the top value.',
      code: `// A leaderboard table: each row's bar is scaled to the top count, and the
// header total is the sum of the rows.

() => {
  const rows = [
    ['Priya Nair', 'Payments', 34, 41],
    ['Jonas Weber', 'Platform', 29, 52],
    ['Amara Diallo', 'Mobile', 24, 18],
    ['Kenji Mori', 'Search', 19, 33],
    ['Lucía Ortega', 'Growth', 15, 12],
  ]
  const max = rows[0][2]
  const total = rows.reduce((sum, row) => sum + row[2], 0)
  const initials = (name) => name.split(' ').map((part) => part[0]).join('')
  const columns = { fontSize: 14, color: '#8c8c8c' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '28px 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#111' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.8 }}>Pull requests merged</div>
        <div style={{ fontSize: 15, color: '#6b6b6b' }}>Week 50 · {total} total</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 8, borderBottom: '2px solid #111', ...columns }}>
        <span style={{ width: 24 }}>#</span>
        <span style={{ width: 210 }}>Engineer</span>
        <span style={{ flex: 1 }}>Merged</span>
        <span style={{ width: 70, textAlign: 'right' }}>Reviews</span>
      </div>
      {rows.map(([name, team, merged, reviews], i) => (
        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, borderBottom: '1px solid #ececec' }}>
          <span style={{ width: 24, fontFamily: 'Geist Mono', fontSize: 16, color: i ? '#8c8c8c' : '#111' }}>{i + 1}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: 210 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: i ? '#f0f0f0' : '#111',
                color: i ? '#444' : 'white',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {initials(name)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>{name}</span>
              <span style={{ fontSize: 13, color: '#8c8c8c' }}>{team}</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <div style={{ width: (merged / max) * 85 + '%', height: 14, borderRadius: 3, backgroundColor: i ? '#c7d2fe' : '#4338ca' }} />
            <span style={{ fontSize: 16, fontWeight: 700 }}>{merged}</span>
          </div>
          <span style={{ width: 70, textAlign: 'right', fontFamily: 'Geist Mono', fontSize: 16, color: '#555' }}>{reviews}</span>
        </div>
      ))}
    </div>
  )
}
`,
    },
  ],
}

export default category
