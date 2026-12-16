/**
 * Restores layout behaviors of earlier versions of Satori, for code written
 * against them, e.g. Satori 0.29 with Yoga. Each option defaults to the
 * current behavior, and its first value is the earlier one.
 *
 * These options exist to ease upgrades, and may be removed from future versions
 * of Satori without notice.
 */
export interface LegacyCompatibilityOptions {
  /**
   * - `'flex'`: elements are flex containers (with `flexDirection: row`)
   *   unless they set another `display`, and `display: block` and
   *   `display: -webkit-box` are laid out as `flex`. The top-level element is
   *   an item of a wrapping flex row aligned to `flex-start`, so it's sized to
   *   its content unless it sets a size. Elements get the presets of Satori
   *   0.29: `em` margins of headings and paragraphs are of the font size of
   *   the parent, and `<html>`, `<body>`, form controls, `<dialog>` and the
   *   `hidden` attribute have no default styles. Pseudo-elements like
   *   `::before` keep the default `display` of browsers.
   * - `'browser'`: elements have the default `display` of browsers, e.g.
   *   `block` for `<div>` and `inline` for `<span>`, and inline content is laid
   *   out in lines. The top-level element is laid out in a block container,
   *   so it fills the width of the image.
   *
   * Changed in Satori 0.38.1
   * ([#847](https://github.com/vercel/satori/pull/847)). The `em` margins of
   * presets changed in 0.37.0
   * ([#842](https://github.com/vercel/satori/pull/842)), and `<html>` and
   * `<body>` got their default styles in 0.55.4
   * ([#898](https://github.com/vercel/satori/pull/898)).
   *
   * Defaults to `'browser'`.
   */
  display?: 'flex' | 'browser'

  /**
   * The initial value of `boxSizing`, which also applies to the sizes of
   * images.
   *
   * Changed from `'border-box'` to `'content-box'`, the CSS initial value, in
   * Satori 0.42.0 ([#855](https://github.com/vercel/satori/pull/855)).
   *
   * Defaults to `'content-box'`.
   */
  boxSizing?: 'border-box' | 'content-box'

  /**
   * The initial value of `position`.
   *
   * With `'relative'`, every element is positioned: absolutely positioned
   * elements are placed in their parent and clipped by its `overflow`,
   * insets apply to every element, and elements are painted in document
   * order, with `zIndex` applying to all of them.
   *
   * Changed from `'relative'` to `'static'`, the CSS initial value, in Satori
   * 0.42.0 ([#855](https://github.com/vercel/satori/pull/855)). Static
   * elements were first painted below positioned ones in 0.36.0
   * ([#840](https://github.com/vercel/satori/pull/840)).
   *
   * Defaults to `'static'`.
   */
  position?: 'relative' | 'static'

  /**
   * The initial value of `borderStyle`. With `'solid'`, a border with a width
   * or a color but no style is drawn and takes up space.
   *
   * Changed from `'solid'` to `'none'`, the CSS initial value, in Satori
   * 0.42.0 ([#855](https://github.com/vercel/satori/pull/855)).
   *
   * Defaults to `'none'`.
   */
  borderStyle?: 'solid' | 'none'

  /**
   * The initial value of `flexShrink`. With `0`, flex items keep their size
   * when they overflow their container.
   *
   * Changed from `0` to `1`, the CSS initial value, when Yoga was replaced by
   * Taffy in Satori 0.37.0
   * ([#841](https://github.com/vercel/satori/pull/841)).
   *
   * Defaults to `1`.
   */
  flexShrink?: 0 | 1

  /**
   * What `minWidth: auto` and `minHeight: auto`, their initial values, mean
   * for flex items. With `0`, flex items can shrink below the size of their
   * content, like in Yoga. With `'auto'`, they don't shrink below their
   * min-content size, like in browsers.
   *
   * Changed when Yoga was replaced by Taffy in Satori 0.37.0
   * ([#841](https://github.com/vercel/satori/pull/841)).
   *
   * Defaults to `'auto'`.
   */
  minSize?: 0 | 'auto'

  /**
   * The initial value of `alignContent`. With `'flex-start'`, the lines of a
   * wrapping flex container are packed at its start, instead of stretching to
   * fill it.
   *
   * Changed from `'flex-start'` to `'normal'`, the CSS initial value, in
   * Satori 0.38.0 ([#846](https://github.com/vercel/satori/pull/846)).
   *
   * Defaults to `'normal'`.
   */
  alignContent?: 'flex-start' | 'normal'

  /**
   * The size of inline `<svg>` elements without `width` and `height`
   * attributes or sizes in their style.
   *
   * - `'viewBox'`: as large as the width and height of their `viewBox`, e.g.
   *   24px for `viewBox="0 0 24 24"`. A size in their style replaces that
   *   size only. Without a `viewBox`, they're sized like with `'browser'`.
   * - `'browser'`: as wide as their container, with the aspect ratio of their
   *   `viewBox`, or 300 by 150 without one.
   *
   * Changed in Satori 0.62.0
   * ([#942](https://github.com/vercel/satori/pull/942)).
   *
   * Defaults to `'browser'`.
   */
  svgSize?: 'viewBox' | 'browser'

  /**
   * How the `viewBox` of inline `<svg>` elements fits their box.
   *
   * - `'stretch'`: it's stretched to the box, like
   *   `preserveAspectRatio="none"`, whatever the element's
   *   `preserveAspectRatio`.
   * - `'preserve'`: it's fitted by the element's `preserveAspectRatio`, which
   *   centers it by default, like in browsers.
   *
   * Changed in Satori 0.61.0
   * ([#940](https://github.com/vercel/satori/pull/940)).
   *
   * Defaults to `'preserve'`.
   */
  svgAspectRatio?: 'stretch' | 'preserve'
}
