import type { Category, Example } from './types'
import basics from './basics'
import featuresText from './features-text'
import featuresCss from './features-css'
import og from './og'
import layout from './layout'
import typography from './typography'
import color from './color'
import effects from './effects'
import css from './css'
import pdf from './pdf'
import maps from './map'
import extensions from './extensions'
import data from './data'

export type { Category, Example }

export const DEFAULT_WIDTH = 800
export const DEFAULT_HEIGHT = 400

const features: Category = {
  id: 'features',
  title: 'Features',
  description: 'Small examples of one advanced feature each.',
  examples: [...featuresText, ...featuresCss],
}

const categories: Category[] = [
  basics,
  features,
  og,
  layout,
  typography,
  color,
  effects,
  css,
  pdf,
  maps,
  extensions,
  data,
].filter((category) => category.examples.length)

export default categories

export const examples: (Example & { category: Category })[] =
  categories.flatMap((category) =>
    category.examples.map((example) => ({ ...example, category }))
  )

export const DEFAULT_EXAMPLE = 'vercel'

export function findExample(id: string | null | undefined) {
  return examples.find((example) => example.id === id)
}

/** The tab names of the old playground, for links shared before. */
export const LEGACY_TABS: Record<string, string> = {
  // The first tab was called `helloworld` before it was renamed to Vercel.
  helloworld: 'vercel',
  Vercel: 'vercel',
  Tailwind: 'tailwind',
  Gradients: 'gradients',
  Colors: 'colors',
  Block: 'block',
  Grid: 'grid',
  Stylesheet: 'stylesheet',
  Advanced: 'languages-emoji',
}
