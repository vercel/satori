import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { LiveProvider } from 'react-live'
import { Panel, PanelGroup } from 'react-resizable-panels'
import toast, { Toaster } from 'react-hot-toast'
import copy from 'copy-to-clipboard'
import * as fflate from 'fflate'
import { Base64 } from 'js-base64'
import packageJson from 'satori/package.json'

import categories, {
  DEFAULT_EXAMPLE,
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  LEGACY_TABS,
  examples,
  findExample,
} from '../examples'
import Sidebar from '../components/playground/sidebar'
import EditorPanel from '../components/playground/editor-panel'
import PreviewPanel, {
  type RenderType,
  type Settings,
} from '../components/playground/preview-panel'
import ResizeHandle from '../components/playground/resize-handle'
import {
  CodeIcon,
  GitHubIcon,
  LogoIcon,
  MenuIcon,
  SettingsIcon,
  ShareIcon,
} from '../components/playground/icons'

const MOBILE_QUERY = '(max-width: 959px)'

interface Shared {
  code: string
  id: string
  settings: Partial<Settings>
}

function encodeShare(code: string, id: string, settings: Settings) {
  const json = JSON.stringify({
    code,
    tab: id,
    options: {
      width: settings.width,
      height: settings.height,
      debug: settings.debug,
      emojiType: settings.emojiType,
      fontEmbed: settings.embedFont,
    },
  })
  return Base64.fromUint8Array(fflate.deflateSync(fflate.strToU8(json)), true)
}

/** Reads `?share=`, including links made by the previous playground. */
function decodeShare(value: string): Shared | null {
  try {
    const text = fflate.strFromU8(
      fflate.decompressSync(Base64.toUint8Array(value))
    )
    let data: any
    try {
      data = JSON.parse(text)
    } catch {
      // The oldest links held only the code.
      data = { code: text }
    }
    if (typeof data.code !== 'string') return null
    const tab = String(data.tab || '')
    const id = findExample(tab) ? tab : LEGACY_TABS[tab] || DEFAULT_EXAMPLE
    const options = data.options || {}
    const settings: Partial<Settings> = {}
    const size = (n: unknown) =>
      typeof n === 'number' && n > 0 ? Math.min(2000, Math.round(n)) : undefined
    if (size(options.width)) settings.width = size(options.width)
    if (size(options.height)) settings.height = size(options.height)
    if (typeof options.debug === 'boolean') settings.debug = options.debug
    if (typeof options.fontEmbed === 'boolean')
      settings.embedFont = options.fontEmbed
    if (typeof options.emojiType === 'string')
      settings.emojiType = options.emojiType
    return { code: data.code, id, settings }
  } catch (e) {
    console.error('Failed to read the shared link:', e)
    return null
  }
}

function sizeOf(id: string) {
  const example = findExample(id)
  return {
    width: (example && example.width) || DEFAULT_WIDTH,
    height: (example && example.height) || DEFAULT_HEIGHT,
  }
}

export default function Playground() {
  const [hydrated, setHydrated] = useState(false)
  const [activeId, setActiveId] = useState(DEFAULT_EXAMPLE)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [version, setVersion] = useState(0)
  // The example whose code came from a `?share=` link.
  const [sharedId, setSharedId] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings>({
    ...sizeOf(DEFAULT_EXAMPLE),
    debug: false,
    embedFont: true,
    emojiType: 'twemoji',
  })
  const [renderType, setRenderType] = useState<RenderType>('svg')
  const [mobile, setMobile] = useState(false)
  const [view, setView] = useState<'code' | 'settings'>('code')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const example = findExample(activeId) || examples[0]
  const code = codes[example.id] ?? example.code
  const edited = useMemo(
    () =>
      new Set(
        Object.keys(codes).filter(
          (id) => codes[id] !== (findExample(id) || {}).code
        )
      ),
    [codes]
  )

  // Load the example or shared code from the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const share = params.get('share')
    const shared = share ? decodeShare(share) : null
    if (shared) {
      setActiveId(shared.id)
      setSharedId(shared.id)
      setCodes({ [shared.id]: shared.code })
      setSettings((prev) => ({
        ...prev,
        ...sizeOf(shared.id),
        ...shared.settings,
      }))
    } else {
      const id = params.get('example')
      if (id && findExample(id)) {
        setActiveId(id)
        setSettings((prev) => ({ ...prev, ...sizeOf(id) }))
      }
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // `/` focuses the search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (
        event.key !== '/' ||
        event.metaKey ||
        event.ctrlKey ||
        target.closest('input, textarea, select, [contenteditable]')
      ) {
        return
      }
      event.preventDefault()
      setSidebarOpen(true)
      requestAnimationFrame(() =>
        document.getElementById('example-search')?.focus()
      )
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const select = useCallback((id: string) => {
    setActiveId(id)
    setSettings((prev) => ({ ...prev, ...sizeOf(id) }))
    setSidebarOpen(false)
    setView('code')
    window.history.replaceState(
      null,
      '',
      id === DEFAULT_EXAMPLE ? '/' : `/?example=${encodeURIComponent(id)}`
    )
  }, [])

  const onChange = useCallback(
    (value: string) => setCodes((prev) => ({ ...prev, [activeId]: value })),
    [activeId]
  )

  const onReset = useCallback(() => {
    setCodes((prev) => {
      const next = { ...prev }
      delete next[activeId]
      return next
    })
    setVersion((v) => v + 1)
    setSharedId((id) => (id === activeId ? null : id))
    window.history.replaceState(
      null,
      '',
      activeId === DEFAULT_EXAMPLE
        ? '/'
        : `/?example=${encodeURIComponent(activeId)}`
    )
    toast.success('Example reset')
  }, [activeId])

  const onShare = () => {
    const value = encodeShare(code, example.id, settings)
    window.history.replaceState(null, '', `/?share=${value}`)
    copy(window.location.href)
    toast.success('Link copied to clipboard')
  }

  const onSettings = useCallback(
    (next: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...next })),
    []
  )

  const editor = (
    <EditorPanel
      example={example}
      code={code}
      version={version}
      shared={sharedId === example.id && edited.has(example.id)}
      edited={edited.has(example.id)}
      onChange={onChange}
      onReset={onReset}
    />
  )
  const preview = (
    <PreviewPanel
      settings={settings}
      renderType={renderType}
      onSettings={onSettings}
      onRenderType={setRenderType}
      viewSwitch={
        mobile && (
          <div className='view-switch' role='group' aria-label='Workspace'>
            <button
              type='button'
              aria-pressed={view === 'code'}
              onClick={() => setView('code')}
            >
              <CodeIcon /> Code
            </button>
            <button
              type='button'
              aria-pressed={view === 'settings'}
              onClick={() => setView('settings')}
            >
              <SettingsIcon /> Settings
            </button>
          </div>
        )
      }
    />
  )

  return (
    <div className='app'>
      <Toaster
        position='bottom-right'
        toastOptions={{ className: 'toast', duration: 2000 }}
      />
      <header className='topbar'>
        <button
          type='button'
          className='icon-button menu-button'
          aria-label='Examples'
          onClick={() => setSidebarOpen(true)}
        >
          <MenuIcon />
        </button>
        <a className='brand' href='/'>
          <LogoIcon size={18} />
          <span className='brand-slash' aria-hidden='true'>
            /
          </span>
          <span className='brand-name'>Satori</span>
          <span className='brand-product'>Playground</span>
        </a>
        <a
          className='badge'
          href={`https://github.com/vercel/satori/releases/tag/${packageJson.version}`}
          target='_blank'
          rel='noreferrer'
          title='Release notes'
        >
          v{packageJson.version}
        </a>
        <nav className='topnav'>
          <a
            href='https://github.com/vercel/satori#documentation'
            target='_blank'
            rel='noreferrer'
          >
            Docs
          </a>
          <a
            className='icon-button'
            href='https://github.com/vercel/satori'
            target='_blank'
            rel='noreferrer'
            aria-label='GitHub'
          >
            <GitHubIcon />
          </a>
          <button
            type='button'
            className='button button-primary'
            onClick={onShare}
          >
            <ShareIcon />
            Share
          </button>
        </nav>
      </header>

      <div className='workspace'>
        <Sidebar
          categories={categories}
          activeId={example.id}
          edited={edited}
          open={sidebarOpen}
          onSelect={select}
          onClose={() => setSidebarOpen(false)}
        />
        <main className='main'>
          <LiveProvider code={code}>
            {hydrated &&
              (mobile ? (
                <div className='mobile-workspace' data-view={view}>
                  {preview}
                  {editor}
                </div>
              ) : (
                <PanelGroup
                  autoSaveId='satori-playground'
                  direction='horizontal'
                >
                  <Panel defaultSize={46} minSize={20}>
                    {editor}
                  </Panel>
                  <ResizeHandle />
                  <Panel defaultSize={54} minSize={20}>
                    {preview}
                  </Panel>
                </PanelGroup>
              ))}
          </LiveProvider>
        </main>
      </div>
    </div>
  )
}
