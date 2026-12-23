import { SerializedStyle } from './expand.js'
import { getLonghands } from './shorthands.js'
import { nonInheritingCustom } from './stylesheet.js'

/** Satori extensions (spec/index.html) that aren't inherited. */
const NOT_INHERITED_EXTENSIONS = new Set([
  '--satori-warp',
  '--satori-text-path',
  '--satori-text-path-start',
  '--satori-text-path-side',
  '--satori-text-path-corners',
  '--satori-text-path-offset',
])

const list = new Set([
  'color',
  'font',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'fontFeatureSettings',
  'fontSynthesis',
  'fontSynthesisWeight',
  'fontSynthesisStyle',
  'fontKerning',
  'fontVariantLigatures',
  'fontVariantCaps',
  'fontVariantNumeric',
  'fontVariantEastAsian',
  'fontVariantPosition',
  'fontVariantAlternates',
  'letterSpacing',
  'wordSpacing',
  'listStyleType',
  'listStylePosition',
  'listStyleImage',
  'lineHeight',
  'textAlign',
  'textIndent',
  'textFit',
  'textTransform',
  'textShadowOffset',
  'textShadowColor',
  'textShadowRadius',
  'WebkitTextStrokeWidth',
  'WebkitTextStrokeColor',
  'WebkitTextFillColor',
  'paintOrder',
  'textDecorationLine',
  'textDecorationStyle',
  'textDecorationColor',
  'textDecorationSkipInk',
  'textDecorationThickness',
  'textUnderlineOffset',
  'whiteSpace',
  'textWrap',
  'transform',
  'wordBreak',
  'overflowWrap',
  'tabSize',
  'visibility',
  'direction',
  'orphans',
  'widows',
  'imageRendering',

  // Special properties of Satori:
  '_viewportWidth',
  '_viewportHeight',
  '_chRatio',
  '_inheritedClipPathId',
  '_inheritedMaskId',
  '_inheritedBackgroundClipTextPath',
  '_inheritedBackgroundClipTextHasBackground',
  '_alwaysDrawn',
  '_cullMargin',
  // css-ui-4: user-select is not inherited; used `auto` follows the parent.
  '_userSelectUsed',
])

/**
 * Whether a property, or the longhands of a shorthand, are inherited. Satori
 * passes `transform` down for its own use, but it isn't inherited.
 */
export function isInherited(prop: string) {
  if (prop === 'transform') return false
  if (list.has(prop)) return true
  for (const longhand of getLonghands(prop)) {
    if (list.has(longhand)) return true
  }
  return false
}

export default function inheritable(style: SerializedStyle): SerializedStyle {
  const inheritedStyle: SerializedStyle = {}
  for (const prop in style) {
    // CSS custom properties (--*) always inherit, except the Satori
    // extensions that apply to an element as a whole, which would apply again
    // to each descendant.
    if (
      list.has(prop) ||
      (prop.startsWith('--') &&
        !NOT_INHERITED_EXTENSIONS.has(prop) &&
        !nonInheritingCustom.has(prop))
    ) {
      inheritedStyle[prop] = style[prop]
    }
  }
  return inheritedStyle
}
