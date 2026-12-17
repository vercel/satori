import React, { useMemo, useState } from 'react'

import type { Category } from '../../examples'
import { CloseIcon, SearchIcon } from './icons'

interface SidebarProps {
  categories: Category[]
  activeId: string
  edited: Set<string>
  open: boolean
  onSelect: (id: string) => void
  onClose: () => void
}

export default function Sidebar({
  categories,
  activeId,
  edited,
  open,
  onSelect,
  onClose,
}: SidebarProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return categories
    return categories
      .map((category) => ({
        ...category,
        examples: category.examples.filter((example) => {
          const text =
            `${category.title} ${example.title} ${example.description}`.toLowerCase()
          return words.every((word) => text.includes(word))
        }),
      }))
      .filter((category) => category.examples.length)
  }, [categories, query])

  return (
    <>
      <div
        className='sidebar-scrim'
        data-open={open || undefined}
        onClick={onClose}
      />
      <aside className='sidebar' data-open={open || undefined}>
        <div className='sidebar-head'>
          <label className='search'>
            <SearchIcon />
            <input
              id='example-search'
              type='search'
              placeholder='Search examples'
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete='off'
              spellCheck={false}
            />
            <kbd aria-hidden='true'>/</kbd>
          </label>
          <button
            type='button'
            className='icon-button sidebar-close'
            onClick={onClose}
            aria-label='Close examples'
          >
            <CloseIcon />
          </button>
        </div>
        <nav className='sidebar-list' aria-label='Examples'>
          {filtered.map((category) => (
            <section key={category.id} className='sidebar-group'>
              <h2 className='eyebrow' title={category.description}>
                {category.title}
              </h2>
              <ul>
                {category.examples.map((example) => (
                  <li key={example.id}>
                    <button
                      type='button'
                      className='sidebar-item'
                      aria-current={
                        example.id === activeId ? 'page' : undefined
                      }
                      title={example.description}
                      onClick={() => onSelect(example.id)}
                    >
                      <span>{example.title}</span>
                      {edited.has(example.id) ? (
                        <span className='edited-dot' aria-label='Edited' />
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {filtered.length ? null : (
            <p className='sidebar-empty'>No examples match “{query}”.</p>
          )}
        </nav>
      </aside>
    </>
  )
}
