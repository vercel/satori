/**
 * Rentner-aligned PDF helpers: HTML + CSS that satori/pdf paginates.
 */

import {
  createElement,
  Fragment,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react'
import { pageCssSize } from '../pagination/page.js'
import type { PageNumberFormat } from '../handler/stylesheet.js'

type SizeName = 'A3' | 'A4' | 'A5' | 'Letter' | 'Legal'
type PageSize = SizeName | { width: number; height: number }

function merge(
  className: string | undefined,
  style: CSSProperties | undefined,
  extra: CSSProperties
): { className?: string; style: CSSProperties } {
  return { className, style: { ...extra, ...style } }
}

const PAD = [
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
] as const

/** HTML ignores padding on `table`. Put it on cells. */
function splitPadding(style: CSSProperties | undefined) {
  const rest: CSSProperties = { ...style }
  const pad: CSSProperties = {}
  for (const key of PAD) {
    if (rest[key] != null) {
      pad[key] = rest[key]
      delete rest[key]
    }
  }
  return { pad, rest }
}

export function Document({
  children,
  title,
  author,
  lang,
  outline,
  password,
  style,
  className,
}: {
  children?: ReactNode
  title?: string
  author?: string
  lang?: string
  keywords?: string[]
  creationDate?: Date | string
  outline?: boolean
  /** AES-256 Standard security when `user` or `owner` is set. */
  password?: {
    user?: string
    owner?: string
    permissions?: Record<string, boolean>
  }
  style?: CSSProperties
  className?: string
}) {
  const kids = ([] as ReactNode[]).concat(children ?? []).flat()
  let pageSeen = false
  const pages = kids.map((child) => {
    if (!isValidElement(child) || child.type !== Page) return child
    const isFirst = !pageSeen
    pageSeen = true
    if (isFirst) return child
    const props = child.props as { first?: boolean; children?: ReactNode }
    if (props.first != null) return child
    return createElement(
      Page,
      { ...props, first: false, key: child.key ?? undefined },
      props.children
    )
  })
  const first = pages.find((c) => isValidElement(c) && c.type === Page) as
    | ReactElement
    | undefined
  const size = (first?.props as { size?: PageSize })?.size
  const orientation = (
    first?.props as { orientation?: 'portrait' | 'landscape' }
  )?.orientation
  const box = pageCssSize(size, orientation)
  const named =
    typeof size === 'string'
      ? size
      : orientation === 'landscape'
      ? 'A4 landscape'
      : 'A4'
  const css = `@page { size: ${
    typeof size === 'string' ? named : `${box.width}px ${box.height}px`
  }; }
.satori-page { box-sizing: border-box; border-collapse: collapse; }
.satori-page td { vertical-align: top; }
.satori-page + .satori-page { break-before: page; }`
  return createElement(
    'div',
    {
      ...merge(className, style, { display: 'flex', flexDirection: 'column' }),
      'data-satori-document': '',
      'data-pdf-password': password ? JSON.stringify(password) : undefined,
      'data-title': title,
      'data-author': author,
      lang,
      'data-outline': outline === false ? '0' : '1',
    },
    [createElement('style', { key: 'satori-page-css' }, css), ...pages]
  )
}

function cell(child: ReactNode, pad: CSSProperties, key?: string | number) {
  return createElement(
    'td',
    { key, style: { verticalAlign: 'top', ...pad } },
    child
  )
}

/** One body row for in-flow content. `PageBreak` sets `break-before` on the next row. */
function tableBodyRows(children: ReactNode, pad: CSSProperties) {
  const list = ([] as ReactNode[]).concat(children ?? []).flat()
  const rows: ReactNode[] = []
  let buf: ReactNode[] = []
  let breakBefore: 'page' | undefined
  const flush = () => {
    if (!buf.length) return
    rows.push(
      createElement(
        'tr',
        { key: rows.length, style: breakBefore ? { breakBefore } : undefined },
        cell(
          buf.map((c, i) => createElement(Fragment, { key: i }, c)),
          pad
        )
      )
    )
    buf = []
    breakBefore = undefined
  }
  for (const child of list) {
    if (isValidElement(child) && child.type === PageBreak) {
      flush()
      breakBefore = 'page'
    } else buf.push(child)
  }
  flush()
  return rows
}

export function Page({
  children,
  size,
  orientation,
  header,
  footer,
  first,
  numbering,
  className,
  style,
}: {
  children?: ReactNode
  size?: PageSize
  orientation?: 'portrait' | 'landscape'
  header?: ReactNode
  footer?: ReactNode
  first?: boolean
  numbering?: { start?: number; format?: PageNumberFormat }
  className?: string
  style?: CSSProperties
}) {
  const box = pageCssSize(size, orientation)
  const useTable = !!(header || footer)
  const { pad, rest } = useTable
    ? splitPadding(style)
    : { pad: {} as CSSProperties, rest: style }
  return createElement(
    useTable ? 'table' : 'div',
    {
      ...merge(className, rest, {
        display: useTable ? 'table' : 'flex',
        flexDirection: useTable ? undefined : 'column',
        width: box.width,
        minHeight: box.height,
        boxSizing: 'border-box',
        breakBefore: first === false ? 'page' : undefined,
      }),
      className: ['satori-page', className].filter(Boolean).join(' '),
      'data-satori-page': '',
      'data-page-width': box.width,
      'data-page-height': box.height,
      'data-numbering-start': numbering?.start,
      'data-numbering-format': numbering?.format,
    },
    header
      ? createElement(
          'thead',
          { key: 'head', style: { breakInside: 'avoid' } },
          createElement('tr', null, cell(header, pad))
        )
      : null,
    createElement(
      useTable ? 'tbody' : 'div',
      useTable
        ? { key: 'body' }
        : { key: 'body', style: { display: 'flex', flexDirection: 'column' } },
      useTable ? tableBodyRows(children, pad) : children
    ),
    footer
      ? createElement(
          'tfoot',
          {
            key: 'foot',
            'data-satori-page-footer': '',
            style: { breakInside: 'avoid' },
          },
          createElement('tr', null, cell(footer, pad))
        )
      : null
  )
}

export function PageBreak() {
  return createElement('div', {
    style: { breakBefore: 'page' },
    'data-satori-page-break': '',
  })
}

export function Keep({
  children,
  withNext,
  className,
  style,
}: {
  children?: ReactNode
  withNext?: boolean
  className?: string
  style?: CSSProperties
}) {
  return createElement(
    'div',
    merge(className, style, {
      display: 'flex',
      flexDirection: 'column',
      breakInside: 'avoid',
      breakAfter: withNext ? 'avoid' : undefined,
    }),
    children
  )
}

export function View({
  children,
  className,
  style,
  id,
  bookmark,
  lang,
  dir,
  role,
  alt,
}: {
  children?: ReactNode
  className?: string
  style?: CSSProperties
  id?: string
  bookmark?: string | false
  lang?: string
  dir?: string
  role?: string
  alt?: string
}) {
  return createElement(
    'div',
    {
      ...merge(className, style, { display: 'flex' }),
      id,
      lang,
      dir,
      role,
      'aria-label': alt,
      'data-bookmark': bookmark === false ? '0' : bookmark,
    },
    children
  )
}

const TEXT_TAGS: Record<string, string> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  p: 'p',
  span: 'span',
  strong: 'strong',
  em: 'em',
  code: 'code',
}

export function Text({
  children,
  role,
  className,
  style,
  id,
  bookmark,
  lang,
  marker,
}: {
  children?: ReactNode
  role?: string
  className?: string
  style?: CSSProperties
  id?: string
  bookmark?: string | false
  lang?: string
  marker?: unknown
}) {
  void marker
  const tag = TEXT_TAGS[role || ''] || 'div'
  return createElement(
    tag,
    {
      ...merge(className, style, {}),
      id,
      lang,
      'data-bookmark': bookmark === false ? '0' : bookmark,
    },
    children
  )
}

export function Link({
  children,
  href,
  className,
  style,
}: {
  children?: ReactNode
  href?: string
  className?: string
  style?: CSSProperties
}) {
  return createElement(
    'a',
    { ...merge(className, style, { display: 'flex' }), href },
    children
  )
}

export function Image({
  src,
  alt,
  className,
  style,
}: {
  src?: string
  alt?: string
  className?: string
  style?: CSSProperties
}) {
  return createElement('img', {
    ...merge(className, style, {}),
    src,
    alt: alt ?? '',
  })
}

export function PageNumber({ format }: { format?: PageNumberFormat }) {
  return createElement(
    'span',
    {
      'data-satori-pdf': 'page-number',
      'data-format': format,
      className: 'satori-pn',
    },
    '0'
  )
}

export function TotalPages({
  scope,
  format,
}: {
  scope?: 'document' | 'section'
  format?: PageNumberFormat
}) {
  return createElement(
    'span',
    {
      'data-satori-pdf': 'total-pages',
      'data-scope': scope,
      'data-format': format,
      className: 'satori-tp',
    },
    '0'
  )
}

export function PageReference({
  target,
  format,
}: {
  target: string
  format?: PageNumberFormat
}) {
  return createElement(
    'span',
    {
      'data-satori-pdf': 'page-ref',
      'data-target': target,
      'data-format': format,
      className: 'satori-pr',
    },
    '0'
  )
}
