# Techniques

How to make the devices in Satori, and what goes wrong. A short reference to Satori comes first, then standard CSS, then Satori's extensions, which draw what CSS can't: they need the version of Satori with them.

Structural techniques must carry the idea: if you can remove one and the idea still reads the same, remove it. Finishing touches ([finishes.md](finishes.md)) are different: they don't carry the idea, they make the image feel made, so they stay subtle.

## Satori in brief

This page is enough to build with. Open Satori's README or spec only when a render fails or does something you can't explain.

- JSX with inline `style` objects, camelCase properties. Flexbox, grid, block and `position: absolute` work as in browsers; `zIndex` works.
- Fonts: pass every font you use as data (TTF, OTF, WOFF, WOFF2) in the `fonts` option, with its `name`, `weight` and `style`. Text in a font you didn't pass falls back or fails.
- Ignored: `columns`, `fontStretch`, `textOrientation`. Invalid declarations in inline styles throw and fail the render.
- `writingMode: 'vertical-rl'` or `'sideways-lr'` turns an element's content a quarter (glyphs sideways, never upright stacked letters). `backdropFilter` works. `backgroundImage` and `maskImage` take `element(#id)`, another element drawn as an image.
- Images and logos: `<img>` with a data URI or URL and explicit `width` and `height`, or inline `<svg>`.
- Extensions are custom properties in the style object, written as strings:
  - `'--satori-text-path': "circle(240px at 770px 318px)"`, also `ellipse(...)`, `inset(40px round 24px)`, `rect(...)`, `path('M 30 170 Q 180 10 330 170')` and `outline(#id)`; with `'--satori-text-path-start': '50%'`, `'--satori-text-path-side': 'right'`, `'--satori-text-path-corners': 'avoid'` and `'--satori-text-path-offset': '8px'`.
  - `'--satori-text-fit': 'fit'` scales the text to fill its box's width; also `grow`, `shrink`, and `contain` to stay within the height.
  - `'--satori-warp': 'arc(60deg)'`, `arch(50deg)`, `bulge(0.5)`, `wave(9px 140px)`, `twist(25deg)`, `perspective(0deg -40deg)`.
  - `'--satori-long-shadow': '80px 135deg #f4c542, 10px 90deg #1b2a6b'`, optionally `fade`, on text, and on a box where it's set.
  - Filter functions go in `filter`, with standard ones: `--satori-halftone(6px 45deg #111)`, `--satori-noise(0.25)`, `--satori-motion-blur(30px 0deg)`, `--satori-chromatic-aberration(6px)`, `--satori-gradient-map(#111a4a, #f2a7b4)`, `--satori-threshold(0.5)`, `--satori-posterize(3)`, `--satori-erode(1.5px)`, `--satori-dilate(2px)`, `--satori-misregister(4px 30deg #e81820)`, `--satori-roughen(1px 3px)`, `--satori-pixelate(15px)`, `--satori-dither(3px #111)`, `--satori-ascii(10px ' .:-=+*#%@' #111)`, `--satori-vignette(0.5 #000)`, `--satori-glitch(16px 8px 2)`, `--satori-progressive-blur(12px 180deg)`. [styles.md](styles.md) has recipes that combine them.

## Standard CSS

### Size, crop and scale

- Set type in pixels far beyond the canvas (300–600px on a 630px card) and let the root crop it.
- Tight display type: `letterSpacing` about −0.05em, `lineHeight` 0.8–0.9. Remember descenders when stacking lines.
- Use `box-sizing: border-box` on elements with a size and padding; the default is `content-box`, and a padded full-size element overflows the card.

### Placing letters and words

- Scatter, stack, interlock: each letter or word its own element with `position: absolute`. Keep the reading order in the source.
- Justify a line to an exact width by measuring it: `letterSpacing = (width − advance) / (characters − 1)`, where `advance` comes from the font file (`getAdvanceWidth(text, size, { kerning: true })` in opentype.js). Greedy-fill rows of words the same way.
- Vertical text: `writingMode: 'vertical-rl'` (reads top to bottom) or `'sideways-lr'` (bottom to top) on an element with the text inside; it sizes itself to the turned text. Use it for a line along an edge.
- **Set display lines to the measure** with `'--satori-text-fit': 'fit'`: each line its own element with a width (or stretched by its column), and the text is scaled to fill it exactly. Short lines become big, long ones smaller, all flush on both sides, as in Swiss posters. Give every line the same font size to start with, and `lineHeight` 0.85–0.92. `contain` also keeps it within the height. Children with a font size in px keep it; use `em`.

### Layering and ink

- **Overprint**: `mixBlendMode: 'multiply'` on the upper word, in a second ink, so where they overlap the inks darken like print.
- **Outline and fill**: `WebkitTextStroke` with a transparent `color` for outline type.
- **Knockout**: `backgroundClip: 'text'` with a background image or color on the text, or a field with `maskImage`.
- **Word as a window or a pattern**: draw the word once with an `id` (off the canvas, `left: -2000`, if it shouldn't show), then `maskImage: 'element(#word)'` with `maskSize: '100% 100%'` on a field, photo or pattern, or `backgroundImage: 'element(#word)'` to tile it. The element is drawn at its own size; `backgroundSize` scales it.
- **Frosted pane**: `backdropFilter: 'blur(24px) saturate(1.6)'` with a light translucent fill (`rgba(255,255,255,0.1)`) and a 1px `rgba(255,255,255,0.35)` border on a plane over type or color; what's under the plane blurs. Big blurred color fields behind it (`filter: 'blur(60px)'` on circles) give it light to bend. The pane's own type stays solid.
- **Half visible**: a parent with `overflow: hidden` and the word offset inside it; or `clipPath`.
- **Echo**: copies of an element behind it with falling `opacity`.
- **Reflection**: a copy with `transform: scaleY(-1)` and a `maskImage` gradient.
- **Gradients** (`linear-gradient`, `radial-gradient`) are sources for halftones and fades, rarely a look of their own.

### Lines, rules and marks

- Hairlines: borders of 1px, or SVG paths in an absolutely positioned `<svg>` the size of the canvas, for arcs, arrows and connectors.
- A brand mark or symbol as inline `<svg>`; keep it small and use it once.

## Satori extensions

### Text on a path: `--satori-text-path`

For rings, seals, spirals, borders, curves, radiating lines and boustrophedon rows.

- Put each line in its own element the size of the canvas (`position: absolute; inset: 0`), with the text directly inside it. The curve is relative to that element's border box: `circle(240px at 770px 318px)`, `ellipse(...)`, or `path('M … ')`.
- One color per element: text mixed with spans isn't set on the curve. Use another element for another color.
- Glyphs stand to the left of the curve's direction: outside a circle, which runs clockwise from the top. `--satori-text-path-side: right` with `--satori-text-path-start: 50%` gives upright text along the bottom of a circle.
- `--satori-text-path-start` places the point `text-align` picks (start, middle or end of the line) at a distance or percentage along the curve.
- **Close a loop exactly** by solving the letter spacing: repeat the phrase as many whole times as fit, then `letterSpacing = (curveLength − advance) / characters`.
- Use `white-space: pre` for repeated phrases; `nowrap` collapses double spaces and the loop comes up short.
- A closed curve wraps text that's too long back over its start, which looks like garbled overprint. Fit the text to the length.
- Rings: radii in a geometric series (about 0.7 each), font size about a quarter of the radius, so their bands don't touch.
- Tight turns crowd glyphs on their inner side: for rows that turn back on themselves, set each row on its own straight path and draw the turn as a hairline.
- Wrapped lines are set on parallel curves, so they keep their spacing in a bend.
- **Around a rectangle**: `inset(40px round 20px)` with `'--satori-text-path-corners': 'avoid'`, which pushes any word that would bend around a corner past it. That makes the line longer, so leave a quarter of the loop free, or the end runs over the start. For a calmer frame, set each side as its own line on its own straight path and leave the corners empty.
- **Around a letter**: give the big letter an `id` and set the text on `outline(#id)`, with `'--satori-text-path-offset': '8px'` to keep it off the letter; `outline(#id contour 2)` with `side: right` and a negative offset runs inside a counter. The letter must come earlier in the tree. Round letters (O, C, 0, G) work; the waist of an 8 or S crowds the glyphs.
- **Around a logo's edge** or any other drawn shape, take the outline from the SVG's path data, flattened and mapped to where the shape sits, and use it as `path()`. Check it once by drawing the path as a 1px stroke over a render.

### Bending: `--satori-warp`

For bent, arched, swollen, waving, twisted and tilted type, and for words as structures.

- `arc()`, `arch()`, `bulge()`, `wave()`, `twist()`, `perspective()`; several apply in order. It isn't inherited: the warp applies once, to the element and everything in it.
- Warp a whole group so everything in it bends together (a line of small text along the top of a word, a strip of text inside a set of bands) instead of fitting a text path to a bent shape by hand.
- A long shadow is computed before the warp, so it bends with the text.
- Gradients and images inside aren't bent, only paths: keep warped elements to text, borders and flat fills.

### Extrusion: `--satori-long-shadow`

For extruded type, trails, depth and supports.

- `<length> <angle> <color>? fade?`, several separated by commas, the first on top.
- A diagonal shadow reads as depth. One at 0° or 180° of a word fills a solid band behind it: use diagonals, or 90° for supports under a word.
- Layered extrusion: stack short shadows of increasing length in different inks: `14px 100deg A, 28px 100deg B, 42px 100deg C`.
- `fade` makes a shadow recede into the paper. Under a warp, its steps can show as sawtooth edges: use a solid shadow and fade it with a gradient overlay instead.
- Make the letter faces a different value from the shadow, or the word merges into it.
- Two glyphs at different angles can leave a hairline of paper between their shadows: that's geometry, not a bug.
- **On boxes**: a box with a background or border casts its own long shadow when the property is set on it, for cut-paper planes and extruded bars. Its text inherits it too; set `'--satori-long-shadow': 'none'` on a child to keep the text flat.

### Focus and motion: `blur()` and `--satori-motion-blur()`

For depth of field, waking, sleeping, hurrying.

- Depth of field: blur the large near layers and keep the far ones sharp, in steps such as 7px, 3.5px, 1.2px, 0.
- Two-radius `blur(18px 1px)` smears along one axis; `--satori-motion-blur(46px 0deg)` leaves a distinct start and end, which reads as movement rather than softness.
- Motion blur on tall type turns a word into a band: use it on one element, not the whole composition.

### Screens: `--satori-halftone()`

For dissolving, reproduction, resolution, stages.

- `--satori-halftone(<cell> <angle>? <ink>?)`. Dots are as large as the element is dark; between them it's transparent.
- Mid grey lands on the 50% checkerboard, where dots join: use about 35% grey for separate dots, or a tonal source (a radial-gradient sphere) to show the whole range.
- Coarse cells (20px and up) read as an image; fine ones (5px and down) as tone.
- Dissolve by degree: each word its own element, lighter and with a coarser cell along the line.
- Sliced image: each strip an element with `overflow: hidden` that holds the same source positioned from the canvas, so the strips line up.

### Color and print: `--satori-gradient-map()`, `--satori-threshold()`, `--satori-posterize()`, `--satori-noise()`

- Gradient map: tones mapped to inks, for duotones (a radial gradient with noise, mapped to two or three inks, makes a grainy printed duotone, for photographs and dark grounds).
- Threshold: an image or soft shape reduced to ink and paper.
- Posterize: a few flat steps of tone.
- Noise on the root at 0.2–0.3 and about 1.2px unifies the print. More looks like a filter preset.

### Misregistration and fringes: `--satori-chromatic-aberration()`

- On out-of-focus layers only, the fringes grow towards the edges like a lens.
- On a full-bleed element the canvas edges get colored fringes, as in a browser: keep the filtered element inside the canvas, or accept the fringe.
- On a transparent element over paper, the split shows as dark fringes: use it over a dark field, or on an opaque element.

### Print plates and edges: `--satori-misregister()` and `--satori-roughen()`

- `--satori-misregister(<offset> <angle> <color>)` prints the element's shape again in a second ink, under it and offset, and multiplies the element over it: a sliver of the second ink along one side, and darker where they overlap. On flat type and shapes, 2–6px. On a photo it tints the whole photo.
- `--satori-roughen(<amount> <size> <seed>)` pushes edges in and out with noise. 0.5–1px at 2–3px size is letterpress; 2–3px at 8–12px is hand-cut paper. Flat areas stay flat. Change the seed for each element so they don't wobble in step.

### Bitmaps: `--satori-pixelate()`, `--satori-dither()` and `--satori-ascii()`

For the pixel, dither and ASCII styles: low resolution, one-bit screens, terminals.

- `--satori-pixelate(<size>)`: square blocks, each the color at its middle. Sizes are rounded to odd pixels (14px becomes 15px). Blocks sit on the card's grid, so pixelated elements line up with each other.
- `--satori-dither(<pixel> <color>)`: ink pixels wherever the element is darker than an 8×8 Bayer pattern, transparent between. 2px is tone; 4–6px is graphic.
- `--satori-ascii(<cell> '<ramp>' <color>)`: each cell (4/3 as tall as wide) drawn as the ramp character matching its darkness, light to dark. Quote the ramp. The characters come from a built-in pixel font, not your fonts, so only space and `` .,:;'`-_~=+*^!|/\<>[]il1o0xX?#%&$8BMW@█ `` work; anything else fails the render.
- All three read darkness, so they need tone: a solid black shape comes out as solid blocks, solid ink or one repeated character. Fill the shape with a gradient (on type, `backgroundImage` with `backgroundClip: 'text'` and a transparent `color`). Transparent areas count as white paper.
- Output is in the given color on transparent: the paper behind shows through. Put the effect on the big form, never on text meant to be read.

### Old lens and broken signal: `--satori-vignette()` and `--satori-glitch()`

- `--satori-vignette(<amount> <color>)` darkens towards the corners of the filter region, which is the element's box. On the root (or a full-size layer), it darkens the card's corners; on a word, only the word's. 0.3–0.6 is enough. It multiplies, so a transparent element stays transparent: put it on an element with a background.
- `--satori-glitch(<shift> <band> <seed>)` slides random horizontal bands sideways, up to the shift. The bands come from noise, so the pattern differs a little between renderers; check in the one that will serve the card. Try seeds until no slip cuts a key letter.

### Focus falloff: `--satori-progressive-blur()`

- `--satori-progressive-blur(<radius> <angle>)` grows from sharp to the radius along a `linear-gradient()` angle: 180deg is sharp at the top and blurred at the bottom, 90deg sharp on the left and blurred on the right.
- Like `blur()`, it reaches three times the radius past the element: give it room or let the card crop it.

### Ink spread: `--satori-erode()` and `--satori-dilate()`

- Thin or swell letters as if the ink spread or starved. On opaque content they act on the whole box, so apply them to the type.

## Filters and clipping

Filters apply to an element and everything in it, in the order written, within the canvas. Put a filter on the smallest element that needs it: a whole-card filter costs render time and touches the paper too. Long shadows, warps and text paths aren't filters: they make new paths and look the same in every renderer. An ancestor's `overflow: hidden` clips a filtered element after its filter, as in browsers.
