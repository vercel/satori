import React from 'react'
import { Editor as CodeEditor } from '@sugar-high/react'

import type { Category, Example } from '../../examples'
import { ResetIcon } from './icons'

interface EditorPanelProps {
  example: Example & { category: Category }
  code: string
  /** Changes when the code is replaced from outside, to reload the editor. */
  version: number
  edited: boolean
  /** The code came from a shared link. */
  shared: boolean
  onChange: (code: string) => void
  onReset: () => void
}

export default function EditorPanel({
  example,
  code,
  version,
  edited,
  shared,
  onChange,
  onReset,
}: EditorPanelProps) {
  return (
    <div className='panel editor-panel'>
      <header className='panel-head'>
        <div className='panel-title'>
          <span className='eyebrow'>{example.category.title}</span>
          <h1>{example.title}</h1>
        </div>
        <button
          type='button'
          className='button button-ghost'
          onClick={onReset}
          disabled={!edited}
          title='Discard your edits to this example'
        >
          <ResetIcon />
          Reset
        </button>
      </header>
      <p className='panel-description'>
        {shared ? (
          <>
            <span className='shared-label'>Shared code</span> Opened from a
            link. Reset to see the original example.
          </>
        ) : (
          <>
            {example.description}
            {example.category.link ? (
              <>
                {' '}
                <a
                  className='panel-link'
                  href={example.category.link.href}
                  target='_blank'
                  rel='noreferrer'
                >
                  {example.category.link.label}
                </a>
              </>
            ) : null}
          </>
        )}
      </p>
      <div className='code-editor-container'>
        <CodeEditor
          key={`${example.id}:${version}`}
          className='code-editor'
          value={code}
          lang='javascript'
          controls={false}
          lineNumbers
          wrapLongLines
          indent='  '
          fontSize={13}
          fontFamily='var(--font-mono)'
          onChange={onChange}
          textareaProps={{
            id: 'code',
            'aria-label': 'Code',
            spellCheck: false,
            autoCapitalize: 'off',
            autoComplete: 'off',
            autoCorrect: 'off',
          }}
        />
      </div>
    </div>
  )
}
