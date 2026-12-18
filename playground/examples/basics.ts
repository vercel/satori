import type { Category } from './types'

const category: Category = {
  id: 'basics',
  title: 'Basics',
  description: 'Start here: plain JSX, Tailwind and the essentials.',
  examples: [
    {
      id: 'vercel',
      title: 'Vercel',
      description:
        'A centered logo and headline on a hairline grid, the way Vercel draws its own cards.',
      width: 1200,
      height: 630,
      code: `// Hairlines are 1px boxes, the crosses are inline SVG, and the headline is
// Geist with tight tracking.
() => {
  const line = '#e5e5e5'
  const Cross = ({ x, y }) => (
    <svg
      width="21"
      height="21"
      viewBox="0 0 21 21"
      style={{ position: 'absolute', left: x - 10, top: y - 10 }}
    >
      <path d="M10.5 0v21M0 10.5h21" stroke="#a1a1a1" strokeWidth="1" />
    </svg>
  )

  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        position: 'relative',
        backgroundColor: 'white',
        fontFamily: 'Geist',
      }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, top: 96, height: 1, backgroundColor: line }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 534, height: 1, backgroundColor: line }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 120, width: 1, backgroundColor: line }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 1080, width: 1, backgroundColor: line }} />
      <Cross x={120} y={96} />
      <Cross x={1080} y={96} />
      <Cross x={120} y={534} />
      <Cross x={1080} y={534} />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'absolute',
          left: 121,
          top: 97,
          width: 959,
          height: 437,
        }}
      >
        <svg width="72" height="62" viewBox="0 0 75 65" fill="#171717">
          <path d="M37.59.25l36.95 64H.64l36.95-64z" />
        </svg>
        <div
          style={{
            marginTop: 48,
            fontSize: 88,
            fontWeight: 700,
            letterSpacing: '-0.05em',
            lineHeight: 1,
            color: '#171717',
          }}
        >
          Agentic Infrastructure
        </div>
        <div style={{ marginTop: 28, fontSize: 30, color: '#666666', letterSpacing: '-0.02em' }}>
          Build, scale and secure the web on Vercel.
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 534,
          height: 96,
          display: 'flex',
          alignItems: 'center',
          padding: '0 28px',
          fontFamily: 'Geist Mono',
          fontSize: 20,
          color: '#8f8f8f',
        }}
      >
        <span>vercel.com</span>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'tailwind',
      title: 'Tailwind',
      description:
        'A card styled only with Tailwind classes in the tw prop, arbitrary values included.',
      width: 1200,
      height: 630,
      code: `// Every element here is styled with the tw prop. Satori resolves the
// Tailwind classes, including arbitrary values like text-[84px], at render time.
<div tw="flex h-full w-full flex-col justify-between bg-white px-20 py-16">
  <div tw="flex items-center">
    <div tw="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500">
      <svg width="28" height="18" viewBox="0 0 54 33" fill="white">
        <path d="M27 0c-7.2 0-11.7 3.6-13.5 10.8 2.7-3.6 5.85-4.95 9.45-4.05 2.054.513 3.522 2.004 5.147 3.653C30.744 13.09 33.808 16.2 40.5 16.2c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C36.756 3.11 33.692 0 27 0zM13.5 16.2C6.3 16.2 1.8 19.8 0 27c2.7-3.6 5.85-4.95 9.45-4.05 2.054.514 3.522 2.004 5.147 3.653C17.244 29.29 20.308 32.4 27 32.4c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C23.256 19.31 20.192 16.2 13.5 16.2z" />
      </svg>
    </div>
    <span tw="ml-4 text-3xl font-bold tracking-tight text-neutral-900">Tailwind in Satori</span>
  </div>

  <div tw="flex flex-col">
    <h1 tw="m-0 text-[84px] font-bold leading-[0.95] tracking-tighter text-neutral-900">
      Utility classes, rendered straight to SVG
    </h1>
    <p tw="mb-0 mt-7 text-[30px] text-neutral-500">
      Write the classes you already know. No stylesheet needed.
    </p>
  </div>

  <div tw="flex items-center rounded-2xl border border-neutral-200 bg-neutral-50 px-7 py-5 text-2xl" style={{ fontFamily: 'Geist Mono' }}>
    <span tw="text-neutral-400">{'<h1'}</span>
    <span tw="ml-3 text-sky-600">tw</span>
    <span tw="text-neutral-400">=</span>
    <span tw="text-neutral-900">"text-[84px] font-bold tracking-tighter"</span>
    <span tw="text-neutral-400">{'>'}</span>
  </div>
</div>`,
    },
    {
      id: 'components',
      title: 'Components and data',
      description:
        'Return JSX from a function to define components and map over data.',
      code: `// The code can be a function: define components and data first, then
// return the element to render.
() => {
  const tasks = [
    { title: 'Design the onboarding flow', owner: 'RL', done: true },
    { title: 'Write the migration guide', owner: 'JS', done: true },
    { title: 'Ship the billing page', owner: 'AK', done: false },
    { title: 'Record the launch video', owner: 'MT', done: false },
  ]
  const done = tasks.filter((task) => task.done).length

  function Task({ title, owner, done }) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 0', borderTop: '1px solid #ebebeb' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 22,
            height: 22,
            borderRadius: 6,
            backgroundColor: done ? '#171717' : 'white',
            border: done ? 'none' : '1.5px solid #c9c9c9',
            color: 'white',
            fontSize: 14,
          }}
        >
          {done ? (
            <svg width='14' height='14' viewBox='0 0 16 16' fill='none' stroke='white' strokeWidth='2.5' strokeLinecap='round' strokeLinejoin='round'>
              <path d='M3 8.5l3.5 3.5L13 4.5' />
            </svg>
          ) : null}
        </div>
        <div style={{ flex: 1, fontSize: 22, color: done ? '#8f8f8f' : '#171717', textDecoration: done ? 'line-through' : 'none' }}>
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 18, backgroundColor: '#f2f2f2', fontSize: 14, fontWeight: 700, color: '#4d4d4d' }}>
          {owner}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '44px 56px', boxSizing: 'border-box', backgroundColor: 'white', fontFamily: 'Geist' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
        <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: -1.2, color: '#171717' }}>Launch checklist</div>
        <div style={{ fontSize: 18, fontFamily: 'Geist Mono', color: '#8f8f8f' }}>
          {done}/{tasks.length} done
        </div>
      </div>
      {tasks.map((task) => (
        <Task key={task.title} {...task} />
      ))}
    </div>
  )
}`,
    },
    {
      id: 'images',
      title: 'Images',
      description:
        'img elements with data URIs, objectFit and borderRadius, plus an SVG as a background.',
      code: `// Images can be URLs or data URIs. Satori needs to know their size, so
// give each img a width and height.
() => {
  const svg = (color) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="' +
        color +
        '"/><circle cx="300" cy="80" r="44" fill="#fff" opacity=".9"/><path d="M0 300 L130 150 L220 240 L290 180 L400 300Z" fill="#000" opacity=".35"/></svg>'
    )
  const pattern = encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="2" cy="2" r="1.5" fill="#d4d4d4"/></svg>'
  )

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        width: '100%',
        height: '100%',
        backgroundColor: '#fafafa',
        backgroundImage: 'url("data:image/svg+xml,' + pattern + '")',
        fontFamily: 'Geist',
      }}
    >
      {[
        ['#0070f3', 'cover', 12],
        ['#7820bc', 'contain', 12],
        ['#e5484d', 'cover', 120],
      ].map(([color, fit, radius]) => (
        <div key={color} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <img
            src={svg(color)}
            width={200}
            height={200}
            style={{ objectFit: fit, borderRadius: radius, backgroundColor: 'white', boxShadow: '0 0 0 1px rgba(0,0,0,0.08), 0 8px 24px rgba(0,0,0,0.08)' }}
          />
          <div style={{ fontSize: 16, fontFamily: 'Geist Mono', color: '#4d4d4d' }}>
            {'objectFit: ' + fit}
          </div>
        </div>
      ))}
    </div>
  )
}`,
    },
  ],
}

export default category
