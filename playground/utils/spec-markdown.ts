/**
 * Converts the spec of Satori's CSS extensions (`public/spec/index.html`, a
 * hand-written page with a known set of elements) to Markdown, for agents.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'parse5'

type Node = {
  nodeName: string
  tagName?: string
  value?: string
  attrs?: { name: string; value: string }[]
  childNodes?: Node[]
}

const attr = (node: Node, name: string) =>
  (node.attrs || []).find((a) => a.name === name)?.value

const hasClass = (node: Node, name: string) =>
  (attr(node, 'class') || '').split(/\s+/).includes(name)

function find(node: Node, tag: string): Node | undefined {
  if (node.tagName === tag) return node
  for (const child of node.childNodes || []) {
    const found = find(child, tag)
    if (found) return found
  }
}

function text(node: Node): string {
  if (node.nodeName === '#text') return node.value || ''
  return (node.childNodes || []).map(text).join('')
}

function code(value: string) {
  const ticks = value.includes('`') ? '``' : '`'
  const pad = value.startsWith('`') || value.endsWith('`') ? ' ' : ''
  return ticks + pad + value + pad + ticks
}

/** Inline content, with whitespace collapsed. */
function inline(node: Node, origin: string): string {
  const children = () =>
    (node.childNodes || []).map((child) => inline(child, origin)).join('')
  switch (node.nodeName) {
    case '#text':
      return (node.value || '').replace(/\s+/g, ' ')
    case '#comment':
      return ''
    case 'code':
      return code(text(node).replace(/\s+/g, ' '))
    case 'em':
    case 'dfn':
      return `*${children().trim()}*`
    case 'strong':
      return `**${children().trim()}**`
    case 'br':
      return '\n'
    case 'span':
      // "implemented" badges are written on the heading's own line.
      return hasClass(node, 'status') ? '' : children()
    case 'a': {
      const href = attr(node, 'href') || ''
      const label = children().trim()
      if (!href) return label
      return `[${label}](${absolute(href, origin)})`
    }
    case 'img': {
      const src = attr(node, 'src') || ''
      return `![${attr(node, 'alt') || ''}](${absolute(src, origin)})`
    }
    default:
      return children()
  }
}

function absolute(href: string, origin: string) {
  if (/^[a-z]+:/i.test(href) || href.startsWith('#')) return href
  return origin + (href.startsWith('/') ? href : '/spec/' + href)
}

/** Block content, as Markdown paragraphs. */
function block(node: Node, origin: string): string[] {
  const out: string[] = []
  const inlineOf = (n: Node) => inline(n, origin).trim()

  for (const child of node.childNodes || []) {
    switch (child.nodeName) {
      case '#text':
        if ((child.value || '').trim()) out.push(inlineOf(child))
        break
      case 'h1':
        out.push(`# ${inlineOf(child)}`)
        break
      case 'h2':
      case 'h3': {
        const level = child.nodeName === 'h2' ? '##' : '###'
        const status = (child.childNodes || []).find(
          (n) => n.tagName === 'span' && hasClass(n, 'status')
        )
        out.push(`${level} ${inlineOf(child)}`)
        if (status) out.push(`Status: ${text(status).trim()}.`)
        break
      }
      case 'p':
        if (hasClass(child, 'note')) out.push(`> **Note:** ${inlineOf(child)}`)
        else if (hasClass(child, 'warning'))
          out.push(`> **Warning:** ${inlineOf(child)}`)
        else out.push(inlineOf(child))
        break
      case 'pre': {
        const source = text(child).replace(/\n+$/, '')
        out.push('```css\n' + source + '\n```')
        break
      }
      case 'ul':
      case 'ol': {
        let i = 0
        const items = (child.childNodes || [])
          .filter((n) => n.tagName === 'li')
          .map((li) => {
            i++
            const marker = child.nodeName === 'ol' ? `${i}.` : '-'
            const nested = (li.childNodes || []).filter(
              (n) => n.tagName === 'ul' || n.tagName === 'ol'
            )
            const own = inline(
              {
                ...li,
                childNodes: (li.childNodes || []).filter(
                  (n) => !nested.includes(n)
                ),
              },
              origin
            ).trim()
            const sub = nested
              .flatMap((n) =>
                block({ nodeName: 'div', childNodes: [n] }, origin)
              )
              .join('\n')
              .replace(/^(?=.)/gm, '   ')
            return `${marker} ${own}${sub ? '\n' + sub : ''}`
          })
        out.push(items.join('\n'))
        break
      }
      case 'table': {
        // Definition tables: a header cell and a value per row.
        const rows: string[] = []
        const walk = (n: Node) => {
          if (n.tagName === 'tr') {
            const cells = (n.childNodes || []).filter(
              (c) => c.tagName === 'th' || c.tagName === 'td'
            )
            if (cells.length >= 2) {
              rows.push(`- **${inlineOf(cells[0])}:** ${inlineOf(cells[1])}`)
            } else if (cells.length === 1) {
              rows.push(`- ${inlineOf(cells[0])}`)
            }
          } else (n.childNodes || []).forEach(walk)
        }
        walk(child)
        out.push(rows.join('\n'))
        break
      }
      case 'figure': {
        const img = find(child, 'img')
        const caption = find(child, 'figcaption')
        out.push(
          `- ${caption ? inlineOf(caption) : 'Example'}${
            img ? ': ' + inline(img, origin) : ''
          }`
        )
        break
      }
      case 'div':
        if (hasClass(child, 'examples')) {
          const figures = block(child, origin)
          out.push(['Examples:', ...figures].join('\n'))
        } else if (hasClass(child, 'note')) {
          out.push(block(child, origin).join('\n\n').replace(/^/gm, '> '))
        } else out.push(...block(child, origin))
        break
      case 'nav':
      case 'style':
      case 'script':
      case '#comment':
        break
      default:
        out.push(...block(child, origin))
    }
  }
  return out.filter((s) => s.trim())
}

let cached: string | undefined

/** The spec as Markdown, with links and images made absolute to `origin`. */
export function specMarkdown(origin: string) {
  if (!cached) {
    cached = readFileSync(
      path.join(process.cwd(), 'public', 'spec', 'index.html'),
      'utf8'
    )
  }
  const document = parse(cached) as unknown as Node
  const main = find(document, 'main') || find(document, 'body')!
  return block(main, origin).join('\n\n') + '\n'
}
