export interface Example {
  /** A stable slug, used in links: `?example=<id>`. */
  id: string
  title: string
  /** One sentence on what the example shows. */
  description: string
  /** The image size the example is designed for, 800×400 by default. */
  width?: number
  height?: number
  /** A JSX expression, or a function component, as react-live evaluates it. */
  code: string
  /** When set, the playground opens this renderer with the example. */
  renderType?: 'svg' | 'png' | 'pdf' | 'html'
}

export interface Category {
  id: string
  title: string
  description: string
  /** Further reading, shown with each of the category's examples. */
  link?: { label: string; href: string }
  examples: Example[]
}
