# Styles

A style is the surface the metaphor is made in: how the ink sits on the sheet. Choose one for the brief, after the metaphor and before building, unless the drawn device is a spell: then the spell is the style. A style changes the surface, never the structure: the device still decides the composition. A pixelated template card is still a template card.

**Choosing.** Ask what the subject's world would print on, and what the core idea means by its texture:

- **Precision, systems, information**: Swiss print.
- **Movement, a manifesto, energy**: Constructivist.
- **Craft, community, something made by hand**: risograph or halftone.
- **History, heritage, a long track record, nostalgia**: vintage.
- **Speed, depth, focus, attention**: soft focus.
- **Air, sky, water, light, layers, modern software, something premium**: glass.
- **Code, terminals, developers, raw data**: ASCII.
- **Games, resolution, building blocks, low-fi**: pixel.
- **Reproduction, one-bit screens, print at scale**: dither.
- **Failure, noise, breaking something, a hack**: glitch.

**Mixing.** One style per card. A second style may appear once, on one element, if it carries the idea (a single dithered word in a Swiss poster to say "low resolution"). Never three.

**Effects belong to the big form.** Apply the style's filter to the one element that carries the metaphor (a giant letter, a gradient field, a shape) and keep the name, the message and the small facts **sharp, flat and readable**. Filtering the small type makes it illegible; filtering everything makes a preset.

**Edges.** Flat shapes and type have crisp edges unless the style's recipe softens them on purpose. Blurred or fringed edges on a flat shape look like a rendering error. Look at every edge at full size: a light halo or a colored fringe along a dark edge on light paper (or the reverse) is a bug, so remove the filter that made it or put the shape on an opaque ground.

---

## 1. Swiss print

Flat color, a grid, big type.

- **Palettes:** print presets 1–8, color fields 9–15, or the brand's colors.
- **Recipe:** flat fills only; `textFit` for display lines; overprint with `mixBlendMode: 'multiply'`.
- **Finish:** grain at most (`--satori-noise(0.08 1px)` on the root).
- **Watch:** no gradients, glows or shadows.

## 2. Constructivist

Diagonals, red and black, bars and circles that push the type.

- **Palettes:** 2, 12, 22, 26, or black and the brand's color.
- **Recipe:** one axis at 15–35° (`transform: 'rotate(-22deg)'` on the type group), heavy condensed type, bars as thick as the stems, one circle. Long shadows on the bars (`--satori-long-shadow: 12px 135deg #0A0A0A`) lift them like cut paper.
- **Watch:** keep it to two inks plus paper.

## 3. Risograph

Two bright inks that don't quite line up, with grain.

- **Palettes:** riso presets 16–19.
- **Recipe:** the big shapes in the color, the type in the ink, overprinted where they cross:
  ```jsx
  <div style={{ background: '#FF48B0', mixBlendMode: 'multiply', filter: '--satori-misregister(3px 30deg #0078BF) --satori-noise(0.18 1px)' }} />
  ```
  Shade with `--satori-halftone(6px 15deg #0078BF)` on a gradient shape.
- **Watch:** misregister one layer, not all; 2–4px. Grain at 0.15–0.25.

## 4. Halftone

Tone made of dots, like newsprint or a screened photograph.

- **Palettes:** any print preset; vintage 22.
- **Recipe:** a radial or linear gradient in black, with `filter: '--satori-halftone(10px 45deg #0A0A0A)'`. Coarse cells (14px and up) read as an image, fine ones (6px and down) as tone. `line` (`--satori-halftone(6px 30deg line #0A0A0A)`) reads as engraving. Two inks: the same shape twice, screened at 15deg and 75deg in two colors, overprinted with `mixBlendMode: 'multiply'`. For a photo, `grayscale(1) contrast(1.3)` before the halftone.
- **Watch:** about 35% grey for separate dots; mid grey joins into a checkerboard.

## 5. Vintage

Warm paper, faded inks, a darker edge, grain, letterpress type. History, heritage, a track record.

- **Palettes:** vintage presets 20–24. Paper is warm here, unlike the other styles.
- **Recipe:** age the root once, so every layer shares it:
  ```jsx
  // root, over the whole card
  filter: 'sepia(0.35) --satori-vignette(0.45 #3a2210) --satori-noise(0.22 1px)'
  // large type
  filter: '--satori-roughen(0.6px 2px) --satori-dilate(0.4px)'
  ```
  A photo or gradient inside: `sepia(0.5) --satori-gradient-map(#2b1d14, #f1e2c2)` before the vignette. A slight `blur(0.4px)` on one far layer softens it like an old print.
- **Watch:** the vignette spans its element's box: put it on the root (or a full-size layer) so it darkens the corners of the card, not of a word. Keep the amount at 0.3–0.6; more is a filter preset. Faded is not muddy: keep the type dark and the contrast high. Serif or grotesk from the period, never a "vintage" display face.

## 6. Soft focus

Depth of field, speed and attention: one thing sharp, the rest falling away.

- **Palettes:** black 25–28, glass 29–31, or the brand's colors.
- **Recipe:** a layer that fades out of focus across the card:
  ```jsx
  filter: '--satori-progressive-blur(18px 90deg)' // sharp on the left, blurred to the right
  ```
  The angle is a `linear-gradient()` angle: 180deg blurs towards the bottom. Or layers at steps of `blur(8px)`, `blur(3px)`, sharp. Motion: `--satori-motion-blur(40px 0deg)` on a copy behind the word at 50% opacity.
- **Watch:** blur only the layer that carries the idea; the name and message stay sharp and in front. A blur reaches 3× its radius past the element, so give the layer room or let the card's edge crop it. Never blur a flat shape just to soften it.

## 7. Glass

A translucent pane over light and color: layers, interfaces, something premium.

- **Palettes:** glass presets 29–31, or two of the brand's colors on black.
- **Recipe:** big soft color fields behind, then a pane with its type on it:
  ```jsx
  // behind: two or three big circles of color, blurred into light
  <div style={{ position: 'absolute', left: 520, top: -120, width: 560, height: 560, borderRadius: 9999, background: '#FF5A36', filter: 'blur(60px)' }} />
  // the pane
  <div style={{
    position: 'absolute', left: 80, top: 150, width: 640, height: 330, borderRadius: 28,
    background: 'rgba(255,255,255,0.10)',
    border: '1px solid rgba(255,255,255,0.35)',
    backdropFilter: 'blur(24px) saturate(1.6)',
  }} />
  ```
  A big letter or shape crossing the pane's edge shows the glass: sharp outside, frosted behind it. Grain on the pane (`--satori-noise(0.06 1px)`) makes it feel like frosted glass, not a gradient. For clear glass that bends what's behind it, fluted glass or frost that grows along the pane, see Glass and soft light in [techniques.md](techniques.md).
- **Watch:** a soft gradient alone isn't glass: at least one piece of glass (a pane, a capsule, a band, fluted strips) must cross the type or the big form and change it. The soft fields are the light; the glass's rim and its type are crisp, the type solid white or black, never translucent. One or two pieces; a stack of cards is a UI mock-up.

## 8. Pixel

A low-resolution bitmap: games, building blocks, resolution.

- **Palettes:** screen presets 32–37, or any print preset.
- **Recipe:** draw the big form smooth, then pixelate it:
  ```jsx
  // a giant letter, or a gradient field, turned into blocks
  filter: '--satori-pixelate(21px)'
  ```
  Blocks of 15–31px read as pixels on a 1200×630 card. The size is rounded to an odd number. Blocks are on the card's grid, so every pixelated element shares one grid.
- **Watch:** pixelate the big form only, never the message; set the message in a classic face, not a pixel font. Edges between a block and the paper show the paper's color mixed in: put the pixelated form on its own flat ground.

## 9. ASCII

The image made of characters: code, terminals, developers, raw data. On a gradient it's the "ASCII gradient" of terminal art.

- **Palettes:** terminal 32–33, dither 34–35, or black and the brand's color.
- **Recipe:** a gradient or a big shape, turned into characters by darkness:
  ```jsx
  // an ASCII gradient field: dark is dense, light is sparse
  <div style={{
    position: 'absolute', inset: 0,
    backgroundImage: 'radial-gradient(circle at 70% 50%, #000 0%, #fff 70%)',
    filter: "--satori-ascii(12px ' .:-=+*#%@' #33FF66)",
  }} />
  ```
  The characters are drawn in the color on transparent, so the paper behind shows between them. The ramp needs tone: a solid black shape comes out as one character (all `@`). For a letter made of characters, fill the letter with a gradient:
  ```jsx
  { fontSize: 760, color: 'transparent', backgroundImage: 'linear-gradient(160deg, #000 20%, #ccc 90%)', backgroundClip: 'text', filter: "--satori-ascii(11px ' .:-=+*#%@' #1B2A6B)" }
  ```
- **Watch:** the characters are drawn in the element's font, so set a monospaced `fontFamily` on the filtered element for the terminal look. The ramp is light to dark; written dense to sparse (`'@%#*+=-:. '`) it's light on dark, for a dark card. Add `color` instead of an ink to keep each cell's color: `--satori-ascii(10px color)`. Cells of 8–14px; smaller turns to texture. Keep real type for the message.

## 10. Dither

One-bit tone: pixels of ink or none, in a Bayer pattern. Reproduction, early screens, print at scale.

- **Palettes:** dither 34–35, handheld 36, or one ink of the brand on paper.
- **Recipe:**
  ```jsx
  // a gradient or photo in grey, dithered into one ink
  filter: '--satori-dither(3px #111111)'
  ```
  2px is fine tone; 4–6px is coarse and graphic. A linear gradient dithered across the sheet makes a field that fades from solid ink to paper. For a photo, `grayscale(1) contrast(1.2)` first.
- **Watch:** for a color card, `--satori-dither(3px color)` keeps its colors and adds the pattern (`color 2` for eight harsh colors). With an ink: ink only where the element is dark; transparent areas count as paper. Like ASCII, it needs tone: a solid shape dithers to solid ink, so give the shape a gradient (a sphere is `radial-gradient(circle at 35% 35%, #fff, #000)`). The result is one color, so put a second ink in flat shapes, not in the dither.

## 11. Glitch

Bands of the image slipped sideways, a split channel: failure, noise, a hack.

- **Palettes:** glitch 37, black 25–27.
- **Recipe:** on the big word or shape only:
  ```jsx
  filter: '--satori-glitch(24px 10px 4) --satori-chromatic-aberration(4px 0deg)'
  ```
  The first length is how far bands move, the second how tall they are, the third a seed: try a few seeds and keep the one where the slips don't cut the word's key letters.
- **Watch:** the bands differ slightly between renderers (they come from noise), so check in the renderer that will serve the card. One glitched element; the name and message stay clean. Chromatic aberration over a light ground leaves dark fringes: use it on a dark field.
