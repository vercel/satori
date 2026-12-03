---
name: satori
description: Build and fix images rendered with Satori, like Open Graph images, social cards and banners, from JSX and CSS. Use when writing or changing code that calls `satori()`, `ImageResponse` or `@vercel/og`, when an image has text that's cut off, overflowing, overlapping or drawn as boxes, missing fonts, or low contrast, or when Satori renders differently from a browser. Checks images with `inspect()` instead of looking at screenshots.
---

# Satori

Satori renders JSX and CSS to SVG without a browser: it doesn't run scripts, and it only draws text with the fonts it's given. Most problems don't throw errors: text is cut off, wraps badly, or is drawn with the wrong font, and that's only visible in the image. `inspect()` finds these problems and describes the layout as text, so check images with it instead of screenshots.

## Workflow

1. **Read the installed docs.** `node_modules/satori/README.md` matches the installed version. Its CSS section lists what's supported. Don't rely on memory of older versions.
2. **Write the image** as JSX with inline styles or a `<style>` element. Pass every font the design uses in `fonts`, with the same names as in `font-family`.
3. **Check it** with a script that calls `inspect()`, see below. Read `String(report)`, which lists every problem with the element, its box, and a hint, and `report.outline()` for the layout.
4. **Fix every error, then the warnings**, and check again until no problems are left. Fix the cause, like a font size or a width, instead of hiding the text with `overflow: hidden`.
5. **Look at the image once at the end**, as a PNG, for what checks can't judge: whether the design looks right.

## Checking an image

```tsx
/** @jsxImportSource satori/jsx */
// check-og.tsx: run with `npx tsx check-og.tsx`
import { readFile, writeFile } from 'node:fs/promises'
import { inspect } from 'satori'
import { Image } from './og' // the component of the image

const report = await inspect(<Image title='Hello' />, {
  width: 1200,
  height: 630,
  fonts: [
    { name: 'Inter', data: await readFile('Inter-Regular.ttf'), weight: 400 },
  ],
  checks: { preset: 'og' },
})
console.log(String(report))
console.log(report.outline())
await writeFile('og.svg', report.svg)
```

- With `"jsx": "react-jsxdev"` in `tsconfig.json`, problems point to the line of the element, like `og.tsx:12:7`.
- `check()` takes the same options, and throws a `CheckError` that lists every problem if there are errors, or warnings with `strict: true`. Use it in tests.
- Test the longest content the image gets, like the longest title, as most problems only appear with it.
- `checks.rules` changes the severity of rules or turns them off, e.g. `{ 'low-contrast': 'error' }`. Don't turn rules off to make a check pass.

## Problems and fixes

| Rule | Problem | Fix |
| --- | --- | --- |
| `text-clipped` | Text is cut off by an ancestor with `overflow: hidden`, or the edges of the image. | Shorten the text, make it smaller, let it wrap, or give its container more room. |
| `text-overflow` | Text goes outside of its element, e.g. a long word in a narrow box. | Let it wrap, e.g. with `overflow-wrap: anywhere`, or make it smaller. |
| `text-truncated` | `line-clamp` or `text-overflow` drops some of the text. | Fine if it's intended, otherwise allow more lines or shorten the text. |
| `text-overlap` | Text of two elements is drawn on top of each other. | Check absolute positions, negative margins and fixed heights. |
| `missing-glyph` | No font has a character, so it's drawn as a box. | Add a font that has it, or `loadAdditionalAsset`. Emojis need `graphemeImages` or `loadAdditionalAsset`. |
| `font-fallback` | A family in `font-family` isn't loaded, so another font is used. | Pass it in `fonts` with the same name. |
| `invalid-style` | Satori ignores a declaration it doesn't support. | Use a supported value, see the README. |
| `collapsed` | An image, SVG or text is laid out 0px wide or high. | Give it a size. An SVG with `width: 100%` in a shrink-to-fit grid or flex item has none. |
| `offscreen` | An element with content is entirely outside of the image. | Move it inside, or make the image larger. |
| `low-contrast` | Text is below WCAG AA contrast with its background: 4.5:1, or 3:1 for text of 24px or more. | Change the color of the text or of its background. |
| `small-text` | Text is smaller than `minFontSize`, 24px with the `og` preset. | Make it larger, as cards show the image at about half its size. |
| `outside-safe-area` | Text is within `safeArea` of the edges, 48px with the `og` preset. | Add padding, as some sites crop the edges. |
| `image-size` | The image isn't the expected size, 1200×630 with the `og` preset. | Render it at that size. |

Contrast is only checked when the background is known: a solid color of the element or its ancestors, or of the canvas, without images or other elements behind the text. Boxes in transformed elements aren't known, so their text isn't checked for clipping or overlap.

## When Satori is wrong

If Satori lays out or draws something differently from Chrome, it's a bug in Satori, not in the image:

1. Work around it in the image, e.g. with a different layout, and say so.
2. Offer to report it. If the user agrees, make the smallest JSX that shows the difference, with none of their code or content, search the existing issues at https://github.com/vercel/satori/issues, and show the issue to the user before filing it.
