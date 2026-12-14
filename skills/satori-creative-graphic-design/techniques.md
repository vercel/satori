# Techniques

How to make the devices with Satori's CSS and extensions. For the syntax, defaults and gotchas of each, see the [satori](../satori/SKILL.md) skill and its [extensions](../satori/extensions.md); this page is about using them for design.

Structural techniques must carry the idea: if you can remove one and the idea still reads the same, remove it. Finishing touches ([finishes.md](finishes.md)) are different: they don't carry the idea, they make the image feel made, so they stay subtle. [styles.md](styles.md) has recipes that combine them into a style.

## Type

### Size, crop and scale

- Set type in pixels far beyond the canvas (300–600px on a 630px card) and let the root crop it.
- Tight display type: `letterSpacing` about −0.05em, `lineHeight` 0.8–0.9. Remember descenders when stacking lines.
- **Set display lines to the measure** with `textFit` (standard CSS): `textFit: 'grow per-line-all'` on one `display: 'block'` element scales each wrapped line to fill the width, so short lines become big and long ones stay smaller, all flush on both sides, as in Swiss posters. For lines you break yourself, give each its own block with `textFit: 'grow'`. Start from a small `fontSize` (grow only scales up), use `lineHeight` 0.85–0.92, and note that `letterSpacing` doesn't scale: set the tracking for the final size or start near it.

### Placing letters and words

- Scatter, stack, interlock: each letter or word its own element with `position: absolute`. Keep the reading order in the source.
- Justify a line to an exact width by measuring it: `letterSpacing = (width − advance) / (characters − 1)`, where `advance` comes from the font file (`getAdvanceWidth(text, size, { kerning: true })` in opentype.js). Greedy-fill rows of words the same way.
- **A line along an edge or up a stem**: `writingMode: 'vertical-rl'` (reads top to bottom) or `'sideways-lr'` (bottom to top).
- **Text inside the shapes**: small text positioned into a counter, against a letter's edge, or up a stem, measured from the big letter's glyph box.

## Layering and ink

- **Overprint**: `mixBlendMode: 'multiply'` on the upper word, in a second ink, so where they overlap the inks darken like print.
- **Struck through**: bars of a second ink across words of a huge stack, multiplied, like highlighter.
- **Split and slid**: two copies of the word, each in a parent with `overflow: hidden` showing one half, one shifted along the cut.
- **Outline and fill**: `WebkitTextStroke` with a transparent `color` for outline type.
- **Knockout**: `backgroundClip: 'text'` with a background image or color on the text, or a field with `maskImage`.
- **Word as a window or a pattern**: draw the word once with an `id` (off the canvas if it shouldn't show), then `maskImage: 'element(#word)'` with `maskSize: '100% 100%'` on a field, photo or pattern, or `backgroundImage: 'element(#word)'` to tile it.
- **Half visible**: a parent with `overflow: hidden` and the word offset inside it; or `clipPath`.
- **Echo**: copies of an element behind it with falling `opacity`.
- **Reflection**: a copy with `transform: scaleY(-1)` and a `maskImage` gradient.
- **Gradients** are sources for halftones, dithers, ASCII and fades, rarely a look of their own.

## Glass and soft light

**Soft forms** (clouds, mist, smoke, light): overlapping circles and ellipses of different sizes in one container, blurred together by a radius of a third of the smallest or more; or radial gradients for light. A single blurred bar or pill reads as a soft rectangle, not a cloud.

Glass needs something behind it to change: big type, a photo, color fields, soft forms. Over a flat ground it's invisible. A 1px light border and an inset highlight (`boxShadow: 'inset 1px 2px 3px rgba(255,255,255,0.7)'`) make the rim; the pane's own type stays solid.

- **Frosted pane**: `backdropFilter: 'blur(24px) saturate(1.6)'`, a 10% white fill, a 1px `rgba(255,255,255,0.35)` border. Big blurred color fields behind (`filter: 'blur(60px)'` on circles) give it light.
- **Clear lens**: `backdropFilter: '--satori-lens(24px) blur(1px)'` on a capsule or rounded box: what's behind bends at the rim. A band of half the height (`--satori-lens(24px 60px)` on a 120px capsule) bends it across like a cylinder; on a circle with a band of its radius it's a magnifier. Blur after the lens smooths the moved pixels.
- **Fluted glass**: a row of strips 20–40px wide, each `backdropFilter: '--satori-lens(12px <half the width>) blur(1.5px)'` with a hairline light border on one side.
- **Clear window into fog**: draw the scene twice, the same component at the same coordinates: once blurred as the background, once sharp inside the glass (a parent with the glass's shape and `overflow: hidden`, the scene offset by minus its position). Glass that reveals instead of frosting; add `--satori-lens()` on a child the glass's size to bend it at the rim.
- **Frost that grows**: `backdropFilter: '--satori-progressive-blur(18px 90deg)'` on the pane: clear at one end, frosted at the other.
- **Prism edge**: `backdropFilter: '--satori-lens(10px 40px) --satori-chromatic-aberration(6px 0deg)'`.
- **Light through frost**: a bright word with `--satori-glow()` behind a frosted pane.
- **Glass letters**: the word as a mask (`maskImage: 'element(#word)'`) on a copy of the field that's shifted a few pixels and brightened (`filter: 'brightness(1.3) saturate(1.3)'`), with the word's outline in a light `WebkitTextStroke` on top.

## Lines, rules and marks

- Hairlines: borders of 1px, or SVG paths in an absolutely positioned `<svg>` the size of the canvas, for arcs, arrows and connectors.
- Measure rules from the type: as thick as the stems of the type next to them.
- A brand mark or symbol as inline `<svg>`; keep it small and use it once.

## Text on a path

For rings, seals, spirals, borders, curves, radiating lines and boustrophedon rows.

- **Close a loop exactly** by solving the letter spacing: repeat the phrase as many whole times as fit, then `letterSpacing = (curveLength − advance) / characters`.
- **Rings**: radii in a geometric series (about 0.7 each), font size about a quarter of the radius, so their bands don't touch.
- **Rows that turn back** on themselves: set each row on its own straight path and draw the turn as a hairline, since tight turns crowd the glyphs.
- **Around a rectangle**: `inset()` with `corners: avoid`, leaving a quarter of the loop free; for a calmer frame, set each side as its own straight line and leave the corners empty.
- **Around a letter**: `outline(#id)` with an offset of about 8px to keep the text off it; `outline(#id contour 2)` with `side: right` and a negative offset runs inside a counter. Use round letters.
- **Around a logo's edge** or any drawn shape: take the outline from the SVG's path data, flattened and mapped to where the shape sits, as `path()`. Check it once by drawing the path as a 1px stroke over a render.

## Bending

For bent, arched, swollen, waving, twisted and tilted type, and words as structures.

- Warp a whole group so everything in it bends together (a line of small text along the top of a word, a strip of text inside a set of bands) instead of fitting a text path to a bent shape by hand.

## Extrusion

For extruded type, trails, depth, supports and cut-paper planes.

- A diagonal shadow reads as depth; 90° makes supports under a word. Avoid 0° and 180°, which fill a band behind the word.
- Layered extrusion: short shadows of increasing length in different inks: `14px 100deg A, 28px 100deg B, 42px 100deg C`.
- `fade` makes a shadow recede into the paper.
- Make the letter faces a different value from the shadow, or the word merges into it.
- Cut-paper planes: the shadow on two or three color boxes, in a shade of the field.

## Focus and motion

For depth of field, waking, sleeping, hurrying.

- Depth of field: blur the large near layers and keep the far ones sharp, in steps such as 7px, 3.5px, 1.2px, 0.
- `blur(18px 1px)` smears along one axis; `--satori-motion-blur(46px 0deg)` leaves a distinct start and end, which reads as movement rather than softness. Use it on one element: on tall type it turns a word into a band.
- Focus falloff: `--satori-progressive-blur()` on the layer that carries the idea, sharp where the eye should land.

## Screens and bitmaps

For dissolving, reproduction, resolution, stages, low resolution, terminals.

- **Halftone**: coarse cells (20px and up) read as an image, fine ones (5px and down) as tone. Use 20–40% grey for separate dots, or a tonal source (a radial-gradient sphere, a photo) to show the whole range. `line` reads as engraving. For two or more inks, screen each ink's layer at its own angle (15deg, 75deg, 45deg) and overprint them.
- **Dissolve by degree**: each word its own element, lighter and with a coarser cell along the line.
- **Sliced image**: each strip an element with `overflow: hidden` that holds the same source positioned from the canvas, so the strips line up.
- **Pixelate, dither, ASCII**: on the big form, filled with a gradient so they have tone to work with; never on text meant to be read.

## Color and print

- Gradient map: a radial gradient with noise, mapped to two or three inks, makes a grainy printed duotone, for photographs and dark grounds.
- Threshold: an image or soft shape reduced to ink and paper. Posterize: a few flat steps of tone.
- Noise on the root at 0.2–0.3 and about 1.2px unifies the print. More looks like a filter preset.
- Misregister on flat type and shapes at 2–6px: a sliver of the second ink along one side.
- Roughen at 0.5–1px and 2–3px size is letterpress; at 2–3px and 8–12px it's hand-cut paper. A different seed per element.
- Chromatic aberration on out-of-focus layers only, over a dark field or on an opaque element.
- Vignette on the root at 0.3–0.6, for the vintage style.
- Glitch on one element; try seeds until no slip cuts a key letter.
