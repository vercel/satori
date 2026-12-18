import type { Example } from './types'

const examples: Example[] = [
  {
    id: 'text-direction-rtl',
    title: 'Right-to-left',
    description:
      'The dir attribute mirrors flex rows and starts lines of text at the right.',
    width: 640,
    height: 320,
    code: `// direction: 'rtl', or the dir attribute: flex rows, alignment and
// lines of text start at the right.

() => {
  function Chat({ dir, name, initial, incoming, outgoing }) {
    const bubble = { padding: '9px 14px', borderRadius: 16, fontSize: 18, lineHeight: 1.35, maxWidth: 210 }
    return (
      <div dir={dir} style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 17, backgroundColor: '#171717', color: 'white', fontSize: 16 }}>{initial}</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{name}</div>
        </div>
        <div style={{ ...bubble, alignSelf: 'flex-start', backgroundColor: '#f2f2f2' }}>{incoming}</div>
        <div style={{ ...bubble, alignSelf: 'flex-end', backgroundColor: '#0070f3', color: 'white' }}>{outgoing}</div>
        <div dir="ltr" style={{ alignSelf: 'flex-start', fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', marginTop: 'auto' }}>dir="{dir}"</div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', gap: 40, width: '100%', height: '100%', padding: 36, boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Chat dir="ltr" name="Sara" initial="S" incoming="When is the next train?" outgoing="In 12 minutes, from platform 3." />
      <div style={{ width: 1, backgroundColor: '#eaeaea' }} />
      <Chat dir="rtl" name="سارة" initial="س" incoming="متى القطار التالي؟" outgoing="بعد 12 دقيقة، من الرصيف 3." />
    </div>
  )
}
`,
  },
  {
    id: 'text-stylistic-sets',
    title: 'Stylistic sets',
    description:
      "fontFeatureSettings turns on Geist's alternate glyphs, next to the defaults.",
    width: 640,
    height: 320,
    code: `// fontFeatureSettings: Geist's stylistic sets swap single glyphs.
// The changed letters are blue in both columns.

() => {
  const rows = [
    ['ss02', 'banana bread', 'a'],
    ['ss03', 'Hello, all', 'l'],
    ['ss05', 'Illinois', 'I'],
    ['ss07', 'Paris → Berlin', '→'],
    ['ss09', 'B10, Oslo', '0'],
    ['ss10', 'f(x) = [a, b]', '()[]'],
  ]
  function Word({ text, marks, feature }) {
    return (
      <div style={{ display: 'flex', flex: 1, fontSize: 30, fontFeatureSettings: feature }}>
        {text.split('').map((c, i) => (
          <span key={i} style={{ color: marks.indexOf(c) >= 0 ? '#0070f3' : '#171717', whiteSpace: 'pre' }}>{c}</span>
        ))}
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white' }}>
      <div style={{ display: 'flex', fontSize: 13, color: '#8f8f8f', marginBottom: 4 }}>
        <span style={{ width: 110 }}>Feature</span>
        <span style={{ flex: 1 }}>Default</span>
        <span style={{ flex: 1 }}>With the feature</span>
      </div>
      {rows.map(([tag, text, marks]) => (
        <div key={tag} style={{ display: 'flex', alignItems: 'baseline', height: 40, borderTop: '1px solid #eaeaea' }}>
          <span style={{ width: 110, fontFamily: 'Geist Mono', fontSize: 13, color: '#666' }}>"{tag}"</span>
          <Word text={text} marks={marks} />
          <Word text={text} marks={marks} feature={'"' + tag + '"'} />
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'text-tabular-figures',
    title: 'Tabular figures',
    description:
      'fontVariantNumeric: tabular-nums gives every digit the same width, so columns line up.',
    width: 640,
    height: 320,
    code: `// fontVariantNumeric: 'tabular-nums' gives every digit the same width.
// Geist's figures are proportional by default: a 1 is narrower than a 0.

() => {
  const rows = [['Hosting', '1,111.11'], ['Bandwidth', '880.40'], ['Functions', '11.71'], ['Storage', '4,096.00'], ['Total', '6,099.22']]
  function Table({ numeric }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        {rows.map(([name, amount], i) => (
          <div key={name} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 22, fontWeight: i === 4 ? 700 : 400, borderTop: i === 4 ? '1px solid #171717' : '1px solid #eaeaea' }}>
            <span>{name}</span>
            <span style={{ fontVariantNumeric: numeric }}>{'$' + amount}</span>
          </div>
        ))}
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', marginTop: 14, whiteSpace: 'nowrap' }}>fontVariantNumeric: {numeric}</div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 40, width: '100%', height: '100%', padding: '0 32px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Table numeric="proportional-nums" />
      <Table numeric="tabular-nums" />
    </div>
  )
}
`,
  },
  {
    id: 'text-kerning',
    title: 'Kerning',
    description:
      'fontKerning: none turns off the pair adjustments that tuck letters like A and V together.',
    width: 640,
    height: 320,
    code: `// fontKerning: 'none' turns off the font's kerning pairs.
// Without them, AV, VA, AT and TA leave gaps.

() => {
  function Line({ kerning }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1, letterSpacing: -2, fontKerning: kerning, borderBottom: '2px solid #0070f3', paddingBottom: 6 }}>
          AVATAR
        </div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', marginTop: 8 }}>fontKerning: {kerning}</div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, width: '100%', height: '100%', padding: '0 48px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Line kerning="normal" />
      <Line kerning="none" />
    </div>
  )
}
`,
  },
  {
    id: 'text-font-synthesis',
    title: 'Font synthesis',
    description:
      'Without an italic or bold face, Satori slants or emboldens the regular one, unless fontSynthesis says not to.',
    width: 640,
    height: 320,
    code: `// fontSynthesis: no italic Geist and no bold Geist Mono are loaded,
// so italic and bold are synthesized. 'none' keeps the regular face.

() => {
  function Cell({ synthesis, children, style }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 10 }}>
        <div style={{ fontSize: 30, ...style, fontSynthesis: synthesis }}>{children}</div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f' }}>fontSynthesis: {synthesis}</div>
      </div>
    )
  }
  const row = { display: 'flex', gap: 32, paddingTop: 24, borderTop: '1px solid #eaeaea' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 28, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <div style={row}>
        <Cell synthesis="style" style={{ fontStyle: 'italic' }}>Moby-Dick</Cell>
        <Cell synthesis="none" style={{ fontStyle: 'italic' }}>Moby-Dick</Cell>
      </div>
      <div style={row}>
        <Cell synthesis="weight" style={{ fontFamily: 'Geist Mono', fontWeight: 700 }}>git rebase</Cell>
        <Cell synthesis="none" style={{ fontFamily: 'Geist Mono', fontWeight: 700 }}>git rebase</Cell>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'text-vertical-align',
    title: 'Superscripts and subscripts',
    description:
      'verticalAlign: super and sub raise and lower inline text from the baseline.',
    width: 640,
    height: 320,
    code: `// verticalAlign: 'super' and 'sub' move an inline element off the
// baseline. On the left, the same spans are only made smaller.

() => {
  function Formulas({ align }) {
    const sup = { fontSize: '0.6em', verticalAlign: align ? 'super' : 'baseline', color: '#0070f3' }
    const sub = { fontSize: '0.6em', verticalAlign: align ? 'sub' : 'baseline', color: '#0070f3' }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 14, fontSize: 38 }}>
        <div style={{ display: 'block' }}>E = mc<span style={sup}>2</span></div>
        <div style={{ display: 'block' }}>H<span style={sub}>2</span>O + CO<span style={sub}>2</span></div>
        <div style={{ display: 'block' }}>Brno, 1928<span style={sup}>1</span></div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', marginTop: 6 }}>
          {align ? "verticalAlign: 'super' / 'sub'" : 'verticalAlign: baseline'}
        </div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 40, width: '100%', height: '100%', padding: '0 48px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Formulas />
      <Formulas align />
    </div>
  )
}
`,
  },
  {
    id: 'text-indent',
    title: 'Text indent',
    description:
      'A first-line indent for prose, and a hanging indent from a negative textIndent for references.',
    width: 640,
    height: 320,
    code: `// textIndent indents the first line. A negative indent with the same
// paddingLeft hangs it instead, as in a list of references.

() => {
  const caption = { fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', marginTop: 16 }
  const p = { display: 'block', margin: 0, fontSize: 15, lineHeight: 1.5 }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 36, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <p style={{ ...p, textIndent: 24 }}>
          A first-line indent marks a new paragraph without spending a blank line on it.
        </p>
        <p style={{ ...p, textIndent: 24 }}>
          The paragraph that follows a heading is usually set flush, since the heading already shows where it starts.
        </p>
        <div style={caption}>textIndent: 24</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1.2, gap: 8 }}>
        <p style={{ ...p, paddingLeft: 24, textIndent: -24 }}>
          Bringhurst, R. (2004). The Elements of Typographic Style. Hartley & Marks.
        </p>
        <p style={{ ...p, paddingLeft: 24, textIndent: -24 }}>
          Lupton, E. (2010). Thinking with Type, 2nd ed. Princeton Architectural Press.
        </p>
        <p style={{ ...p, paddingLeft: 24, textIndent: -24 }}>
          Müller-Brockmann, J. (1981). Grid Systems in Graphic Design. Niggli.
        </p>
        <div style={caption}>textIndent: -24, paddingLeft: 24</div>
      </div>
    </div>
  )
}
`,
  },
  {
    id: 'text-tab-size',
    title: 'Tabs in code',
    description:
      "whiteSpace: pre keeps the tabs of gofmt'd code, and tabSize sets how wide they are.",
    width: 640,
    height: 320,
    code: `// whiteSpace: 'pre' keeps the tabs that gofmt indents with. tabSize
// sets the width of a tab in spaces, 8 by default.

() => {
  const source = [
    'func sign(x int) int {',
    '\\tif x < 0 {',
    '\\t\\treturn -1',
    '\\t}',
    '\\treturn 1',
    '}',
  ].join('\\n')
  function Code({ tabSize }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 10 }}>
        <div style={{ display: 'block', whiteSpace: 'pre', tabSize, fontFamily: 'Geist Mono', fontSize: 14, lineHeight: 1.6, padding: 16, borderRadius: 8, backgroundColor: '#fafafa', border: '1px solid #eaeaea' }}>
          {source}
        </div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f' }}>tabSize: {tabSize}</div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, width: '100%', height: '100%', padding: '0 36px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Code tabSize={8} />
      <Code tabSize={2} />
    </div>
  )
}
`,
  },
  {
    id: 'text-word-break',
    title: 'Breaking long words',
    description:
      'overflowWrap and wordBreak decide whether a commit hash in a narrow box overflows or breaks.',
    width: 640,
    height: 320,
    code: `// overflowWrap: 'break-word' breaks a word only when it doesn't fit.
// wordBreak: 'break-all' breaks between any two letters.

() => {
  const rows = [
    ['normal', {}],
    ["overflowWrap: 'break-word'", { overflowWrap: 'break-word' }],
    ["wordBreak: 'break-all'", { wordBreak: 'break-all' }],
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      {rows.map(([label, style]) => (
        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ width: 190, fontFamily: 'Geist Mono', fontSize: 12, color: '#666' }}>{label}</div>
          <div style={{ display: 'block', width: 200, padding: '8px 12px', border: '1px solid #d4d4d4', borderRadius: 6, fontSize: 15, lineHeight: 1.4, ...style }}>
            Fixed in a452447c1e9f0b3d8a6c2e71b94f05d3c8e1a7f2
          </div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'text-decoration-styles',
    title: 'Text decoration',
    description:
      'Decoration lines with their own color, style, thickness and underline offset.',
    width: 640,
    height: 320,
    code: `// textDecorationLine, Color, Style and Thickness, and
// textUnderlineOffset style a decoration apart from the text.

() => {
  const items = [
    [{ textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationColor: '#e5484d', textDecorationThickness: 1.5 }, 'Recieve', 'textDecorationStyle: wavy'],
    [{ textDecorationLine: 'underline', textDecorationColor: '#0070f3', textDecorationThickness: 2, textUnderlineOffset: 6 }, 'Read the docs', 'textUnderlineOffset: 6'],
    [{ textDecorationLine: 'line-through', textDecorationColor: '#8f8f8f', textDecorationThickness: 2, color: '#8f8f8f' }, '$49 a month', 'textDecorationLine: line-through'],
    [{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationThickness: 2 }, 'WCAG 2.2', 'textDecorationStyle: dotted'],
    [{ textDecorationLine: 'underline', textDecorationStyle: 'double', textDecorationThickness: 1.5 }, 'Total due', 'textDecorationStyle: double'],
    [{ textDecorationLine: 'underline', textDecorationStyle: 'dashed', textDecorationThickness: 2 }, 'Typography', 'textDecorationStyle: dashed'],
  ]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignContent: 'center', rowGap: 30, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      {items.map(([style, text, caption]) => (
        <div key={text} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: '50%', gap: 12 }}>
          <div style={{ fontSize: 30, ...style }}>{text}</div>
          <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f' }}>{caption}</div>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'text-counter-styles',
    title: 'Counter styles',
    description:
      'listStyleType numbers list items in Roman, Greek, CJK, kana, Arabic-Indic and Armenian.',
    width: 640,
    height: 320,
    code: `// listStyleType counter styles number the items of an ordered list
// in other numbering systems. start sets the first number.

() => {
  const lists = [
    ['lower-roman', 8, ['Appendix', 'Glossary', 'Index']],
    ['lower-greek', 1, ['Alpha release', 'Beta release', 'Stable']],
    ['armenian', 1, ['Draft', 'Review', 'Publish']],
    ['cjk-decimal', 1, ['草稿', '审阅', '发布']],
    ['hiragana', 1, ['下書き', 'レビュー', '公開']],
    ['arabic-indic', 1, ['Draft', 'Review', 'Publish']],
  ]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignContent: 'center', rowGap: 28, width: '100%', height: '100%', padding: '0 40px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      {lists.map(([type, start, items]) => (
        <div key={type} style={{ display: 'flex', flexDirection: 'column', width: '33.33%', gap: 8 }}>
          <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f' }}>{type}</div>
          <ol start={start} style={{ display: 'block', margin: 0, paddingLeft: 36, listStyleType: type, fontSize: 17, lineHeight: 1.55 }}>
            {items.map((item) => <li key={item}>{item}</li>)}
          </ol>
        </div>
      ))}
    </div>
  )
}
`,
  },
  {
    id: 'text-justify',
    title: 'Justified text',
    description:
      'textAlign: justify stretches the spaces of every line but the last to fill the column.',
    width: 640,
    height: 320,
    code: `// textAlign: 'justify' stretches the spaces of each line to fill the
// column. The last line stays at the start, as in browsers.

() => {
  const text = 'Gutenberg set his 42-line Bible, printed in Mainz around 1455, flush on both sides of every column. To make each line fill the measure exactly, his compositors swapped in ligatures and abbreviations.'
  function Column({ align }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 14 }}>
        <div style={{ display: 'block', textAlign: align, fontSize: 15, lineHeight: 1.55, paddingLeft: 14, borderLeft: '1px solid #eaeaea', borderRight: '1px solid #eaeaea', paddingRight: 14 }}>
          {text}
        </div>
        <div style={{ fontFamily: 'Geist Mono', fontSize: 12, color: '#8f8f8f', paddingLeft: 14 }}>textAlign: {align}</div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 32, width: '100%', height: '100%', padding: '0 36px', boxSizing: 'border-box', backgroundColor: 'white', color: '#171717' }}>
      <Column align="left" />
      <Column align="justify" />
    </div>
  )
}
`,
  },
]

export default examples
