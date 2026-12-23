/**
 * The layout tree. Satori builds it from the element tree, and Taffy lays it
 * out, see `index.ts`.
 */

/** A length in px, a percentage, or `auto`. */
/** A `calc()` expression with percentages, see `parseMath()`. */
export interface CalcLength {
  /** The length in px, with percentages of `basis`. */
  calc: (basis: number) => number
}

export type Length = number | `${number}%` | 'auto' | CalcLength

/**
 * A size: a length, a sizing keyword, or `fit-content()` with a length in px or
 * a percentage. `content` is only a flex basis.
 * @see https://www.w3.org/TR/css-sizing-3/#sizing-values
 */
export type Size =
  | Length
  | 'min-content'
  | 'max-content'
  | 'fit-content'
  | 'stretch'
  | 'content'
  | { fitContent: number | `${number}%` }

export type Alignment =
  | 'start'
  | 'end'
  | 'flex-start'
  | 'flex-end'
  | 'center'
  | 'baseline'
  | 'stretch'

export type ContentAlignment =
  | 'start'
  | 'end'
  | 'flex-start'
  | 'flex-end'
  | 'center'
  | 'stretch'
  | 'space-between'
  | 'space-evenly'
  | 'space-around'

/**
 * A limit of a grid track's size: a length in px, a percentage, a flex
 * fraction (only as the maximum), a keyword, or `fit-content()` (only as the
 * maximum).
 */
export type GridTrackBreadth =
  | number
  | `${number}%`
  | `${number}fr`
  | 'auto'
  | 'min-content'
  | 'max-content'
  | { fitContent: number | `${number}%` }
  | CalcLength

export interface GridTrackSize {
  min: GridTrackBreadth
  max: GridTrackBreadth
}

export interface GridRepeat {
  count: number | 'auto-fill' | 'auto-fit'
  tracks: GridTrackSize[]
  /** The names of each line of a repetition, none or one more than tracks. */
  lineNames: string[][]
}

export interface GridTrackList {
  tracks: (GridTrackSize | GridRepeat)[]
  /** The names of the lines between tracks, none or one more than tracks. */
  lineNames: string[][]
}

export interface GridTemplateArea {
  name: string
  /** Lines, starting at 1. */
  rowStart: number
  rowEnd: number
  columnStart: number
  columnEnd: number
}

export interface GridTemplateAreas {
  rowCount: number
  columnCount: number
  areas: GridTemplateArea[]
}

/**
 * The line a grid item starts or ends at: `auto`, a line number, a span, or
 * the nth line with a name (the first with an index of 0), or a span to it.
 */
export type GridLine =
  | 'auto'
  | { line: number; name?: string }
  | { span: number; name?: string }

export interface LayoutStyle {
  display?:
    | 'flex'
    | 'block'
    | 'flow-root'
    | 'grid'
    | 'grid-lanes'
    | 'none'
    | 'contents'
  position?: 'relative' | 'absolute'
  boxSizing?: 'border-box' | 'content-box'
  overflowX?: 'visible' | 'hidden' | 'clip' | 'scroll'
  overflowY?: 'visible' | 'hidden' | 'clip' | 'scroll'
  width?: Size
  height?: Size
  minWidth?: Size
  minHeight?: Size
  maxWidth?: Size
  maxHeight?: Size
  aspectRatio?: number
  marginTop?: Length
  marginRight?: Length
  marginBottom?: Length
  marginLeft?: Length
  paddingTop?: Length
  paddingRight?: Length
  paddingBottom?: Length
  paddingLeft?: Length
  borderTopWidth?: number
  borderRightWidth?: number
  borderBottomWidth?: number
  borderLeftWidth?: number
  top?: Length
  right?: Length
  bottom?: Length
  left?: Length
  rowGap?: Length
  columnGap?: Length
  alignItems?: Alignment
  alignSelf?: Alignment
  alignContent?: ContentAlignment
  justifyItems?: Alignment
  justifySelf?: Alignment
  justifyContent?: ContentAlignment
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse'
  flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse'
  flexBasis?: Size
  flexGrow?: number
  flexShrink?: number
  /** The order of flex and grid items, see `encodeTree()`. */
  order?: number
  gridTemplateColumns?: GridTrackList
  gridTemplateRows?: GridTrackList
  gridAutoColumns?: GridTrackSize[]
  gridAutoRows?: GridTrackSize[]
  gridAutoFlow?: 'row' | 'column' | 'row dense' | 'column dense'
  gridTemplateAreas?: GridTemplateAreas
  gridRowStart?: GridLine
  gridRowEnd?: GridLine
  gridColumnStart?: GridLine
  gridColumnEnd?: GridLine
  /**
   * Used `flow-tolerance` for grid lanes: a length in px, a percentage of the
   * grid-axis content box, or infinite. `normal` is resolved to `1em` first.
   */
  flowTolerance?: number | `${number}%` | 'infinite'
  /** Replaced elements, e.g. images, are sized differently in block layout. */
  replaced?: boolean
  float?: 'none' | 'left' | 'right'
  clear?: 'none' | 'left' | 'right' | 'both'
  /** The inline base direction, which flex rows and grid columns follow. */
  direction?: 'ltr' | 'rtl'
}

export interface Edges {
  left: number
  right: number
  top: number
  bottom: number
}

export interface ComputedLayout {
  /** The position of the border box, relative to the parent's border box. */
  left: number
  top: number
  width: number
  height: number
  padding: Edges
  border: Edges
  margin: Edges
}

export interface MeasureResult {
  width: number
  height: number
  /** Distances of the first and last baselines from the top. */
  firstBaseline?: number
  lastBaseline?: number
}

/**
 * A float that intersects a measured leaf: its top and bottom relative to the
 * leaf, and how far it extends into the leaf from the left and the right.
 */
export interface FloatExclusion {
  top: number
  bottom: number
  left: number
  right: number
}

/**
 * Measures a leaf, e.g. text. `width` is the known width, or the available
 * width: 0 for the min-content size and `Infinity` for the max-content size.
 * `height` is the known or available height, `NaN` if it's not known. Text
 * wraps around the `exclusions` of floats. `minContent` is whether the
 * min-content size is measured.
 */
export type MeasureFunction = (
  width: number,
  height: number,
  exclusions: FloatExclusion[],
  minContent?: boolean
) => MeasureResult

const zeroEdges = (): Edges => ({ left: 0, right: 0, top: 0, bottom: 0 })

/** Whether the node establishes a grid or grid lanes formatting context. */
export function isGridContainer(display?: LayoutStyle['display']) {
  return display === 'grid' || display === 'grid-lanes'
}

export const emptyLayout = (): ComputedLayout => ({
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  padding: zeroEdges(),
  border: zeroEdges(),
  margin: zeroEdges(),
})

export class LayoutNode {
  style: LayoutStyle
  children: LayoutNode[] = []
  parent: LayoutNode | null = null
  /** Measures the node, which must not have children. */
  measure: MeasureFunction | null = null
  /**
   * The baseline of the last line of a measured node with a width, e.g. the
   * baseline of an `inline-block` element.
   */
  lastBaseline?: (width: number) => number | undefined
  /** Set by `computeLayout`. */
  layout: ComputedLayout = emptyLayout()

  constructor(style: LayoutStyle = {}) {
    this.style = style
  }

  insertChild(child: LayoutNode, index = this.children.length) {
    child.parent?.removeChild(child)
    child.parent = this
    this.children.splice(index, 0, child)
  }

  removeChild(child: LayoutNode) {
    const index = this.children.indexOf(child)
    if (index !== -1) this.children.splice(index, 1)
    child.parent = null
  }

  /** The width of the content box. */
  get contentWidth() {
    const { width, padding, border } = this.layout
    return width - padding.left - padding.right - border.left - border.right
  }
}
