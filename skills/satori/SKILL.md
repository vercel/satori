---
name: satori
description: Build and fix images rendered with Satori, like Open Graph images, social cards and banners, from JSX and CSS. Covers the API, fonts, supported CSS and its gotchas, rendering to PNG, and Satori's CSS extensions (--satori-text-path, --satori-warp, --satori-long-shadow, element(), and --satori- filter functions such as halftone, dither, pixelate, ascii, palette, scanlines, glow and lens). Use when writing or changing code that calls `satori()`, `ImageResponse` or `@vercel/og`, when an image renders differently than expected, or when another Satori skill needs the technical reference.
---

# Satori

Satori renders JSX and CSS to SVG without a browser: it lays out with its own engine, doesn't run scripts, and only draws text with the fonts it's given. Most problems don't throw errors: text is cut off, wraps badly or uses the wrong font, and it only shows in the image. So render to PNG and look.

This skill is the technical reference. Other Satori skills build on it, such as [satori-creative-graphic-design](../satori-creative-graphic-design/SKILL.md) for designing the image itself.

## Workflow

1. **Read the installed docs.** `node_modules/satori/README.md` matches the installed version; its CSS section lists what's supported. Don't rely on memory of older versions. The CSS extensions are summarized in [extensions.md](extensions.md); their full spec, with rendered examples, is `spec/index.html` in the Satori repository.
2. **Write the image** as JSX with inline styles (camelCase properties) or a `<style>` element. Pass every font the design uses in `fonts`, with the same names as in `fontFamily`.
3. **Render it to PNG** and look at it. Check at the size it will be shown (600px wide for social cards) and once at full size.
4. **Fix the cause**, like a font size or a width, instead of hiding problems with `overflow: hidden`. Test with the longest content the image will get.

```tsx
import { readFile, writeFile } from 'node:fs/promises'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const svg = await satori(<Card title="Hello" />, {
  width: 1200,
  height: 630,
  fonts: [
    { name: 'Inter', data: await readFile('fonts/Inter-Regular.ttf'), weight: 400, style: 'normal' },
    { name: 'Inter', data: await readFile('fonts/Inter-Black.ttf'), weight: 900, style: 'normal' },
  ],
})
await writeFile('card.svg', svg)
await writeFile('card.png', new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng())
```

## Essentials

- **Layout:** flexbox, grid, block and `position: absolute` work as in browsers; `zIndex` works. The default `boxSizing` is `content-box`: use `border-box` on elements with a size and padding, or a padded full-size element overflows the image.
- **Fonts:** pass each font as data (TTF, OTF, WOFF or WOFF2) with its `name`, `weight` and `style`. Text in a family you didn't pass falls back to another font; characters no font has are drawn as boxes. Emojis need `graphemeImages` or `loadAdditionalAsset`.
- **Images:** `<img>` with a data URI or URL and an explicit `width` and `height`, or inline `<svg>`.
- **Unsupported:** `columns`, `fontStretch`, `textOrientation`. Invalid declarations in inline styles throw, which fails the render.
- **Writing modes:** `writingMode: 'vertical-rl'`, `'vertical-lr'`, `'sideways-rl'` or `'sideways-lr'` turn an element's content a quarter. Glyphs are always turned sideways, never stacked upright. The element sizes itself to the turned text.
- **`textFit`** (CSS Text Level 5, unprefixed) scales each line's font size after wrapping so it fills the line: `grow` or `shrink`, then `consistent` (default: every line by the smallest factor), `per-line` (not the last line or lines before a `<br>`) or `per-line-all`, then an optional limit like `150%`. It needs lines with a width to fill: use `display: 'block'` or a flex column, since text in a flex row is only as wide as itself. Letter and word spacing, padding of inline elements and images don't scale; line heights do.
- **`backdropFilter`** works in every SVG renderer: the backdrop is a copy of what's drawn before the element, up to its nearest ancestor with a filter, opacity, mask or blend mode.
- **`element(#id)`** works in `backgroundImage` and `maskImage`: the element with that id, wherever it is, used as an image at its border box size (scale it with `backgroundSize` or `maskSize`). Draw the source off the image (`left: -2000`) if it shouldn't show.
- **Filters** apply to an element and everything in it, in the order written, and render within the image. An ancestor's `overflow: hidden` clips a filtered element after its filter, as in browsers. Put a filter on the smallest element that needs it: a filter on the whole image costs render time.
- **Renderers differ.** The SVG is drawn differently by resvg, librsvg and browsers in places, especially noise-based filters. Check in the renderer that will serve the image.

## CSS extensions

Satori adds custom properties and filter functions for what CSS can't draw, all named `--satori-`, so stylesheets stay valid CSS. In inline styles they're strings:

```tsx
<div style={{
  '--satori-text-path': 'circle(240px at 770px 318px)',
  '--satori-long-shadow': '80px 135deg #f4c542',
  filter: '--satori-halftone(6px 15deg #111)',
}} />
```

| Extension | What it does |
| --- | --- |
| `--satori-text-path` and its `-start`, `-side`, `-corners`, `-offset` | Sets text along a circle, ellipse, rectangle, path, or another element's glyph outlines |
| `--satori-warp` | Bends everything an element draws: `arc()`, `arch()`, `bulge()`, `wave()`, `twist()`, `perspective()` |
| `--satori-long-shadow` | Solid or fading extrusion of text, and of boxes where it's set |
| `--satori-halftone()`, `--satori-dither()`, `--satori-pixelate()`, `--satori-ascii()`, `--satori-palette()` | Screens and bitmaps: dots or lines at any angle, ordered dither, square or wide blocks, ASCII art, fixed hardware palettes (`c64`, `game-boy`, …) |
| `--satori-noise()`, `--satori-gradient-map()`, `--satori-threshold()`, `--satori-posterize()` | Grain and tone |
| `--satori-misregister()`, `--satori-roughen()`, `--satori-erode()`, `--satori-dilate()` | Print plates and edges |
| `--satori-motion-blur()`, `--satori-progressive-blur()`, `--satori-chromatic-aberration()`, `--satori-vignette()`, `--satori-glitch()`, `--satori-scanlines()`, `--satori-glow()`, `--satori-lens()` | Lenses, glass, motion, screens and signals |

Read [extensions.md](extensions.md) for the syntax, defaults and gotchas of each before using it.

## When Satori is wrong

If Satori lays out or draws something differently from Chrome, it's a bug in Satori, not in the image:

1. Work around it in the image, e.g. with a different layout, and say so.
2. Offer to report it. If the user agrees, make the smallest JSX that shows the difference, with none of their code or content, search the existing issues at https://github.com/vercel/satori/issues, and show the issue to the user before filing it.
