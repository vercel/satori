---
name: pdf-visual-parity
description: Compare Satori SVG PNG to satori/pdf raster PNG, and paged PDF to Chromium print PDF. Use when PDF looks wrong, playground PDF vs PNG or vs Chrome print differs, satori/pdf fidelity is off, a page is blank, or the user asks to compare PDF to PNG or to Chrome.
---

# PDF visual parity

Two sources of truth:

1. **Converter:** Satori SVG is the source of truth for `satori/pdf`. Raster both to PNG. Do not change the SVG renderer to hide a PDF bug. Do not scrape SVG with regular expressions.
2. **Pagination:** Chromium print (CSS `@page`, breaks, margins) is the source of truth for page slices. Raster Chrome `Page.printToPDF` and Satori paged PDF to PNG and compare.

## Loop (converter)

1. Run `node scripts/pdf-visual-parity.mjs` (or `pnpm vitest run test/pdf-visual.test.tsx`).
2. Open `test/pdf-visual-out/<name>-svg.png`, `<name>-pdf.png`, and `<name>-diff.png`.
3. Name the defect: wrong color, missing node, broken path, missing image, transform, viewBox, inherited fill, clip intersection (blank page).
4. Fix [src/pdf/svg.ts](src/pdf/svg.ts) or [src/pdf/write.ts](src/pdf/write.ts) as a **DOM walk** (linkedom / `DOMParser`). Use `parsePath` and `parseColor`. Scale CSS px to PDF pt only in `pt()`. ClipPath children are a **union** (one `W n`), not stacked intersections.
5. Run the compare again until mean mismatch is under the test threshold. Do not skip PDF raster. A catch that swallows `pdfjs` errors hides missing fills (linear-gradient).

## Loop (pagination vs Chrome)

1. Print the same HTML with local Chrome (`test/fidelity/chrome.ts` `printToPDF`, `preferCSSPageSize`, `printBackground`).
2. Raster page N of Chrome PDF and of Satori PDF with `pdftoppm` (`test/pdf-visual.test.tsx` `rasterPdf`). Do not use `pdfjs` + `@napi-rs/canvas` for this: it segfaults on image XObjects and it used to hide missing gradients.
3. Write `test/pdf-visual-out/<name>-chrome-pN.png`, `<name>-satori-pN.png`, `<name>-chrome-diff.png`.
4. If page 1 is blank, the clip or slice is wrong: check PDF clip union, viewBox, `@page` margin, and that a `clip-path` did not intersect to empty.
5. Fix [src/pdf.ts](src/pdf.ts) or [src/pagination/fragment.ts](src/pagination/fragment.ts). Do not eat `@page` margin. A box taller than the content box is clipped with the page `viewBox` (`overflow: hidden`). Default is CSS `box-decoration-break: slice`: radius stays on the real box corners, not on the break edge. Do not clip each fragment to a rounded rect (`clone`). Continuation pages keep the same `x` as page 1. Tables with a definite `width` stretch columns (`1fr` + last `auto`). Break on rows, not through cells. Repeat `thead` on continuation pages.
6. Repeat until page count, margins, and the filled region match Chrome. Type can differ (system font vs Roboto).

## Command

```
node scripts/pdf-visual-parity.mjs
```

Set `CHROME_PATH` if Chrome is not in the default path. Artifacts: `test/pdf-visual-out/`.

## Known converter rules

- Nested `<svg>` inside `<image href="data:image/svg+xml">` is walked, not skipped.
- JPEG uses `/DCTDecode`. PNG 8-bit RGB/RGBA is decoded in [src/pdf/png.ts](src/pdf/png.ts).
- Helvetica `/F1` is only the invisible `3 Tr` search overlay. Visible type is glyph paths.
- SVG `clipPath` children union into one PDF clip. Intersecting `W n` per child blanks the page.
- `linearGradient` default `gradientUnits` is `objectBoundingBox`: `x1`/`y1`/`x2`/`y2` of `0` and `1` are fractions of the box, not CSS px. Paint `url(#pattern)` fills on paths using the path bounds. A `pattern` with `patternUnits="objectBoundingBox"` and width/height less than 1 tiles; do not stretch the inner gradient across the whole box.
- Filters, masks, and 3D beyond the flattened SVG are out of scope.
