/**
 * Writes a tagged, optionally encrypted PDF 1.7 file.
 */

import { zlibSync } from 'fflate'
import { svgToContent } from './svg.js'
import { createPdfCipher, hex, type PdfCipher } from './aes.js'
import type { WrapDiagnostic } from '../pagination/fragment.js'
import type { SatoriNode } from '../layout.js'

export interface PdfPage {
  svg: string
  width: number
  height: number
  blank?: boolean
  start?: number
  end?: number
  originX?: number
  originY?: number
  textRuns?: {
    x: number
    y: number
    size: number
    str: string
    width?: number
    select?: boolean
    matrix?: [number, number, number, number, number, number]
  }[]
}

/** Node write stream, fs handle `.write`, or any sink that takes bytes. */
export type PdfWriteSink = {
  write(chunk: Uint8Array): unknown | Promise<unknown>
  once?: (event: string, listener: (...args: unknown[]) => void) => unknown
  end?: (cb?: (err?: Error) => void) => unknown
}

export type PdfDestination = WritableStream<Uint8Array> | PdfWriteSink

export interface PdfWriteOptions {
  pages: PdfPage[]
  meta?: { title?: string; author?: string; lang?: string; creationDate?: Date }
  ua?: boolean
  standard?: string[]
  password?: {
    user?: string
    owner?: string
    permissions?: Record<string, boolean>
  }
  nodes?: SatoriNode[]
  diagnostics?: WrapDiagnostic[]
  fonts?: { name: string; data: ArrayBuffer | Buffer }[]
  image?: { compress?: boolean; level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }
  outline?: boolean
  destination?: PdfDestination
}

function pdfDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(
    d.getUTCDate()
  )}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
}

function esc(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function nodeText(n: SatoriNode) {
  const from = (v: unknown): string => {
    if (typeof v === 'string' || typeof v === 'number') return String(v)
    if (Array.isArray(v)) return v.map(from).join('')
    return ''
  }
  const raw = from(n.textContent) || from(n.props?.children)
  return raw.replace(/\s+/g, ' ').trim()
}

/** UTF-16BE hex for Identity-H Tj. JS strings are UTF-16, so this keeps surrogates. */
function overlayHex(s: string) {
  let h = ''
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h += (c >> 8).toString(16).padStart(2, '0')
    h += (c & 255).toString(16).padStart(2, '0')
  }
  return h
}

function overlayWidthPt(s: string, sizePt: number) {
  return (s.length * 500 * sizePt) / 1000
}

function utf16beBytes(s: string) {
  const bytes = new Uint8Array(2 + s.length * 2)
  bytes[0] = 0xfe
  bytes[1] = 0xff
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    bytes[2 + i * 2] = (c >> 8) & 255
    bytes[3 + i * 2] = c & 255
  }
  return bytes
}

function utf16be(s: string) {
  return `<${hex(utf16beBytes(s))}>`
}

function isWebWritable(
  dest: PdfDestination
): dest is WritableStream<Uint8Array> {
  return typeof (dest as WritableStream<Uint8Array>).getWriter === 'function'
}

function openDestination(dest: PdfDestination): {
  write: (chunk: Uint8Array) => Promise<void>
  close: () => Promise<void>
} {
  if (isWebWritable(dest)) {
    const writer = dest.getWriter()
    return {
      write: (chunk) => writer.write(chunk),
      close: () => writer.close(),
    }
  }
  return {
    write: async (chunk) => {
      const ok = dest.write(chunk)
      if (ok === false && typeof dest.once === 'function') {
        await new Promise<void>((resolve, reject) => {
          dest.once!('drain', () => resolve())
          dest.once!('error', (err: unknown) =>
            reject(err instanceof Error ? err : new Error(String(err)))
          )
        })
        return
      }
      await ok
    },
    close: () => Promise.resolve(),
  }
}

class Writer {
  parts: Uint8Array[] = []
  offsets: number[] = []
  n = 0
  private sink?: (chunk: Uint8Array) => Promise<void>
  private tail = Promise.resolve()
  constructor(sink?: (chunk: Uint8Array) => Promise<void>) {
    this.sink = sink
  }
  push(text: string | Uint8Array) {
    const bytes =
      typeof text === 'string' ? new TextEncoder().encode(text) : text
    this.n += bytes.length
    if (this.sink) {
      const write = this.sink
      this.tail = this.tail.then(() => write(bytes))
    } else this.parts.push(bytes)
  }
  obj(id: number, body: string) {
    this.offsets[id] = this.n
    this.push(`${id} 0 obj\n${body}\nendobj\n`)
  }
  async stream(
    id: number,
    dict: string,
    data: string | Uint8Array,
    encrypt?: PdfCipher['encrypt']
  ) {
    let bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
    if (encrypt) bytes = await encrypt(bytes)
    this.offsets[id] = this.n
    this.push(`${id} 0 obj\n<< ${dict} /Length ${bytes.length} >>\nstream\n`)
    this.push(bytes)
    this.push('\nendstream\nendobj\n')
  }
  async flush() {
    await this.tail
  }
  concat() {
    const out = new Uint8Array(this.n)
    let o = 0
    for (const p of this.parts) {
      out.set(p, o)
      o += p.length
    }
    return out
  }
}

function passwordFromNodes(nodes: SatoriNode[]) {
  for (const n of nodes) {
    const raw = n.props?.['data-pdf-password']
    if (typeof raw !== 'string' || !raw) continue
    try {
      return JSON.parse(raw) as PdfWriteOptions['password']
    } catch {
      /* ignore */
    }
  }
}

export async function writePdf(
  options: PdfWriteOptions & { destination: PdfDestination }
): Promise<void>
export async function writePdf(options: PdfWriteOptions): Promise<Uint8Array>
export async function writePdf(
  options: PdfWriteOptions
): Promise<Uint8Array | void> {
  const {
    pages,
    meta = {},
    ua = true,
    standard = [],
    nodes = [],
    image: imageOpt,
    outline: outlineOpt = true,
    destination,
  } = options
  const password = options.password ?? passwordFromNodes(nodes)
  const compress = imageOpt?.compress !== false
  const flateLevel = imageOpt?.level ?? 6
  const flate = (bytes: Uint8Array) =>
    compress ? zlibSync(bytes, { level: flateLevel }) : bytes
  const flateFilter = compress ? '/Filter /FlateDecode' : ''
  if (ua && (!meta.title || !meta.lang)) {
    throw Object.assign(
      new Error('STANDARD_VIOLATION: PDF/UA needs meta.title and meta.lang'),
      { code: 'STANDARD_VIOLATION' }
    )
  }
  const cipher =
    password?.user || password?.owner ? await createPdfCipher(password) : null
  const pdfLit = async (s: string) =>
    cipher
      ? `<${hex(await cipher.encrypt(new TextEncoder().encode(s)))}>`
      : `(${esc(s)})`
  const pdfUtf16 = async (s: string) =>
    cipher ? `<${hex(await cipher.encrypt(utf16beBytes(s)))}>` : utf16be(s)
  const opened = destination ? openDestination(destination) : undefined
  const w = new Writer(opened?.write)
  w.push('%PDF-1.7\n%\x80\x81\x82\x83\n')
  const infoId = 1
  const catalogId = 2
  const pagesId = 3
  const fontId = 4
  const structId = 5
  const outlinesId = 6
  let next = 7
  const pageIds: number[] = []
  const contentIds: number[] = []
  const annotIds: number[][] = []
  const pendingDests: { id: number; rect: string; href: string }[] = []

  const date = meta.creationDate || new Date('2026-01-01T00:00:00Z')
  w.obj(
    infoId,
    `<< /Title ${await pdfUtf16(meta.title || '')} /Author ${await pdfUtf16(
      meta.author || ''
    )} /Creator ${await pdfLit('Satori')} /CreationDate ${await pdfLit(
      pdfDate(date)
    )} /ModDate ${await pdfLit(pdfDate(date))} >>`
  )

  for (const page of pages) {
    const contentId = next++
    const pageId = next++
    contentIds.push(contentId)
    pageIds.push(pageId)
    const pw = page.width * (72 / 96)
    const ph = page.height * (72 / 96)
    const painted = svgToContent(page.svg, page.width, page.height)
    const content = painted.content
    const xobjectIds: { name: string; id: number }[] = []
    for (const xo of painted.xobjects) {
      const id = next++
      xobjectIds.push({ name: xo.name, id })
      const jpeg = xo.filter === 'DCTDecode'
      const filter = jpeg ? `/Filter /${xo.filter}` : flateFilter
      const interp = xo.interpolate ? '/Interpolate true' : ''
      let smask = ''
      if (xo.smask) {
        const mid = next++
        await w.stream(
          mid,
          `/Type /XObject /Subtype /Image /Width ${xo.width} /Height ${xo.height} /ColorSpace /DeviceGray /BitsPerComponent 8 ${flateFilter} ${interp}`,
          flate(xo.smask),
          cipher?.encrypt
        )
        smask = `/SMask ${mid} 0 R`
      }
      await w.stream(
        id,
        `/Type /XObject /Subtype /Image /Width ${xo.width} /Height ${xo.height} /ColorSpace /${xo.colorSpace} /BitsPerComponent 8 ${filter} ${smask} ${interp}`,
        jpeg ? xo.bytes : flate(xo.bytes),
        cipher?.encrypt
      )
    }
    const offsetY = page.start ?? 0
    const sliceH = (page.end ?? page.height + offsetY) - offsetY
    const links = nodes.filter((n) => {
      if (String(n.type).toLowerCase() !== 'a') return false
      if (typeof n.props?.href !== 'string') return false
      const bottom = n.top + n.height
      return bottom > offsetY && n.top < offsetY + sliceH
    })
    const annots: number[] = []
    annotIds.push(annots)
    for (const link of links) {
      const id = next++
      annots.push(id)
      const s = 72 / 96
      const top = Math.max(link.top - offsetY, 0)
      const bottom = Math.min(link.top + link.height - offsetY, sliceH)
      const x = link.left * s
      const y = ph - bottom * s
      const href = String(link.props.href)
      const rect = `${x} ${y} ${x + Math.max(link.width, 4) * s} ${
        ph - top * s
      }`
      if (href.startsWith('#')) {
        pendingDests.push({ id, rect, href })
      } else {
        w.obj(
          id,
          `<< /Type /Annot /Subtype /Link /Rect [${rect}] /Border [0 0 0] /A << /S /URI /URI ${await pdfLit(
            href
          )} >> /Contents ${await pdfLit(href)} >>`
        )
      }
    }
    const s = 72 / 96
    const ox = page.originX ?? 0
    const oy = page.originY ?? 0
    const pageLocal = !!(page.textRuns && page.textRuns.length)
    const runs =
      page.textRuns && page.textRuns.length
        ? page.textRuns
        : nodes
            .filter((n) => {
              const raw = nodeText(n)
              if (!raw) return false
              const us = (n.props?.style as { userSelect?: string } | undefined)
                ?.userSelect
              if (String(us || '').toLowerCase() === 'none') return false
              return n.top + n.height > offsetY && n.top < offsetY + sliceH
            })
            .map((n) => ({
              x: n.left,
              y: n.top + (n.height || 12) * 0.8,
              size: Math.max(6, Math.min(n.height || 12, 48)),
              str: nodeText(n),
              width: n.width,
            }))
    const texts = runs
      .map((r) => {
        if (r.select === false) return ''
        const str = r.str.slice(0, 500)
        if (!str.trim()) return ''
        const size = r.size * s
        const py = pageLocal ? r.y : r.y - offsetY + oy
        const px = ox + r.x
        const layoutW = (r.width ?? 0) * s
        const fontW = overlayWidthPt(str, size)
        const tz =
          layoutW > 0.5 && fontW > 0.5
            ? Math.max(1, Math.min(400, (layoutW / fontW) * 100))
            : 100
        const m = r.matrix
        const n = (v: number) => +v.toFixed(5)
        const tm = m
          ? `${n(m[0])} ${n(-m[1])} ${n(-m[2])} ${n(m[3])} ${n(px * s)} ${n(
              ph - py * s
            )}`
          : `1 0 0 1 ${n(px * s)} ${n(ph - py * s)}`
        return `BT 3 Tr /F1 ${size} Tf ${tz} Tz ${tm} Tm <${overlayHex(
          str
        )}> Tj ET`
      })
      .filter(Boolean)
      .join('\n')
    const pageBytes = new TextEncoder().encode(`q\n${content}\nQ\n${texts}`)
    await w.stream(contentId, flateFilter, flate(pageBytes), cipher?.encrypt)
    const xobj =
      xobjectIds.length > 0
        ? `/XObject << ${xobjectIds
            .map((x) => `/${x.name} ${x.id} 0 R`)
            .join(' ')} >>`
        : ''
    const gsParts = [
      ...painted.fillAlphas.map(
        (k) => `/A${k} << /ca ${k / 100} /CA ${k / 100} >>`
      ),
      ...painted.blendModes.map((n) => `/BM${n} << /BM /${n} >>`),
    ]
    const gs = gsParts.length > 0 ? `/ExtGState << ${gsParts.join(' ')} >>` : ''
    w.obj(
      pageId,
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pw} ${ph}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> ${xobj} ${gs} >> ${
        painted.fillAlphas.length || painted.blendModes.length
          ? '/Group << /Type /Group /S /Transparency /CS /DeviceRGB >>'
          : ''
      } ${
        annots.length
          ? `/Annots [${annots.map((id) => `${id} 0 R`).join(' ')}]`
          : ''
      } /Tabs /S /StructParents ${pageIds.length - 1} >>`
    )
    page.svg = ''
  }

  const cidId = next++
  const fdId = next++
  const cmapId = next++
  w.obj(
    fontId,
    `<< /Type /Font /Subtype /Type0 /BaseFont /Helvetica /Encoding /Identity-H /DescendantFonts [${cidId} 0 R] /ToUnicode ${cmapId} 0 R >>`
  )
  w.obj(
    fdId,
    '<< /Type /FontDescriptor /FontName /Helvetica /Flags 32 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>'
  )
  w.obj(
    cidId,
    `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /Helvetica /CIDSystemInfo << /Registry ${await pdfLit(
      'Adobe'
    )} /Ordering ${await pdfLit(
      'Identity'
    )} /Supplement 0 >> /FontDescriptor ${fdId} 0 R /DW 500 >>`
  )
  await w.stream(
    cmapId,
    flateFilter,
    flate(
      new TextEncoder().encode(
        '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0000> <FFFF> <0000>\nendbfrange\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n'
      )
    ),
    cipher?.encrypt
  )
  w.obj(
    pagesId,
    `<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageIds.length} >>`
  )

  type OutlineNode = {
    title: string
    level: number
    dest: string
    id: number
    kids: OutlineNode[]
  }
  const destOf = (n: SatoriNode) => {
    const s = 72 / 96
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i]
      const start = p.start ?? 0
      const end = p.end ?? start + p.height
      const nextStart = pages[i + 1]?.start
      const here =
        n.top + 0.5 >= start && (nextStart == null || n.top + 0.5 < nextStart)
      if (here) {
        const y = (p.height - Math.max(0, n.top - start)) * s
        return `[${pageIds[i]} 0 R /XYZ 0 ${y} 0]`
      }
    }
    const p0 = pages[0]
    return `[${pageIds[0]} 0 R /XYZ 0 ${(p0 ? p0.height : 0) * (72 / 96)} 0]`
  }
  for (const pending of pendingDests) {
    const name = pending.href.slice(1)
    const target = nodes.find((n) => n.props?.id === name)
    const dest = target
      ? destOf(target)
      : `[${pageIds[0]} 0 R /XYZ 0 ${(pages[0]?.height ?? 0) * (72 / 96)} 0]`
    w.obj(
      pending.id,
      `<< /Type /Annot /Subtype /Link /Rect [${
        pending.rect
      }] /Border [0 0 0] /Dest ${dest} /Contents ${await pdfLit(
        pending.href
      )} >>`
    )
  }
  const headingLevel = (n: SatoriNode) => {
    const t = String(n.type).toLowerCase()
    if (/^h[1-6]$/.test(t)) return Number(t[1])
    const role = String(n.props?.role || '')
    if (/^h[1-6]$/.test(role)) return Number(role[1])
    if (
      n.props?.bookmark &&
      n.props.bookmark !== false &&
      n.props.bookmark !== '0'
    )
      return 1
    return 0
  }
  const outlineTitle = (n: SatoriNode) => {
    if (typeof n.props?.bookmark === 'string' && n.props.bookmark !== '0')
      return n.props.bookmark
    const data = n.props?.['data-bookmark']
    if (typeof data === 'string' && data !== '0') return data
    return String(n.textContent || '').trim()
  }
  const outlineItems: OutlineNode[] = []
  if (outlineOpt) {
    const stack: OutlineNode[] = []
    for (const n of nodes) {
      if (n.props?.bookmark === false || n.props?.['data-bookmark'] === '0')
        continue
      const level = headingLevel(n)
      if (!level) continue
      const title = outlineTitle(n)
      if (!title) continue
      const item: OutlineNode = {
        title,
        level,
        dest: destOf(n),
        id: next++,
        kids: [],
      }
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
      if (!stack.length) outlineItems.push(item)
      else stack[stack.length - 1].kids.push(item)
      stack.push(item)
    }
  }
  const outlineCount = (items: OutlineNode[]): number =>
    items.reduce((n, it) => n + 1 + outlineCount(it.kids), 0)
  const writeOutline = async (
    item: OutlineNode,
    parent: number,
    prev?: number,
    nextItem?: number
  ) => {
    const first = item.kids[0]
    const last = item.kids[item.kids.length - 1]
    w.obj(
      item.id,
      `<< /Title ${await pdfUtf16(item.title)} /Parent ${parent} 0 R /Dest ${
        item.dest
      }${prev ? ` /Prev ${prev} 0 R` : ''}${
        nextItem ? ` /Next ${nextItem} 0 R` : ''
      }${
        first
          ? ` /First ${first.id} 0 R /Last ${last.id} 0 R /Count ${outlineCount(
              item.kids
            )}`
          : ''
      } >>`
    )
    for (let i = 0; i < item.kids.length; i++) {
      await writeOutline(
        item.kids[i],
        item.id,
        item.kids[i - 1]?.id,
        item.kids[i + 1]?.id
      )
    }
  }
  for (let i = 0; i < outlineItems.length; i++) {
    await writeOutline(
      outlineItems[i],
      outlinesId,
      outlineItems[i - 1]?.id,
      outlineItems[i + 1]?.id
    )
  }
  w.obj(
    outlinesId,
    `<< /Type /Outlines /Count ${outlineCount(outlineItems)} ${
      outlineItems.length
        ? `/First ${outlineItems[0].id} 0 R /Last ${
            outlineItems.at(-1)!.id
          } 0 R`
        : ''
    } >>`
  )

  const kids: string[] = []
  const pId = next++
  kids.push(`${pId} 0 R`)
  w.obj(
    pId,
    `<< /S /Document /P ${structId} 0 R /K [${pageIds
      .map((_, i) => i)
      .join(' ')}] /Lang ${await pdfLit(meta.lang || 'en')} >>`
  )
  for (const n of nodes) {
    const role =
      n.type === 'table'
        ? 'Table'
        : n.type === 'tr'
        ? 'TR'
        : n.type === 'th'
        ? 'TH'
        : n.type === 'td'
        ? 'TD'
        : n.type === 'thead'
        ? 'THead'
        : n.type === 'tbody'
        ? 'TBody'
        : n.type === 'tfoot'
        ? 'TFoot'
        : n.type === 'caption'
        ? 'Caption'
        : n.type === 'a'
        ? 'Link'
        : n.type === 'img'
        ? 'Figure'
        : n.type === 'em'
        ? 'Em'
        : n.type === 'strong' || n.type === 'b'
        ? 'Strong'
        : n.type === 'p'
        ? 'P'
        : /^h[1-6]$/.test(n.type)
        ? n.type.toUpperCase()
        : n.type === 'li'
        ? 'LI'
        : n.type === 'ul' || n.type === 'ol'
        ? 'L'
        : n.type === 'section' || n.type === 'article'
        ? 'Sect'
        : null
    if (!role) continue
    const id = next++
    const extra = [
      n.type === 'img' && n.props?.alt
        ? `/Alt ${await pdfUtf16(String(n.props.alt))}`
        : '',
      n.type === 'th' || n.props?.scope
        ? `/Scope /${n.props?.scope === 'row' ? 'Row' : 'Column'}`
        : '',
    ]
      .filter(Boolean)
      .join(' ')
    w.obj(id, `<< /S /${role} /P ${pId} 0 R ${extra} >>`)
  }
  w.obj(
    structId,
    `<< /Type /StructTreeRoot /K [${kids.join(' ')}] /ParentTreeNextKey 0 >>`
  )

  const mark = ua ? '/MarkInfo << /Marked true >>' : ''
  const viewer = ua ? '/ViewerPreferences << /DisplayDocTitle true >>' : ''
  const std = standard.includes('pdf-ua-1') ? '/Metadata 0 0 R' : ''
  w.obj(
    catalogId,
    `<< /Type /Catalog /Pages ${pagesId} 0 R /Lang ${await pdfLit(
      meta.lang || 'en'
    )} ${mark} ${viewer} /StructTreeRoot ${structId} 0 R /Outlines ${outlinesId} 0 R ${std} >>`
  )

  let encryptId = 0
  if (cipher) {
    encryptId = next++
    w.obj(encryptId, cipher.dictBody)
  }

  const xref = w.n
  const count = next
  w.push(`xref\n0 ${count}\n`)
  w.push('0000000000 65535 f \n')
  for (let i = 1; i < count; i++) {
    w.push(`${String(w.offsets[i] || 0).padStart(10, '0')} 00000 n \n`)
  }
  const encRef = encryptId ? `/Encrypt ${encryptId} 0 R` : ''
  const fileId = cipher
    ? hex(crypto.getRandomValues(new Uint8Array(16)))
    : 'a'.repeat(32)
  const fileId2 = cipher
    ? hex(crypto.getRandomValues(new Uint8Array(16)))
    : 'a'.repeat(32)
  w.push(
    `trailer\n<< /Size ${count} /Root ${catalogId} 0 R /Info ${infoId} 0 R ${encRef} /ID [<${fileId}> <${fileId2}>] >>\nstartxref\n${xref}\n%%EOF\n`
  )
  await w.flush()
  if (opened) {
    await opened.close()
    return
  }
  return w.concat()
}
