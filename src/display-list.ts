/** Paint records shared by SVG pages and PDF. */

export type DisplayOp =
  | {
      t: 'rect'
      x: number
      y: number
      width: number
      height: number
      fill?: string
    }
  | {
      t: 'text'
      x: number
      y: number
      size: number
      str: string
      width?: number
      fill?: string
      font?: string
      /** css-ui-4 used `user-select: none`: omit the PDF text overlay. */
      select?: boolean
      /** SVG `matrix(a,b,c,d,e,f)` of the painted glyphs. */
      matrix?: [number, number, number, number, number, number]
    }
  | {
      t: 'link'
      x: number
      y: number
      width: number
      height: number
      href: string
    }
  | {
      t: 'tag'
      role: string
      id?: string
      alt?: string
      lang?: string
      scope?: string
      headers?: string[]
      artifact?: boolean
    }

export class DisplayList {
  ops: DisplayOp[] = []
  push(op: DisplayOp) {
    this.ops.push(op)
  }

  /** Ops whose paint box meets the fragmentainer [start, end). */
  opsIn(start: number, end: number) {
    return this.ops.filter((op) => {
      if (op.t === 'tag') return true
      const y = 'y' in op ? op.y : 0
      const h =
        'height' in op && typeof op.height === 'number'
          ? op.height
          : op.t === 'text'
          ? op.size
          : 0
      return y < end && y + h > start
    })
  }
}
