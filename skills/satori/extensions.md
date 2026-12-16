# Satori CSS extensions

The syntax, defaults and behavior of Satori's `--satori-` properties and filter functions, with what goes wrong. The full spec, with rendered examples, is `spec/index.html` in the Satori repository.

Long shadows, warps and text paths make new paths, so they look the same in every renderer. Filter functions are SVG filters, so they apply to an element and everything in it, in the order written, and some differ slightly between renderers.

## Text on a path: `--satori-text-path`

`none | circle() | ellipse() | inset() | rect() | path() | outline()`, default `none`. With:

- `--satori-text-path-start: <length-percentage>` (default `0`): where along the curve the point `text-align` picks (start, middle or end of the line) is placed.
- `--satori-text-path-side: left | right` (default `left`): which side of the curve's direction the glyphs stand on.
- `--satori-text-path-corners: normal | avoid` (default `normal`): `avoid` pushes any word that would bend around a corner past it.
- `--satori-text-path-offset: <length>` (default `0`): moves the text off the curve, outwards when positive.

How it works and what goes wrong:

- The shapes take `clip-path` arguments, relative to the element's border box: `circle(240px at 770px 318px)`, `ellipse(300px 200px at 50% 50%)`, `inset(40px round 20px)`, `rect(…)`, `path('M 30 170 Q 180 10 330 170')` in pixels from the box's top left. To place curves in image coordinates, give each line its own element the size of the image (`position: absolute; inset: 0`) with the text directly inside it.
- A circle, ellipse or rectangle starts at the middle of its top and runs clockwise; glyphs stand to the left of the direction, so outside a circle. `side: right` with `start: 50%` gives upright text along the bottom of a circle.
- Text that runs past the end of a closed curve wraps over its start, which looks like garbled overprint: fit the text to the curve's length. A path is open: text past its ends continues straight.
- Each glyph stays rigid and turns with the curve; tight turns crowd glyphs on their inner side.
- One color per element: text mixed with styled spans isn't set on the curve.
- Use `whiteSpace: 'pre'` for repeated phrases; `nowrap` collapses double spaces.
- Wrapped lines are set on parallel curves, so they keep their spacing in a bend.
- `outline(#id [contour n]?)` follows the glyph outlines of the element with that id, which must come earlier in the tree. Contours are numbered from 1 in drawing order (a letter's outer edge usually before its counters) and run clockwise from their topmost point. Text follows every dent: round letters (O, C, 0, G) work best; the waist of an 8 or S crowds glyphs.
- `corners: avoid` makes a line longer, so the end of a closed loop can run over its start: leave room.

## Bending: `--satori-warp`

`none | <warp-function>+`, default `none`, not inherited: a warp applies once to the element and everything in it.

- `arc(<angle>)`: bends the box along an arc of the angle; negative bends down. `arch(<angle>)`: the same, eased so the bottom edge stays straight. `bulge(<number>)`: swells (or with a negative number pinches) the middle. `wave(<amplitude> <wavelength> <phase>?)`: a vertical sine wave. `twist(<angle>)`: turns points around the center, most at the corners. `perspective(<angle> <angle>?)`: tilts the box into depth.
- Several functions apply in order. The warp happens in the element's own coordinates, before its transform and filter.
- Text, backgrounds and borders become paths and bend exactly. Gradient and pattern fills keep their shape inside the bent path; raster images and inline SVG aren't warped. Keep warped elements to text, borders and flat fills.
- A long shadow is computed before the warp, so it bends with the text.

## Extrusion: `--satori-long-shadow`

`none | [ <length> <angle> <color>? fade? ]#`, default `none`.

- A solid shadow swept from the glyphs a length in a direction (`0deg` casts right, angles turn clockwise), in the color (default `currentcolor`). Several, comma-separated, the first on top. `fade` fades it along its length.
- Inherited by text like `text-shadow`. A box with a background or border casts it from its own outline only where the property is set on that element. Its text casts it too: set `'--satori-long-shadow': 'none'` on a child to keep the text flat.
- A shadow at `0deg` or `180deg` fills a solid band behind a word.
- Under a warp, `fade`'s steps can show as sawtooth edges: use a solid shadow and fade it with a gradient overlay.
- Two glyphs at different angles can leave a hairline of paper between their shadows; that's geometry.
- Images and inline SVG don't cast long shadows.

## Filter functions

They go in `filter` or `backdropFilter`, alone or with standard functions, applied in order.

| Function | Syntax | Default |
| --- | --- | --- |
| `--satori-noise()` | `[ <number> \| <percentage> ]? <length>? <integer>?` (amount, grain size, seed) | `0.2 1px 0` |
| `--satori-motion-blur()` | `<length> <angle>?` | `0 0deg` |
| `--satori-gradient-map()` | `<color>#{2,}` (dark to light) | none, needs two colors |
| `--satori-halftone()` | `[ <length> <angle>? ]? && <color>? && [ dot \| line ]?` | `6px 45deg black dot`; `line` defaults to `0deg` |
| `--satori-chromatic-aberration()` | `<length>? <angle>?` | `4px 0deg` |
| `--satori-erode()`, `--satori-dilate()` | `<length>?` | `1px` |
| `--satori-posterize()` | `<integer [2,∞]>?` | `4` |
| `--satori-threshold()` | `[ <number> \| <percentage> ]?` | `0.5` |
| `--satori-misregister()` | `[ <length> <angle>? ]? <color>?` | `4px 45deg #00aeef` |
| `--satori-roughen()` | `[ <length> <length>? <integer>? ]?` (amount, size, seed) | `1px 3px 0` |
| `--satori-pixelate()` | `[ <length> <length>? ]?` (width, height) | `8px`, square |
| `--satori-dither()` | `<length>? [ <color> \| color <integer>? ]?` | `2px black`; `4` levels with `color` |
| `--satori-ascii()` | `<length>? <string>? [ <color> \| color ]?` (cell width, ramp light to dark, color) | `10px " .:-=+*#%@" black` |
| `--satori-vignette()` | `<number>? <color>?` | `0.5 black` |
| `--satori-glitch()` | `[ <length> <length>? <integer>? ]?` (shift, band height, seed) | `12px 8px 0` |
| `--satori-progressive-blur()` | `[ <length> <angle>? ]?` | `8px 180deg` |
| `--satori-palette()` | `[ <palette-name> \| <color> ]# [ dither <length>? ]?`; names: `c64`, `game-boy`, `cga`, `ega`, `zx-spectrum`, `teletext`, `pico-8`, `mono` | no dither; `2px` with `dither` |
| `--satori-scanlines()` | `[ <length> <number>? ]?` (period, darkening) | `3px 0.4` |
| `--satori-glow()` | `[ <length> <number>? ]? <color>?` (radius, amount, tint) | `8px 0.6`, own colors |
| `--satori-lens()` | `[ <length> <length>? ]?` (depth, band) | `16px`, a quarter of the shorter side |

Behavior and gotchas:

- **Darkness** is one minus luminance. Halftone, dither and ASCII read it, and count transparent areas as white paper. Dither and ASCII stretch it so the lightest tenth is paper and the darkest tenth solid ink. They need tone: a solid black shape comes out as solid ink, solid blocks or one repeated character. Give the shape a gradient (on text, `backgroundImage` with `backgroundClip: 'text'` and a transparent `color`).
- **Ink on transparent:** halftone, dither and ASCII draw only the ink, in the given color, and leave the rest transparent, so whatever is behind shows as the paper.
- **Grids are anchored to the image's top left**, not the element's: elements screened, dithered or pixelated alike share a grid.
- **Halftone:** ink covers as much of each cell as the element is dark. Dots are round in light tones, touch in a checkerboard at 50% and become holes in the dark; `line` makes parallel lines along the angle (`0deg` horizontal). Any angle works, exactly. For several inks, screen each ink's layer at its own angle and overprint with `mixBlendMode: 'multiply'`.
- **Pixelate, dither, ASCII** take the average color of each block or cell (dither from 3px); sizes are rounded to odd pixels. Text pixelates to soft blocks of its tone. A block over an element's edge is opaque if the element covers its middle or half of it; otherwise it's translucent.
- **Dither `color`** keeps the element's colors: each channel is dithered between that many levels (`4` by default; `2` gives eight colors). Use it on colorful cards, where one ink flattens everything to one gray texture.
- **ASCII** draws the characters in the element's font, weight and style, fitted to the cell: set a monospaced `fontFamily` on the filtered element for a terminal look. Any characters work, 2 to 64 of them; quote the ramp. Each darkness picks the character whose measured ink is nearest, so order is approximate and repeats do nothing. A ramp written dense to sparse (`"@%#*+=-:. "`) is light on dark: brightness picks, and transparent counts as black. `color` draws each character in its cell's color. Cells are 4/3 as tall as wide.
- **Vignette** spans the element's border box; what the element draws outside it isn't darkened. Progressive blur grows across the border box too. It multiplies, so a transparent element stays transparent.
- **Palette** snaps every color to the nearest palette color (lightness counts most, so grays stay gray) and keeps alpha. Put it last, after pixelate or other filters, so the result has only those colors; anything after it (blur, glow) adds new ones. The built-in palettes are the machines' published colors. `dither` patterns areas between two palette colors; a large element of a flat in-between color becomes all pattern, so use it on photos and gradients, or pick colors that are in the palette.
- **Scanlines** darken between lines on any element; on a light page they read as a texture, on a dark screen as a CRT. Lines 3–4px apart read at OG size; 2px turns to gray in a thumbnail.
- **Glow** adds light from bright parts only, so dark parts cast nothing. With a tint, the light is the tint weighted by brightness: light type on a dark ground, then `--satori-scanlines()` after it, makes a phosphor screen.
- **Lens** bends at the rim of the border box (not the rounded shape): within the band of each side, pixels sample up to the depth towards the inside, outside when negative. Use it in `backdropFilter` on glass, before `blur()`, which smooths the moved pixels; in `filter` it bends the element itself, and pulls content into anything clipped away at its rim (rounded corners of `overflow: hidden`), so clip in a parent instead.
- **Reach:** blurs reach three times their radius past the element (progressive blur and glow too); glitch and roughen reach their amount. Give them room or let the image crop them.
- **Chromatic aberration** on a full-bleed element gives the image's edges colored fringes; on a transparent element over paper, the split shows as dark fringes.
- **Misregister** prints the element's shape again in the color, offset under it, and multiplies the element over it. On a photo it tints the whole photo.
- **Erode and dilate** act on the whole box of opaque content: apply them to the type.
- **Noise-based filters** (noise, roughen, glitch) differ slightly between renderers. Change the seed per element so they don't move in step.
