import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { withLive } from 'react-live'
// The experimental build draws `perspective` exactly, like the browser,
// instead of approximating it. Otherwise it's the same as `satori`.
import satori from 'satori/experimental'

import {
  EMOJI_TYPES,
  loadDynamicAsset,
  loadFonts,
  renderPDF,
  renderPNG,
} from '../../utils/runtime'
import { subscribeMaps } from '../map'
import { DownloadIcon, ExternalIcon, PrintIcon } from './icons'

export type RenderType = 'svg' | 'png' | 'pdf' | 'html'

export interface Settings {
  width: number
  height: number
  debug: boolean
  embedFont: boolean
  emojiType: string
}

const RENDER_TYPES: [RenderType, string, string][] = [
  ['svg', 'SVG', 'Satori'],
  ['png', 'PNG', 'Satori + resvg'],
  ['pdf', 'PDF', 'Satori'],
  ['html', 'HTML', 'The browser, for comparison'],
]

const SIZES: [string, number, number][] = [
  ['Open Graph', 1200, 630],
  ['X / Twitter', 1200, 600],
  ['Square', 1080, 1080],
  ['Portrait', 1080, 1350],
  ['Banner', 1500, 500],
  ['Small', 800, 400],
  ['A5', 559, 794],
  ['A4', 794, 1123],
  ['Letter', 816, 1056],
]

const MIN_SIZE = 100
const MAX_SIZE = 2000

interface PreviewPanelProps {
  settings: Settings
  renderType: RenderType
  fileBase: string
  onSettings: (settings: Partial<Settings>) => void
  onRenderType: (type: RenderType) => void
  live?: { element?: React.ComponentType; error?: string }
}

function PreviewPanel({
  settings,
  renderType,
  fileBase,
  onSettings,
  onRenderType,
  live,
}: PreviewPanelProps) {
  const { width, height, debug, embedFont, emojiType } = settings
  const [fonts, setFonts] = useState<Awaited<ReturnType<typeof loadFonts>>>()
  const [svg, setSvg] = useState('')
  const [objectURL, setObjectURL] = useState('')
  const [pageCount, setPageCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [time, setTime] = useState(0)
  const [scale, setScale] = useState(1)
  const stageRef = useRef<HTMLDivElement>(null)
  const htmlFrameRef = useRef<HTMLIFrameElement>(null)
  const [mapTick, setMapTick] = useState(0)

  useEffect(() => {
    loadFonts().then(setFonts)
  }, [])

  useEffect(() => subscribeMaps(() => setMapTick((n) => n + 1)), [])

  // The image is scaled down to fit the stage, never up.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const update = () => {
      const padding = 48
      setScale(
        Math.min(
          1,
          (stage.clientWidth - padding) / width,
          (stage.clientHeight - padding) / height
        )
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [width, height])

  useEffect(() => {
    if (!live?.element || !fonts?.length || renderType === 'html') {
      if (renderType === 'html') setError(null)
      return
    }
    let cancelled = false
    const Element = live.element as any
    ;(async () => {
      // PNG and PDF are slower: wait for typing to pause.
      if (renderType !== 'svg') await new Promise((r) => setTimeout(r, 40))
      if (cancelled) return
      const start = performance.now()
      try {
        const loadAsset = (code: string, text: string) =>
          loadDynamicAsset(emojiType, code, text)
        if (renderType === 'pdf') {
          const { url, pageCount: n } = await renderPDF(
            Element.prototype.render(),
            {
              fonts,
              width,
              height,
              debug,
              embedFont,
              loadAdditionalAsset: loadAsset,
            }
          )
          if (cancelled) {
            URL.revokeObjectURL(url)
            return
          }
          setTime(performance.now() - start)
          setObjectURL((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return url
          })
          setPageCount(n)
          setError(null)
          return
        }
        const result = await satori(Element.prototype.render(), {
          fonts,
          width,
          height,
          debug,
          embedFont,
          loadAdditionalAsset: loadAsset,
        })
        if (cancelled) return
        setSvg(result)
        setError(null)
        if (renderType === 'png') {
          const url = await renderPNG(result, width)
          if (cancelled) return
          setObjectURL((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return url
          })
          setTime(performance.now() - start)
          if (width * height <= 1440000) {
            const sharp = await renderPNG(result, width * 2)
            if (!cancelled)
              setObjectURL((prev) => {
                if (prev) URL.revokeObjectURL(prev)
                return sharp
              })
          }
        } else {
          setTime(performance.now() - start)
        }
      } catch (e: any) {
        if (cancelled) return
        console.error(e)
        setError(e.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [
    live?.element,
    mapTick,
    fonts,
    width,
    height,
    debug,
    embedFont,
    emojiType,
    renderType,
  ])

  const shownError = live?.error || error
  const frameStyle = {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
  const scaled = {
    width,
    height,
    transform: `scale(${scale})`,
    transformOrigin: '0 0',
  }

  const exportURL =
    renderType === 'svg'
      ? svg && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      : renderType === 'html'
      ? live?.element
        ? '#'
        : ''
      : objectURL
  const extension =
    renderType === 'html'
      ? 'html'
      : renderType === 'pdf'
      ? 'pdf'
      : renderType === 'png'
      ? 'png'
      : 'svg'
  const fileName = `${fileBase}.${extension}`

  const htmlBlobUrl = () => {
    const doc = htmlFrameRef.current?.contentDocument
    if (!doc) return
    const origin = window.location.origin
    const markup =
      '<!DOCTYPE html>\n' +
      doc.documentElement.outerHTML.replace(
        /url\((['"]?)\/geist/g,
        `url($1${origin}/geist`
      )
    return URL.createObjectURL(
      new Blob([markup], { type: 'text/html;charset=utf-8' })
    )
  }

  const downloadHtml = () => {
    const url = htmlBlobUrl()
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className='panel preview-panel'>
      <header className='panel-head'>
        <div className='segmented' role='tablist' aria-label='Renderer'>
          {RENDER_TYPES.map(([type, label, title]) => (
            <button
              key={type}
              type='button'
              role='tab'
              aria-selected={renderType === type}
              title={title}
              onClick={() => onRenderType(type)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className='panel-actions'>
          {renderType === 'html' ? (
            <button
              type='button'
              className='button button-ghost'
              disabled={!live?.element}
              onClick={downloadHtml}
            >
              <DownloadIcon />
              Download
            </button>
          ) : (
            <a
              className='button button-ghost'
              href={exportURL || undefined}
              download={exportURL ? fileName : undefined}
              aria-disabled={!exportURL}
            >
              <DownloadIcon />
              Download
            </a>
          )}
          {renderType === 'html' ? (
            <button
              type='button'
              className='button button-ghost'
              title='Print with the browser'
              disabled={!live?.element}
              onClick={() => htmlFrameRef.current?.contentWindow?.print()}
            >
              <PrintIcon />
              Print
            </button>
          ) : null}
          <button
            type='button'
            className='icon-button'
            title='Open in a new tab'
            aria-label='Open in a new tab'
            disabled={!exportURL}
            onClick={() => {
              if (renderType === 'html') {
                const url = htmlBlobUrl()
                if (url) window.open(url, '_blank', 'noreferrer')
                return
              }
              if (renderType === 'svg') {
                const tab = window.open('')
                tab?.document.write(svg)
              } else if (exportURL) {
                window.open(exportURL, '_blank', 'noreferrer')
              }
            }}
          >
            <ExternalIcon />
          </button>
        </div>
      </header>

      <div className='stage' ref={stageRef}>
        {!fonts ? <div className='spinner' aria-label='Loading fonts' /> : null}
        <div className='frame' style={frameStyle}>
          {renderType === 'svg' ? (
            <div
              className='frame-svg'
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : renderType === 'png' ? (
            objectURL ? (
              <img
                src={objectURL}
                alt='Rendered image'
                width={frameStyle.width}
                height={frameStyle.height}
              />
            ) : null
          ) : renderType === 'pdf' ? (
            objectURL ? (
              <iframe
                key='pdf'
                title='PDF'
                src={`${objectURL}#toolbar=0&navpanes=0&scrollbar=0&statusbar=0&messages=0`}
                style={scaled}
              />
            ) : null
          ) : (
            <HTMLPreview
              key={mapTick}
              element={live?.element}
              style={scaled}
              page={{ width, height }}
              iframeRef={htmlFrameRef}
            />
          )}
        </div>
        {shownError ? (
          <div className='error' role='alert'>
            <pre>{shownError}</pre>
          </div>
        ) : null}
      </div>

      <footer className='statusbar'>
        <span>
          {renderType === 'html'
            ? 'Rendered by the browser'
            : `${renderType.toUpperCase()}${
                renderType === 'pdf' && pageCount
                  ? ` · ${pageCount} page${pageCount === 1 ? '' : 's'}`
                  : ''
              } · ${time.toFixed(1)} ms`}
        </span>
        <span>
          {width} × {height}
          {scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''}
        </span>
      </footer>

      <div className='settings'>
        <div className='field'>
          <label htmlFor='width'>Size</label>
          <div className='size-inputs'>
            <input
              id='width'
              className='input'
              type='number'
              min={MIN_SIZE}
              max={MAX_SIZE}
              value={width}
              aria-label='Width'
              onChange={(e) => onSettings({ width: clampSize(e.target.value) })}
            />
            <span aria-hidden='true'>×</span>
            <input
              id='height'
              className='input'
              type='number'
              min={MIN_SIZE}
              max={MAX_SIZE}
              value={height}
              aria-label='Height'
              onChange={(e) =>
                onSettings({ height: clampSize(e.target.value) })
              }
            />
            <select
              id='size-preset'
              className='input'
              aria-label='Size presets'
              value=''
              onChange={(e) => {
                const preset = SIZES[Number(e.target.value)]
                if (preset) onSettings({ width: preset[1], height: preset[2] })
              }}
            >
              <option value='' disabled>
                Presets
              </option>
              {SIZES.map(([name, w, h], i) => (
                <option key={name} value={i}>
                  {name} · {w}×{h}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className='field'>
          <label htmlFor='emoji'>Emoji</label>
          <select
            id='emoji'
            className='input'
            value={emojiType}
            onChange={(e) => onSettings({ emojiType: e.target.value })}
          >
            {EMOJI_TYPES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <label className='switch'>
          <input
            id='debug'
            type='checkbox'
            checked={debug}
            onChange={() => onSettings({ debug: !debug })}
          />
          <span>Debug</span>
        </label>
        <label className='switch'>
          <input
            id='embed-font'
            type='checkbox'
            checked={embedFont}
            onChange={() => onSettings({ embedFont: !embedFont })}
          />
          <span>Embed font</span>
        </label>
      </div>
    </div>
  )
}

function clampSize(value: string) {
  const number = Math.round(Number(value))
  if (!Number.isFinite(number)) return MIN_SIZE
  return Math.min(MAX_SIZE, Math.max(1, number))
}

/**
 * The example rendered by the browser in an iframe, with Tailwind for the
 * `tw` prop, to compare with Satori.
 */
function HTMLPreview({
  element: Element,
  style,
  page,
  iframeRef,
}: {
  element?: React.ComponentType
  style: React.CSSProperties
  page: { width: number; height: number }
  iframeRef: React.RefObject<HTMLIFrameElement | null>
}) {
  const [body, setBody] = useState<HTMLElement>()
  const ref = useCallback(
    (node: HTMLIFrameElement | null) => {
      iframeRef.current = node
      const doc = node?.contentWindow?.document
      if (!doc) return
      // Satori reads `tw`; browsers need it as `class`. The play CDN only
      // generates the classes it sees change after it loads, so wait for it.
      let ready = false
      const update = () => {
        if (!ready) return
        doc.querySelectorAll('[tw]').forEach((el) => {
          el.setAttribute('class', el.getAttribute('tw') || '')
          el.setAttribute('data-tw', '')
          el.removeAttribute('tw')
        })
      }
      const script = doc.createElement('script')
      script.src = 'https://cdn.tailwindcss.com'
      script.addEventListener('load', () => {
        const config = doc.createElement('script')
        // No preflight, which would change every element: Satori only gives
        // elements with `tw` its defaults, see `[data-tw]` below.
        config.text = `tailwind.config = { corePlugins: { preflight: false }, plugins: [{ handler({ addBase }) { addBase({ html: { 'line-height': 1.2 } }) } }] }`
        doc.head.appendChild(config)
        ready = true
        update()
      })
      doc.head.appendChild(script)
      new MutationObserver(update).observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['tw'],
      })
      setBody(doc.body)
    },
    [iframeRef]
  )

  return (
    <iframe key='html' title='HTML' ref={ref} style={style}>
      {body
        ? createPortal(
            <>
              <style
                dangerouslySetInnerHTML={{
                  __html: `@import url('https://fonts.googleapis.com/css2?family=Material+Icons');
@font-face{font-family:Geist;font-weight:400;src:url('/geist-400-normal.ttf') format('truetype')}
@font-face{font-family:Geist;font-weight:700;src:url('/geist-700-normal.ttf') format('truetype')}
@font-face{font-family:'Geist Mono';font-weight:400;src:url('/geist-mono-400-normal.ttf') format('truetype')}
html,body{height:100%;margin:0}:where([data-tw]){box-sizing:border-box;border-width:0;border-style:solid}body{tab-size:8;font-family:Geist,sans-serif;overflow:hidden;background:#fff}
@media print{html,body{height:auto;overflow:visible;-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:${page.width}px ${page.height}px;margin:0}}`,
                }}
              />
              {Element ? <Element /> : null}
            </>,
            body
          )
        : null}
    </iframe>
  )
}

export default withLive(PreviewPanel) as unknown as React.ComponentType<
  Omit<PreviewPanelProps, 'live'>
>
