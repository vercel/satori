import type { Category } from './types'

const category: Category = {
  id: 'css',
  title: 'Stylesheets',
  description:
    'Style tags with selectors, variables, pseudo-elements and queries.',
  examples: [
    {
      id: 'stylesheet',
      title: 'Stylesheets',
      description:
        'Style elements with a style tag: selectors, nesting and media queries.',
      code: `// Style elements with a <style> tag, like in browsers: selectors,
// nesting, the cascade, CSS variables and media queries.

<div className="card">
  <style>{\`
    .card {
      --accent: #6366f1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      width: 100%;
      padding: 48px;
      box-sizing: border-box;
      background: linear-gradient(135deg, #f8fafc, #e0e7ff);
      color: #0f172a;

      & h1 {
        margin: 0;
        font-size: 56px;
        line-height: 1.1;
        letter-spacing: -0.03em;
      }
      & h1 em {
        font-style: normal;
        color: var(--accent);
      }

      & ul {
        display: flex;
        gap: 12px;
        margin: 0;
        padding: 0;
      }
      & li {
        display: flex;
        padding: 6px 18px;
        border: 2px solid var(--accent);
        border-radius: 999px;
        color: var(--accent);
        font-size: 22px;

        &:first-child {
          background: var(--accent);
          color: white;
        }
      }

      & footer {
        display: flex;
        justify-content: space-between;
        color: #64748b;
        font-size: 20px;
      }

      /* Try a width below 600px. */
      @media (width < 600px) {
        padding: 24px;
        & h1 { font-size: 36px }
        & li:nth-child(n + 3) { display: none }
      }
    }
  \`}</style>
  <h1>
    Style your images with <em>CSS</em>
  </h1>
  <ul>
    <li>Selectors</li>
    <li>Nesting</li>
    <li>Cascade</li>
    <li>@media</li>
  </ul>
  <footer>
    <span>vercel/satori</span>
    <span>og-playground</span>
  </footer>
</div>
`,
    },
    {
      id: 'css-variables',
      title: 'CSS variables',
      description:
        'Theme a pricing table with custom properties, calc() and clamp().',
      width: 800,
      height: 440,
      code: `// Custom properties theme each card: a plan overrides --accent, the
// featured one swaps the surface colors, and calc() derives spacing.

<div className="pricing">
  <style>{\`
    .pricing {
      --radius: 18px;
      --gap: 16px;
      display: flex;
      align-items: center;
      gap: var(--gap);
      width: 100%;
      height: 100%;
      padding: 0 calc(var(--gap) * 2);
      box-sizing: border-box;
      background: #f3f4f1;
    }
    .plan {
      --accent: #0d9488;
      --bg: white;
      --fg: #111827;
      --muted: #6b7280;
      --pad: 24px;
      display: flex;
      flex-direction: column;
      flex: 1;
      padding: var(--pad);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--fg);
      border: 1px solid color-mix(in srgb, var(--fg) 10%, transparent);
    }
    .plan.team {
      --accent: #a3e635;
      --bg: #111827;
      --fg: #f9fafb;
      --muted: #9ca3af;
      --pad: 30px;
    }
    .plan.scale { --accent: #6366f1 }
    .token { font-family: "Geist Mono"; font-size: 12px; font-variant-ligatures: none; color: var(--muted) }
    .name { margin-top: 14px; font-size: 18px; font-weight: 700 }
    .price {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin: calc(var(--pad) / 3) 0 calc(var(--pad) / 2);
      font-size: clamp(32px, calc(var(--pad) * 1.6), 44px);
      font-weight: 700;
      letter-spacing: -1.5px;
    }
    .price span { font-size: 15px; font-weight: 400; letter-spacing: 0; color: var(--muted) }
    .feature { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 15px }
    .feature::before {
      content: "";
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--accent);
    }
    .cta {
      display: flex;
      justify-content: center;
      margin-top: 14px;
      padding: 10px;
      border-radius: calc(var(--radius) / 2);
      background: var(--accent);
      color: var(--bg);
      font-size: 15px;
      font-weight: 700;
    }
  \`}</style>
  {[
    ['starter', 'Starter', '$0', ['3 projects', 'Community support', '1 GB storage'], '--accent: #0d9488'],
    ['team', 'Team', '$24', ['Unlimited projects', 'Priority support', '100 GB storage'], '--pad: 30px'],
    ['scale', 'Scale', '$89', ['Single sign-on', 'Audit logs', '1 TB storage'], '--accent: #6366f1'],
  ].map(([id, name, price, features, token]) => (
    <div key={id} className={'plan ' + id}>
      <div className="token">{token}</div>
      <div className="name">{name}</div>
      <div className="price">{price}<span>/ seat / mo</span></div>
      {features.map((f) => <div key={f} className="feature">{f}</div>)}
      <div className="cta">Choose {name}</div>
    </div>
  ))}
</div>
`,
    },
    {
      id: 'pseudo-elements',
      title: 'Pseudo-elements',
      description:
        '::before and ::after with content, attr() and counters for numbering and decoration.',
      width: 800,
      height: 420,
      code: `// ::before and ::after add content from CSS: counter() numbers the
// steps, attr() reads a data attribute, and quotes wrap the testimonial.

<div className="page">
  <style>{\`
    .page {
      display: flex;
      gap: 40px;
      width: 100%;
      height: 100%;
      padding: 44px 48px;
      box-sizing: border-box;
      background: #fffaf3;
      color: #1f1a14;
    }
    h2 { margin: 0 0 22px; font-size: 30px; letter-spacing: -0.8px }
    .steps { display: flex; flex-direction: column; flex: 1; counter-reset: step }
    .step {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px 0;
      border-top: 1px solid #eadfce;
      font-size: 18px;
      counter-increment: step;

      &::before {
        content: counter(step, decimal-leading-zero);
        font-family: "Geist Mono";
        font-size: 14px;
        color: #c2410c;
      }
      &::after {
        content: attr(data-time);
        margin-left: auto;
        padding: 3px 10px;
        border-radius: 999px;
        background: #f5e8d6;
        font-size: 13px;
        color: #8a6f4e;
      }
      &.done { color: #a8957c }
      &.done span { text-decoration: line-through }
      &.done::after { content: "Done"; background: #dcfce7; color: #15803d }
    }
    blockquote {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      width: 270px;
      margin: 0;
      padding: 28px;
      border-radius: 20px;
      background: #1f1a14;
      color: #fffaf3;
    }
    blockquote p {
      margin: 0;
      font-size: 25px;
      line-height: 1.3;
      letter-spacing: -0.4px;
      font-weight: 700;
      &::before { content: open-quote; color: #fb923c }
      &::after { content: close-quote; color: #fb923c }
    }
    cite { font-style: normal; font-size: 14px; color: #bfae96 }
    cite::before { content: "— " }
  \`}</style>
  <div className="steps">
    <h2>Set up your workspace</h2>
    <div className="step done" data-time="1 min"><span>Create your account</span></div>
    <div className="step" data-time="2 min">Invite your teammates</div>
    <div className="step" data-time="5 min">Connect a repository</div>
    <div className="step" data-time="1 min">Deploy your first preview</div>
  </div>
  <blockquote>
    <p>We had our first preview live before the coffee was ready.</p>
    <cite>Priya Natarajan, Fieldwork Studio</cite>
  </blockquote>
</div>
`,
    },
    {
      id: 'container-queries',
      title: 'Container queries',
      description:
        'One component, two container sizes: @container switches its layout and cqw units scale it.',
      width: 800,
      height: 420,
      code: `// The same card in a narrow and a wide container: @container switches
// its layout, and cqw units size the cover and title to the container.

() => {
  function Episode() {
    return (
      <div className="episode">
        <div className="cover">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="#f9a8d4">
            <path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-2.1A7 7 0 0 1 5 12z" />
          </svg>
        </div>
        <div className="body">
          <div className="kicker">Episode 48 · 42 min</div>
          <div className="title">The architecture of quiet rooms</div>
          <div className="summary">An acoustician on designing libraries, studios and homes for silence.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="stage">
      <style>{\`
        .stage { display: flex; align-items: flex-start; gap: 28px; width: 100%; height: 100%; padding: 32px; box-sizing: border-box; background: #ecebf3 }
        .slot { display: flex; flex-direction: column; gap: 10px; container-type: inline-size }
        .label { font-family: "Geist Mono"; font-size: 12px; color: #6e6a85 }
        .episode {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding: 16px;
          border-radius: 18px;
          background: white;
          color: #1d1b2e;
        }
        .cover {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 36cqw;
          border-radius: 12px;
          background: #2b2540;
        }
        .body { display: flex; flex-direction: column; gap: 6px }
        .kicker { font-size: 14px; font-weight: 700; color: #be185d }
        .title { font-size: 9cqw; font-weight: 700; line-height: 1.1; letter-spacing: -0.5px }
        .summary { font-size: 14px; line-height: 1.45; color: #5d5a73 }

        @container (width > 400px) {
          .episode { flex-direction: row; align-items: center; padding: 20px }
          .cover { flex-shrink: 0; width: 34cqw; height: 34cqw }
          .title { font-size: 5.4cqw }
          .summary { font-size: 16px }
        }
      \`}</style>
      <div className="slot" style={{ width: 250 }}>
        <div className="label">250px · stacked</div>
        <Episode />
      </div>
      <div className="slot" style={{ flex: 1 }}>
        <div className="label">width &gt; 400px · side by side</div>
        <Episode />
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'selectors',
      title: 'Selectors',
      description:
        'Style a table with :nth-child(), :not(), :has() and attribute selectors instead of props.',
      width: 800,
      height: 440,
      code: `// Style a table from data, not props: :nth-child() stripes rows,
// attribute selectors color the status, and :has() flags rows with a note.

<div className="invoices">
  <style>{\`
    .invoices {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      padding: 36px 44px;
      box-sizing: border-box;
      background: #f8fafc;
      color: #0f172a;
      font-size: 15px;
    }
    h2 { margin: 0 0 18px; font-size: 26px; letter-spacing: -0.6px }
    .table { display: flex; flex-direction: column; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: white }
    .row { display: flex; align-items: center; padding: 12px 18px }
    .row > div { width: 120px }
    .row > div:first-child { flex: 1 }
    .row > div:last-child { text-align: right }
    .row:not(:last-child) { border-bottom: 1px solid #eef2f6 }
    .row:nth-child(even of .item) { background: #f8fafc }
    .row.head { padding-top: 10px; padding-bottom: 10px; font-size: 14px; color: #64748b }
    .row:has(.note) { box-shadow: inset 4px 0 0 #f59e0b }
    .note { margin-left: 8px; font-size: 13px; color: #b45309 }

    [data-status] { display: flex; align-items: center; gap: 8px }
    [data-status]::before { content: ""; width: 8px; height: 8px; border-radius: 50% }
    [data-status="paid"]::before { background: #22c55e }
    [data-status="due"]::before { background: #3b82f6 }
    [data-status="overdue"] { color: #dc2626; font-weight: 700 }
    [data-status="overdue"]::before { background: #dc2626 }
    [data-status^="draft"] { color: #94a3b8 }
    [data-status^="draft"]::before { border: 1.5px dashed #94a3b8 }

    footer { display: flex; gap: 18px; margin-top: 16px; font-family: "Geist Mono"; font-size: 12px; color: #64748b }
  \`}</style>
  <h2>Invoices</h2>
  <div className="table">
    <div className="row head"><div>Client</div><div>Status</div><div>Amount</div></div>
    <div className="row item"><div>Larkspur Bakery</div><div data-status="paid">Paid</div><div>$1,240.00</div></div>
    <div className="row item"><div>Northwind Cycles<span className="note">Partial refund</span></div><div data-status="due">Due May 30</div><div>$860.00</div></div>
    <div className="row item"><div>Okafor &amp; Sons</div><div data-status="overdue">Overdue</div><div>$3,115.50</div></div>
    <div className="row item"><div>Pine Street Clinic</div><div data-status="paid">Paid</div><div>$420.00</div></div>
    <div className="row item"><div>Tidewater Films</div><div data-status="draft-2">Draft</div><div>$2,000.00</div></div>
  </div>
  <footer>
    <span>:nth-child(even of .item)</span>
    <span>:not(:last-child)</span>
    <span>:has(.note)</span>
    <span>[data-status^="draft"]</span>
  </footer>
</div>
`,
    },
  ],
}

export default category
