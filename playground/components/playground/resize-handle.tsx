import React from 'react'
import { PanelResizeHandle } from 'react-resizable-panels'

export default function ResizeHandle() {
  return (
    <PanelResizeHandle className='resize-handle'>
      <span />
    </PanelResizeHandle>
  )
}
