# Spells

A spell is a name that calls up a whole visual system at once: a palette, a grid, a type, a resolution, an era. "C64" says sixteen dusty colors, 8×8 cells, chunky type and a fat border before anything is drawn. Spells are stricter than [styles](styles.md): a style is a surface, a spell is a set of rules, and the rules do the design.

**Cast it on the brief, don't draw the machine.** The spell's rules apply to the brief's own subject: its name, its numbers, its metaphor. A C64 card for a database sets the database's idea in sixteen colors on an 8px grid; it doesn't show a computer, a `READY.` prompt or a joystick unless the brief is about them. A card that depicts the spell's source is a costume.

**Drawn, not chosen.** A spell comes out of the draw as the card's device (see [devices.md](devices.md)), and the collision is the point: look for what's true in it, such as small and fast (handhelds, LCDs, 8-bit machines), precise and systematic (signage, manuals), printed and passed around (zines, receipts, fax), premium and layered (glass), a manifesto (movements). One spell per card. A spell can take one style's technique if its rules allow it (halftone in a vintage manual, dither on a 1-bit screen); never two spells.

**Its rules are strict.** Only the spell's colors (snap everything with `--satori-palette()` when it has a hardware palette), its grid (snap positions and sizes to its cell), its type. One color outside the palette or one smooth gradient in an 8-bit spell breaks it.

**Type.** A spell may bring its own kind of type where its rules name it: a pixel face for an 8-bit machine, a terminal face for a CRT, a sign face for signage. Use the closest free face; the originals are rarely free. Keep the name readable at thumbnail size: a pixel face at 8px cells or more, never tiny.

**Real names.** Some spells name companies, machines or designers. Borrow the language (grid, palette, type, layout), never their logos, marks or products, and never make the card look like it's made by them.

**Fonts named below** come from Google Fonts: fetch with `node <this skill>/scripts/font.mjs "Family" <weights>`. Hardware palettes are the machines' published colors, built into `--satori-palette()`; other colors here are approximations, so check them against a reference you trust or the brand's own.

---

## Machines and screens

### C64
- **Read:** dusty purple-blue on purple-blue, chunky type, a thick screen border.
- **Rules:** `--satori-palette(c64)`, sixteen colors only. An 8px cell grid, 40 columns: on a 1200×630 card, a 960×504 "screen" of 24px cells inside a border. Uppercase.
- **Moves (one or two):** the fat border as a frame in a second palette color; raster bars, horizontal stripes of palette colors; block graphics built from cells; wide pixels (`--satori-pixelate(12px 6px)`) on one image.
- **Type:** Press Start 2P, at cell size or multiples.
- **Trap:** a `READY.` prompt, a blinking cursor, a drawn computer.

### Game Boy
- **Read:** four greens, a tiny screen, soft dither.
- **Rules:** `--satori-palette(game-boy dither 2px)` on everything; four tones, nothing else. A 160×144 proportion for the main panel if there is one.
- **Moves:** dithered gradients between the greens; one big sprite-like form built from blocks.
- **Type:** Press Start 2P or Pixelify Sans.
- **Trap:** a drawn console, a cartridge, D-pad icons.

### ZX Spectrum
- **Read:** pure saturated colors, black ground, rainbow stripes.
- **Rules:** `--satori-palette(zx-spectrum)`. Colors change only per 8×8 cell (attribute clash): each cell is two colors at most.
- **Moves:** the diagonal rainbow stripes in red, yellow, green, cyan; a loading border of thin horizontal stripes.
- **Type:** Press Start 2P.

### DOS and CGA
- **Read:** cyan, magenta, white on black, or the blue text screen.
- **Rules:** `--satori-palette(cga)` for graphics, `--satori-palette(ega)` for text modes. An 80-column character grid.
- **Moves:** box-drawing frames around panels (`═║╔╗`), a blue screen with gray and yellow text, menu bars with one highlighted letter.
- **Type:** VT323 or IBM Plex Mono.

### Teletext
- **Read:** eight colors on black, chunky mosaic blocks, double-height headlines.
- **Rules:** `--satori-palette(teletext)`. A 40×24 grid; colors change at cell boundaries; graphics are 2×3 blocks per cell.
- **Moves:** a page number and clock header line; double-height title; mosaic shapes built from blocks (`--satori-pixelate()` on a smooth shape, then the palette).
- **Type:** VT323, set double height with `transform: scaleY(2)`.

### Mac 1984
- **Read:** one bit, black on white, dither patterns as gray.
- **Rules:** `--satori-palette(mono dither 1px)` for anything with tone; otherwise black and white only. 1px lines, a 72dpi feel.
- **Moves:** gray areas as dither patterns; a striped title bar (six thin lines with a gap for the title); a 1px drop shadow offset down-right.
- **Type:** Silkscreen or Pixelify Sans for UI text; a classic serif for one large word.

### Terminal phosphor
- **Read:** one glowing color on near-black, scanlines.
- **Rules:** one phosphor color (amber `#ffb000` or green `#33ff66`) on `#0b0c0a`; everything in that hue at different brightnesses.
- **Moves:** on the screen element, `--satori-glow(5px 0.9 <phosphor>) --satori-scanlines(3px 0.45)`; a cursor block; columns of figures.
- **Type:** VT323 or IBM Plex Mono.
- **Trap:** green text on black without glow or scanlines reads as a code editor, not a screen.

### Vector display
- **Read:** thin bright lines on black, glowing, no fills.
- **Rules:** strokes only, 2–3px, one or two colors; nothing filled.
- **Moves:** wireframe shapes and outlined type (`WebkitTextStroke`) with `--satori-glow(4px 1.2)`; a perspective grid floor.
- **Type:** a geometric sans, outlined.

### LCD
- **Read:** gray-green panel, dark segments, faint "off" segments behind.
- **Rules:** panel `#c7cdb1`, ink `#1f2419`, unlit segments in ink at 8% opacity.
- **Moves:** seven-segment numerals drawn as shapes (every segment present, lit or unlit); a thin inner shadow at the panel's top edge.
- **Type:** DotGothic16 for small labels.

### Split-flap board
- **Read:** white or yellow letters on black tiles, each tile split by a hairline.
- **Rules:** a grid of equal tiles, one character per tile; tiles `#151515`, letters `#f2f2f2` or `#ffcc00`.
- **Moves:** a 1px dark line across the middle of every tile; one row mid-flip (a tile's top half showing the next letter).
- **Type:** a heavy grotesk, centered in each tile.

### LED ticker
- **Read:** dots of light on black, one hot color.
- **Rules:** a dot grid; text drawn as lit dots, unlit dots faintly visible.
- **Moves:** type made of dots: `backgroundImage: 'radial-gradient(circle, #ff3b30 42%, transparent 48%)'`, `backgroundSize: '9px 9px'`, `backgroundClip: 'text'`, `color: 'transparent'` on heavy type, plus `--satori-glow(3px 0.8)`; the same dots at 10% opacity across the whole panel as the unlit ones.

### PICO-8
- **Read:** a bright, friendly sixteen colors, tiny chunky art.
- **Rules:** `--satori-palette(pico-8)`, a 128×128 proportion for the main panel.
- **Type:** Pixelify Sans or Press Start 2P.

## Interfaces

### System 7
- **Read:** black and white windows with striped title bars, 1px lines, a close box.
- **Rules:** like Mac 1984; windows with 1px black borders and a 1px offset shadow; gray as a 50% dither.
- **Moves:** one window holding the message; a menu bar across the top.

### Windows 95
- **Read:** gray `#c0c0c0` bevels, a navy title bar, a teal desktop.
- **Rules:** surfaces `#c0c0c0`; bevels as two-color borders (light `#ffffff` top-left, dark `#808080` and `#000000` bottom-right); title bar `#000080` to `#1084d0`; desktop `#008080`.
- **Moves:** one dialog with the message and a beveled button; a taskbar strip.
- **Type:** a small bold sans for the title bar, a classic sans for the rest.

### Platinum (Mac OS 8–9)
- **Read:** light gray platinum, soft bevels, thin pinstripe title bars.
- **Rules:** surfaces `#dddddd`, bevels lighter and softer than Windows 95; title bars of fine horizontal pinstripes.

### NeXTSTEP
- **Read:** dark gray, black title bars, beveled edges, a serious workstation.
- **Rules:** surfaces `#aaaaaa`, title bars `#000000` with white type, 2px bevels.

### Aqua (early Mac OS X)
- **Read:** glossy gel buttons like candy, pinstripes, blue `#3d8ef7` and white.
- **Rules:** gel: a vertical gradient light to saturated with a bright highlight in the top half (a second gradient from white at 80% to clear), a darker rim; pinstripe backgrounds (`repeating-linear-gradient` of 1px lines, 2px apart, 3% darker).
- **Moves:** one huge gel capsule holding the name; traffic-light dots.

### Windows XP
- **Read:** a saturated blue title bar, a green start button, rolling green hills and blue sky.
- **Rules:** title bar `#0a246a` to `#3a6ea5` with rounded top corners; start green `#3c8d0d`; generous rounding.

### Frutiger Aero
- **Read:** glass, water, bubbles, sky and grass, bokeh, glossy optimism of 2006–2012.
- **Rules:** sky blues and fresh greens; glossy translucent surfaces with top highlights; soft lens flares.
- **Moves:** a glass pane (see [styles](styles.md) Glass) over a sky-to-grass gradient; bubbles as circles with a white crescent highlight.

### Skeuomorphic iOS
- **Read:** linen, leather, stitching, embossed type, glossy icons.
- **Rules:** textured grounds (fine noise on a warm gray), embossed type (a 1px light shadow below, a dark one above), inner shadows on wells.
- **Moves:** one stitched leather band (a dashed border inset from the edge); one glossy rounded-square icon.

### Metro
- **Read:** flat squares of saturated color, huge light type, no chrome.
- **Rules:** a tile grid with even gaps, one color per tile from a few saturated ones; type light weight, huge, lowercase, cropped off the edge.
- **Type:** Open Sans 300 or Inter Tight 200.

### Material
- **Read:** paper surfaces stacked at elevations, bold primary color, a floating circle.
- **Rules:** flat surfaces with soft shadows that grow with height; one primary and one accent; an 8px grid.
- **Moves:** one floating action circle in the accent; a colored app bar.

### Liquid Glass
- **Read:** clear capsules floating over content, the content bending and brightening through them, bright rims that catch light.
- **Rules:** rich content behind (a photo, big type, color), always; the glass is nearly clear (a white fill of 0–8%, a blur of 1–2px), never frosted white. Capsule and continuous corners, concentric: inner radius = outer radius − padding.
- **Recipe:**
  ```jsx
  <div style={{
    borderRadius: 9999,
    background: 'rgba(255,255,255,0.04)',
    backdropFilter: '--satori-lens(20px) blur(1px) saturate(1.6)',
    border: '1px solid rgba(255,255,255,0.7)',
    boxShadow: 'inset 2px 3px 4px rgba(255,255,255,0.75), inset -2px -3px 6px rgba(0,0,0,0.10), 0 8px 18px rgba(0,0,0,0.10)',
  }} />
  ```
- **Moves:** one capsule crossing a big letter so the letter shows through, brighter; a small cluster of capsules as controls.
- **Trap:** heavy blur and white fill, which is Frutiger Aero's frosted glass, not this. Without something rich behind it, the bend at the rim has nothing to show.

### Neumorphism
- **Read:** soft plastic, shapes pressed out of the same color as the ground.
- **Rules:** one ground color; shapes in the same color with a light shadow top-left and a dark one bottom-right.
- **Trap:** low contrast type: set the message in a strong ink.

### Brutalist web
- **Read:** default browser styles: Times, blue underlined links, gray buttons, raw borders.
- **Rules:** white ground, black Times-like serif, link blue `#0000ee`, visited `#551a8b`; 1–2px black borders; no rounding, no shadows.
- **Type:** a classic serif (Libre Caslon Text, EB Garamond) and a mono.

### Y2K chrome
- **Read:** liquid metal, chrome type, iridescence.
- **Rules:** silver gradients with hard bright bands (`linear-gradient` with sharp stops: dark, white, dark); one iridescent accent.
- **Moves:** chrome type with `backgroundClip: 'text'` and a banded gradient; a star sparkle.

### TUI
- **Read:** panels drawn with box characters, one highlighted row, function keys at the bottom.
- **Rules:** a strict character grid; blue panels with cyan or yellow text (Norton Commander), or monochrome.
- **Type:** IBM Plex Mono or VT323.

## Print and paper

### Xerox zine
- **Read:** photocopied, high contrast, toner speckle, cut and paste.
- **Rules:** black on white or one colored paper; photos through `--satori-threshold(0.5)` or a coarse halftone; slight rotation of pasted pieces.
- **Moves:** type cut out as blocks with white paper behind; `--satori-noise(0.25 1px)` and `--satori-roughen(1px 2px)` on the copy.

### Blueprint
- **Read:** white lines on cyan-blue, technical drawing, dimensions.
- **Rules:** ground `#1d4f91`, lines and type in white at 80–100%; a fine grid; dimension lines with arrows and numbers.
- **Type:** a mono or a technical grotesk, uppercase, spaced.

### Thermal receipt
- **Read:** a narrow white strip, gray thermal print, dotted rules, a barcode.
- **Rules:** one long narrow column; type slightly gray (`#333`) and slightly rough; dotted and dashed rules; totals aligned right.
- **Type:** IBM Plex Mono or VT323.

### Dot-matrix printout
- **Read:** tractor-feed paper with holes, green-bar stripes, dotted type.
- **Rules:** alternating pale green `#dcefdc` and white bands; perforated margins (rows of circles).
- **Type:** VT323 or a mono with `--satori-pixelate(2px)` on large type.

### Letterpress woodtype
- **Read:** huge wooden letters, uneven ink, impression into paper.
- **Rules:** two or three inks; type huge, filling the sheet edge to edge; `--satori-roughen()` and a little `--satori-noise()` on the type.

### Fax
- **Read:** one bit, smeared, a header line with a number and a time.
- **Rules:** `--satori-palette(mono)` after `--satori-pixelate(3px 2px)`; a header line in small mono at the top.

## Movements

### Bauhaus
- **Read:** circle, square, triangle; red, yellow, blue, black; type on diagonals.
- **Rules:** primary colors on off-white; geometric forms large and overlapping; sans type, often lowercase, sometimes vertical.

### De Stijl
- **Read:** black lines on a grid, rectangles of red, yellow, blue.
- **Rules:** only horizontal and vertical; thick black rules; few colored rectangles, most white.

### Memphis
- **Read:** squiggles, terrazzo confetti, clashing pastels and black, 80s.
- **Rules:** pastel grounds, black patterns (zigzag, dots, squiggles), flat shapes at playful angles.

### Polish poster
- **Read:** one painterly surreal image, hand lettering, a bold idea.
- **Rules:** one image idea, very big; few colors; the type integrated into the image.

### Psychedelic 60s
- **Read:** warped lettering filling the space, vibrating complementary colors.
- **Rules:** type bent to fill shapes (`--satori-warp`), complementary pairs at equal value; no white space.

## Systems and signage

### NASA manual (1975)
- **Read:** clean red worm type, generous white, a strict modular grid, technical clarity.
- **Rules:** white, one red `#fc3d21`, black; Helvetica-like grotesk; lots of margin; small captions with figure numbers.
- **Trap:** the worm logo or any NASA mark.

### Subway signage
- **Read:** white type on black bands, colored circles with line letters, arrows.
- **Rules:** black or dark bands, white grotesk type, bullet circles in line colors.

### Airport board
- See Split-flap board, or yellow `#ffd200` type on black with a pictogram.

### Safety card
- **Read:** flat illustrated steps, numbered panels, arrows, calm instruction.
- **Rules:** a grid of numbered panels, a limited palette, simple pictograms, arrows.

### Topographic map
- **Read:** contour lines, elevation tints, a north arrow, a scale bar.
- **Rules:** many thin contour lines around a form; tints from green to brown; tiny labels along the lines (`--satori-text-path`).

## Scenes

### Rave flyer
- **Read:** chrome or neon type, tight sponsor rows, smiley, acid colors on black.
- **Rules:** black ground, one acid color; dense small type in rows; one huge warped headline.

### City pop
- **Read:** 80s Japanese album art: pastel sunset skies, pools, palm silhouettes, clean airbrush gradients.
- **Rules:** pastel gradients, flat silhouettes, clean sans or Japanese type.

### Showa matchbox
- **Read:** tiny printed labels, two or three spot colors, compact Japanese and English type, a central emblem.
- **Rules:** a small framed label composition, spot colors on cream, a border pattern.
