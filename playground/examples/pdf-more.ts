import type { Category } from './types'

const A5 = { width: 559, height: 794, renderType: 'pdf' as const }

const more: Category['examples'] = [
  {
    id: 'pdf-article',
    title: 'Multi-page article',
    description:
      'Copy fills page 1. A tall figure is cut at the page edge. Open the PDF tab.',
    ...A5,
    code: `// Auto split: the numbered figure is taller than the leftover space, so
// the cut goes through it. The pull quote uses break-inside: avoid.

() => {
  const ink = '#1c1917'
  const paper = '#f6f3ec'
  const rust = '#c2410c'
  const muted = '#78716c'
  const bands = [
    ['01  Masthead', 'Type at the top of the sheet.'],
    ['02  Lede', 'The first column fills. No gap.'],
    ['03  Cut', 'This row should sit on the page edge.'],
    ['04  Remnant', 'This row must continue on page 2.'],
    ['05  Same box', 'Same figure, not a new card.'],
    ['06  Ink', 'Colour and rules continue.'],
    ['07  Measure', 'Each band is 56px.'],
    ['08  End', 'Footer of the figure.'],
  ]
  return (
    <div style={{ padding: 32, fontFamily: 'Geist', color: ink, backgroundColor: paper }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: rust }}>
        <span>Fieldnotes</span>
        <span>Issue 12 · split demo</span>
      </div>
      <h1 style={{ margin: '10px 0 8px', fontSize: 32, fontWeight: 700, letterSpacing: -1.2, lineHeight: 1.05 }}>
        Where the page cuts the figure
      </h1>
      <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
        Page 1 takes the title and this column. The figure is one box, 448px
        tall. The leftover space on this sheet is shorter than that, so the
        engine cuts the figure. Open the PDF tab: early bands stay here,
        later bands continue on page 2. That is auto split, not a new card.
      </p>
      <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
        A packed page has no empty band at the bottom. The next box starts
        in the remaining space, then overflows. pdf-split shows a full-page
        hero. This article shows the same rule inside a story.
      </p>
      <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: rust, marginBottom: 8 }}>
        Figure · one box · 8 bands
      </div>
      <div>
        {bands.map(([title, note], i) => (
          <div
            key={title}
            style={{
              height: 56,
              padding: '0 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: i % 2 ? '#1c1917' : '#c2410c',
              color: '#f6f3ec',
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: -0.2 }}>{title}</span>
            <span style={{ fontFamily: 'Geist Mono', fontSize: 11, opacity: 0.85 }}>{note}</span>
          </div>
        ))}
      </div>
      <p style={{ margin: '16px 0 0', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
        After the remnant of the figure, copy continues in the same article.
        The quote below must not split: break-inside: avoid.
      </p>
      <div
        style={{
          marginTop: 16,
          padding: 20,
          backgroundColor: '#1c1917',
          color: '#f6f3ec',
          borderRadius: 12,
          breakInside: 'avoid',
        }}
      >
        <div style={{ fontFamily: 'Geist Mono', fontSize: 11, color: '#f59e0b' }}>break-inside: avoid</div>
        <p style={{ margin: '8px 0 0', fontSize: 18, fontWeight: 700, letterSpacing: -0.4, lineHeight: 1.3 }}>
          Keep this quote on one page. If the leftover space is short, move the whole card.
        </p>
      </div>
      <p style={{ margin: '16px 0 0', fontSize: 13, lineHeight: 1.55, color: muted }}>
        Colophon. Fieldnotes Q4. Open the PDF tab and compare page 1 and page 2
        of the figure. The cut is a straight edge through bands 03 and 04.
      </p>
    </div>
  )
}
`,
  },
  {
    id: 'pdf-breaks',
    title: 'CSS page breaks',
    description:
      'break-before, break-after and break-inside: avoid control where pages start.',
    ...A5,
    code: `// breakBefore: 'page' starts a new page. breakInside: 'avoid' keeps a card
// together. breakBefore: 'left' is a page break (Blink does not insert a blank).

() => {
  const card = {
    borderRadius: 12,
    padding: 20,
    color: '#f6f3ec',
  }
  return (
    <div style={{ padding: 24, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec', boxDecorationBreak: 'clone' }}>
      <div style={{ ...card, height: 80, backgroundColor: '#1c1917' }}>
        <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: '#a8a29e' }}>Sheet 01</div>
        <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.4 }}>Before the break</div>
      </div>
      <div style={{ ...card, height: 80, marginTop: 12, backgroundColor: '#c2410c', breakBefore: 'page' }}>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 11, opacity: 0.85 }}>break-before: page</div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>New page starts here</div>
      </div>
      <div style={{ ...card, height: 200, marginTop: 12, backgroundColor: '#0f766e', breakInside: 'avoid' }}>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 11, opacity: 0.9 }}>break-inside: avoid</div>
        <div style={{ fontSize: 22, fontWeight: 700, margin: '6px 0 10px' }}>Kept on one page</div>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, opacity: 0.95 }}>
          This card is 200px tall. The engine must not split it. If the remaining
          space is short, the whole card moves to the next page.
        </p>
      </div>
      <div style={{ ...card, height: 80, marginTop: 12, backgroundColor: '#1c1917', breakBefore: 'left' }}>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 11, color: '#f59e0b' }}>break-before: left</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#f6f3ec' }}>Left page (a page break)</div>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'pdf-split',
    title: 'Auto element split',
    description:
      'A tall box is split across pages. A card with break-inside: avoid moves as a whole.',
    ...A5,
    code: `// A box taller than the page is split (forced oversize). avoid keeps the
// next card on one page.

() => (
  <div style={{ padding: 24, fontFamily: 'Geist', color: '#f6f3ec', backgroundColor: '#16201b' }}>
    <div
      style={{
        height: 1100,
        borderRadius: 16,
        padding: 28,
        backgroundImage: 'linear-gradient(165deg, #1c1917 0%, #c2410c 42%, #f59e0b 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', opacity: 0.85 }}>Kernel Days 2027</div>
        <div style={{ fontSize: 42, fontWeight: 700, letterSpacing: -1.6, lineHeight: 1.05, marginTop: 8 }}>
          A band taller than the page
        </div>
        <p style={{ margin: '16px 0 0', fontSize: 15, lineHeight: 1.5, maxWidth: 360, opacity: 0.95 }}>
          This hero is 1100px. A5 cannot hold it. The engine splits the box.
          Type and colour continue on the next sheet.
        </p>
      </div>
      <div style={{ fontFamily: 'Geist Mono', fontSize: 12, opacity: 0.8 }}>overflow split · do not shrink</div>
    </div>
    <div
      style={{
        height: 180,
        marginTop: 16,
        backgroundColor: '#f6f3ec',
        color: '#1c1917',
        borderRadius: 12,
        padding: 20,
        breakInside: 'avoid',
      }}
    >
      <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: '#c2410c' }}>Admit one</div>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: -0.4, margin: '4px 0 8px' }}>Kept together</div>
      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: '#44403c' }}>
        break-inside: avoid. This stub stays on one page after the split band.
      </p>
    </div>
  </div>
)
`,
  },
  {
    id: 'pdf-page',
    title: '@page size and margin',
    description:
      '@page in a style tag sets size and margin. :first can use a larger margin.',
    ...A5,
    code: `// @page { size; margin } applies when you render with satori/pdf.

() => (
  <div style={{ fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
    <style>{\`
    @page { size: A5; margin: 16px; }
    @page :first { margin: 32px; }
  \`}</style>
    <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: '#c2410c' }}>Print spec</div>
    <h1 style={{ margin: '6px 0 10px', fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>First page</h1>
    <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
      The first page has a larger margin from @page :first. Later pages use 16px.
    </p>
    <div
      style={{
        height: 640,
        borderRadius: 12,
        padding: 24,
        backgroundColor: '#1c1917',
        color: '#f6f3ec',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#a8a29e' }}>@page :first · margin 32px</div>
        <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: -1, marginTop: 8 }}>A5 sheet</div>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.9, minHeight: 36 }}>
        This block is 640px tall so the next heading cannot sit on page 1.
      </div>
    </div>
    <h2 style={{ margin: '16px 0 8px', fontSize: 22, fontWeight: 700, breakBefore: 'page' }}>Later page</h2>
    <p style={{ fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
      Later pages use the 16px margin from @page. Compare the inset with page 1.
    </p>
  </div>
)
`,
  },
  {
    id: 'pdf-sizes',
    title: 'Mixed page sizes',
    description:
      'One PDF with an A4 cover, an A5 landscape page, and an A5 portrait page. Open the PDF tab.',
    width: 794,
    height: 1123,
    renderType: 'pdf' as const,
    code: `// @page :first, :left and :right set a different size per page.
// Page 1 is A4. Page 2 is A5 landscape. Page 3 is A5 portrait.
// Keep each block shorter than A5 landscape so it is not clipped.

() => (
  <div style={{ fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
    <style>{\`
    @page { size: A5; margin: 16px; }
    @page :first { size: A4; margin: 24px; }
    @page :left { size: A5 landscape; margin: 16px; }
  \`}</style>
    <div style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#c2410c' }}>Kernel Days</div>
    <h1 style={{ margin: '8px 0 12px', fontSize: 42, fontWeight: 700, letterSpacing: -1.6, lineHeight: 1.05 }}>Cover — A4</h1>
    <p style={{ margin: '0 0 20px', fontSize: 16, lineHeight: 1.5, color: '#44403c', maxWidth: 520 }}>
      This page uses @page :first with size A4. The next page is landscape A5.
    </p>
    <div style={{ height: 120, borderRadius: 12, padding: 20, backgroundColor: '#1c1917', color: '#f6f3ec' }}>
      <div style={{ fontSize: 13, color: '#a8a29e' }}>Portrait cover</div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>Two days of compilers and runtimes</div>
    </div>
    <div style={{ breakBefore: 'page', height: 160, borderRadius: 12, padding: 20, backgroundColor: '#16201b', color: '#f3eee3' }}>
      <div style={{ fontSize: 13, color: '#23806f' }}>Landscape — A5</div>
      <div style={{ fontSize: 22, fontWeight: 700, margin: '4px 0 12px' }}>Schedule strip</div>
      <div style={{ display: 'flex', height: 56, borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ flex: 3, background: '#e4572e', padding: 10, fontSize: 12, fontWeight: 700 }}>Talks</div>
        <div style={{ flex: 2, background: '#f29e4c', padding: 10, fontSize: 12, fontWeight: 700, color: '#1c1917' }}>Labs</div>
        <div style={{ flex: 1, background: '#2e8b8b', padding: 10, fontSize: 12, fontWeight: 700 }}>After</div>
      </div>
    </div>
    <div style={{ breakBefore: 'page', height: 140, borderRadius: 12, padding: 20, backgroundColor: '#f6f3ec', border: '1px solid #e7e0d4', fontSize: 14 }}>
      <div style={{ fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: '#0f766e' }}>Portrait note — A5</div>
      <div style={{ fontSize: 20, fontWeight: 700, margin: '6px 0 8px' }}>Default @page size</div>
      <p style={{ margin: 0, color: '#44403c', lineHeight: 1.45 }}>
        This sheet uses the default A5 portrait rule. Keep the block shorter than A5 landscape.
      </p>
    </div>
  </div>
)
`,
  },
  {
    id: 'pdf-counters',
    title: 'Page numbers',
    description:
      'Several pages. Use @page margin content with counter(page), or PageNumber and TotalPages.',
    ...A5,
    code: `// Page numbers: @page { @bottom-center { content: counter(page) } }
// or PageNumber / TotalPages from satori/pdf.

() => {
  const chapters = [
    ['01', 'Cold start', 'Cut idle time without a rewrite of the runtime.'],
    ['02', 'The packer', 'Fill the page, then open the next fragmentainer.'],
    ['03', 'Type', 'Display tight. Body at 14px. One accent on the folio.'],
    ['04', 'Close', 'The status line shows how many pages this file has.'],
  ]
  return (
    <div style={{ padding: 28, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
      <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>Contents</h1>
      <p style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.5, color: '#78716c' }}>
        The preview status shows how many pages this file has.
      </p>
      {chapters.map(([n, title, blurb]) => (
        <div
          key={n}
          style={{
            height: 220,
            marginBottom: 16,
            borderRadius: 12,
            padding: 24,
            backgroundColor: '#fff',
            borderLeft: '4px solid #c2410c',
            boxShadow: '0 1px 0 #e7e0d4',
          }}
        >
          <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#c2410c' }}>Section {n}</div>
          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.6, margin: '8px 0' }}>{title}</div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>{blurb}</p>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'pdf-columns',
    title: 'Columns on pages',
    description: 'column-count on a block container, then a page break.',
    ...A5,
    code: `// Multi-column layout inside a page. break-before: page starts page 2.

() => (
  <div style={{ padding: 28, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec', boxDecorationBreak: 'clone' }}>
    <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: '#c2410c', marginBottom: 8 }}>Dispatch</div>
    <h1 style={{ margin: '0 0 16px', fontSize: 26, fontWeight: 700, letterSpacing: -0.7 }}>Two columns, then a break</h1>
    <div style={{ columnCount: 2, columnGap: 20, fontSize: 12, lineHeight: 1.5, color: '#44403c' }}>
      <p style={{ margin: '0 0 10px' }}>
        Magazine copy sits in two columns on this page. The gap is 20px. column-count is 2.
      </p>
      <p style={{ margin: '0 0 10px' }}>
        The packer fills the first column, then the second. Headings in the flow stay with the body that follows.
      </p>
      <p style={{ margin: '0 0 10px' }}>
        Satori measures the same CSS you use on the web. satori/pdf then writes each fragmentainer as a PDF page.
      </p>
      <p style={{ margin: 0 }}>
        After this block, a page break opens a full-width closer. That is the teaching point of this file.
      </p>
    </div>
    <div
      style={{
        marginTop: 16,
        height: 120,
        backgroundColor: '#1c1917',
        color: '#f6f3ec',
        borderRadius: 12,
        padding: 20,
        breakBefore: 'page',
      }}
    >
      <div style={{ fontFamily: 'Geist Mono', fontSize: 11, color: '#f59e0b' }}>break-before: page</div>
      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>After a page break</div>
    </div>
  </div>
)
`,
  },
  {
    id: 'pdf-table',
    title: 'Table across pages',
    description: 'An HTML table continues on the next page.',
    ...A5,
    code: `// Tables are laid out as CSS grid. Rows that do not fit go to the next page.

() => {
  const ink = '#1c1917'
  const paper = '#f6f3ec'
  const rust = '#c2410c'
  const rows = [
    ['Ada', 'Keynote'],
    ['Alan', 'Machines'],
    ['Grace', 'COBOL'],
    ['Edsger', 'Graphs'],
    ['Barbara', 'Types'],
    ['Donald', 'TeX'],
    ['Frances', 'COBOL'],
    ['Ken', 'Unix'],
    ['Linus', 'Kernel'],
    ['Margaret', 'Apollo'],
    ['Niklaus', 'Pascal'],
    ['Radia', 'Networks'],
  ]
  const th = { padding: '12px 14px', fontWeight: 600, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', background: ink, color: paper }
  return (
    <div style={{ padding: 28, fontFamily: 'Geist', color: ink, backgroundColor: paper }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: rust }}>
        <span>Fieldnotes</span>
        <span>Kernel Days · scores</span>
      </div>
      <h1 style={{ margin: '8px 0 8px', fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>Speaker scores</h1>
      <p style={{ margin: '0 0 16px', fontSize: 13, lineHeight: 1.5, color: '#44403c' }}>
        Twelve talks. Rows that do not fit continue on page 2. Thead repeats.
      </p>
      <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: 'left' }}>#</th>
            <th style={{ ...th, textAlign: 'left' }}>Name</th>
            <th style={{ ...th, textAlign: 'left' }}>Track</th>
            <th style={{ ...th, textAlign: 'right' }}>Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, track], i) => {
            const bg = i % 2 ? '#ffffff' : '#e4d5c1'
            const cell = { padding: '0 14px', height: 56, background: bg, borderBottom: '1px solid #d6c4ae' }
            return (
              <tr key={name}>
                <td style={{ ...cell, fontFamily: 'Geist Mono', fontSize: 12, color: rust }}>
                  {String(i + 1).padStart(2, '0')}
                </td>
                <td style={{ ...cell, fontWeight: 700 }}>{name}</td>
                <td style={{ ...cell, color: '#57534e', fontSize: 13 }}>{track}</td>
                <td style={{ ...cell, textAlign: 'right', fontFamily: 'Geist Mono', fontWeight: 700, color: rust }}>
                  {24 - i * 2}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
`,
  },
  {
    id: 'pdf-links',
    title: 'Links',
    description:
      'An <a href> becomes a clickable PDF link. Text stays searchable.',
    ...A5,
    code: `// href on <a> is written as a PDF link annotation.

() => (
  <div style={{ padding: 32, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
    <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: '#c2410c' }}>Reference</div>
    <h1 style={{ margin: '8px 0 12px', fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>Search and links</h1>
    <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
      Search this sentence in the PDF viewer. The link below is a PDF annotation.
    </p>
    <a href="https://github.com/vercel/satori" style={{ color: '#c2410c', fontSize: 16, fontWeight: 600 }}>
      Open the Satori repository
    </a>
    <div
      style={{
        height: 900,
        marginTop: 24,
        borderRadius: 16,
        padding: 24,
        backgroundColor: '#1c1917',
        color: '#f6f3ec',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: '#a8a29e' }}>Continuation</div>
        <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.8, marginTop: 8 }}>The page continues</div>
        <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.5, maxWidth: 360, color: '#d6d3d1' }}>
          This band is 900px so the file uses more than one page. Click the link on page 1.
        </p>
      </div>
      <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#f59e0b' }}>github.com/vercel/satori</div>
    </div>
  </div>
)
`,
  },
]

export default more
