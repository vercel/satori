import type { Category } from './types'
import cv from './pdf-cv'
import cvColumns from './pdf-cv-columns'
import more from './pdf-more'

const category: Category = {
  id: 'pdf',
  title: 'PDF and pages',
  description:
    'Paged PDF from satori/pdf: breaks, split boxes, @page, columns and tables.',
  examples: [
    {
      id: 'pdf-helpers',
      title: 'Document helpers',
      description:
        'Document, Page, Keep, PageBreak, page numbers and a nested outline from headings.',
      width: 794,
      height: 1123,
      renderType: 'pdf' as const,
      code: `// Helpers from satori/pdf: they emit HTML and CSS. Open the PDF tab.
() => (
  <Document title="Notes" lang="en">
    <Page
      size="A4"
      style={{ padding: '0 40px', fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}
      header={
        <div style={{ padding: '20px 0', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#c2410c', display: 'flex', justifyContent: 'space-between' }}>
          <span>Field notes</span>
          <span>Q4 notes</span>
        </div>
      }
      footer={
        <div style={{ paddingTop: 10, fontSize: 11, color: '#78716c', display: 'flex' }}>
          Page <PageNumber /> of <TotalPages />
        </div>
      }
    >
      <h1 style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>Quarterly notes</h1>
      <p style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.5, color: '#44403c' }}>
        See the appendix on page <PageReference target="appendix" />.
      </p>
      <Keep>
        <h2 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700 }}>Summary</h2>
        <div style={{ height: 80, backgroundColor: '#1c1917', color: '#f6f3ec', borderRadius: 12, padding: 16, fontSize: 13, lineHeight: 1.45 }}>
          Kept together. Keep wraps this heading and card so they do not split.
        </div>
      </Keep>
      <PageBreak />
      <h2 id="appendix" style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700 }}>Appendix</h2>
      <div style={{ height: 120, backgroundColor: '#fff', borderRadius: 12, padding: 16, fontSize: 13, lineHeight: 1.5, borderLeft: '4px solid #c2410c' }}>
        New page after PageBreak. The id on this heading is the PageReference target.
      </div>
    </Page>
    <Page size="A4" style={{ padding: 40, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#c2410c' }}>Close</div>
      <h2 style={{ margin: '8px 0 0', fontSize: 28, fontWeight: 700, letterSpacing: -0.8 }}>Closing</h2>
      <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.5, color: '#44403c', maxWidth: 480 }}>
        A second Page in the same Document. Header and footer apply only to the first Page in this file.
      </p>
    </Page>
  </Document>
)
`,
    },
    {
      id: 'pdf-password',
      title: 'Password',
      description:
        'AES-256 user password. Open the PDF tab or download. Unlock with: satori',
      width: 794,
      height: 1123,
      renderType: 'pdf' as const,
      code: `// Document.password writes ISO 32000-2 AES-256. User password: satori

() => (
  <Document
    title="Locked note"
    lang="en"
    password={{ user: 'satori', owner: 'satori' }}
  >
    <Page
      size="A4"
      style={{ padding: 40, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}
    >
      <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#c2410c' }}>
        Encrypted PDF
      </div>
      <h1 style={{ margin: '8px 0 12px', fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>
        Unlock with satori
      </h1>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#44403c', maxWidth: 480 }}>
        The PDF viewer asks for the user password. Type satori, then download the file and open it.
      </p>
    </Page>
  </Document>
)
`,
    },
    {
      id: 'pdf-user-select',
      title: 'user-select',
      description:
        'user-select: none omits the PDF text overlay. Download the PDF. Find finds body copy, not the masthead.',
      width: 794,
      height: 1123,
      renderType: 'pdf' as const,
      code: `// css-ui-4 user-select: none. PDF Find uses the same overlay as selection.
// That overlay is omitted here. Glyphs still paint.

() => (
  <Document title="Select" lang="en">
    <Page
      size="A4"
      style={{ padding: 40, fontFamily: 'Geist', color: '#1c1917', backgroundColor: '#f6f3ec' }}
    >
      <div
        style={{
          userSelect: 'none',
          fontSize: 11,
          letterSpacing: 1.4,
          textTransform: 'uppercase',
          color: '#c2410c',
        }}
      >
        Masthead — not in Find
      </div>
      <h1 style={{ margin: '8px 0 12px', fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>
        Foliage in the folio
      </h1>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#44403c', maxWidth: 480 }}>
        Download the PDF. Search for foliage: this paragraph has an overlay. Search for Masthead: no hit.
        PDF has no per-span search without selection.
      </p>
    </Page>
  </Document>
)
`,
    },
    cv,
    cvColumns,
    ...more,
  ],
}

export default category
