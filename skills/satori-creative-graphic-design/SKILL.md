---
name: satori-creative-graphic-design
description: Creative graphic design for images made with Satori, like Open Graph images, social cards and banners: a bold, tasteful typographic design that serves the brief's goal, in the spirit of the best posters, instead of a templated card. Finds the core idea, collides it with a randomly drawn world from another field, reduces it to one big metaphor made of type and simple shapes, chooses a style (Swiss, risograph, vintage, glass, soft focus, pixel, ASCII, dither, glitch and more) and a palette from presets or the brand's colors, constructs the sheet, and polishes it, building with Satori and its extensions (see the satori skill). Use when an image should look designed, when a card looks generic, or when the user asks for something bolder.
---

# Creative graphic design with Satori

This skill is about the design; the [satori](../satori/SKILL.md) skill is the technical reference for Satori, its CSS and its extensions. Read both.

Treat the card as a poster that happens to be 1200×630: one idea, stated as one big metaphor, made of type and a few simple shapes. Work like the typographic poster designers (Müller-Brockmann and the Swiss, Crouwel and the Dutch, Tanaka and the Japanese, the Constructivists, Rand for wit), with pure graphic design: type as the image, scale, layering, contrast, color and wit. Not illustration.

Avoid all of these, even when well made:

- **Illustration card**: a picture of the subject or the borrowed object (a planet, a rocket, a glowing device), however carefully drawn.
- **Template card**: a logo in the top corner, a medium headline, a detail block under it: everything at a middle size, nothing big.
- **Banner card**: the name or one word set whole and tidy across a plain ground, with air above and below and a row of small labels: clean, empty and forgettable, however good the one trick in it.
- **Split card**: a picture on one side and a name, logo and tagline block on the other.
- **Mock-up card**: the borrowed object rebuilt with fake IDs, barcodes, fine print and labels.
- **Costume type**: a themed font (stencil, wood type, pixel, typewriter) standing in for an idea.

Two rules come before taste:

1. **Use the real logo and wordmark.** Use the brand's official mark and wordmark files (from its brand or press page, its press-kit download, or the SVG in its site's header), unchanged: no redrawn approximations, no name typed as a "logo", no stretching or recoloring outside its own variants. If you can't get the file, set the name in plain type and say so.
2. **Serve the brief's goal.** A poster is an ad: it exists to do what the user asked, whether that's to announce, explain, invite or make people curious. A striking image that misses the goal fails, and so does a safe image that meets it: it has to stop someone scrolling.

## Workflow

### 1. Find the core idea

Write down the **goal** (what the image must achieve), the **words** that must appear, the **brand assets** (fetched now), and the subject's **features**: the color and shape it owns, its iconic object, people's impression of it, what it does. Apple is minimalism and one bitten shape; Mastercard is two overlapping circles.

Then write three **core ideas**: the one thought the viewer should leave with, as a short claim with tension, not a feature list. For a password manager, "secure, synced, simple" is a feature list; "forget them all but one" is a core idea. Cross out the most obvious one, and keep the sharpest of the rest.

### 2. Draw

Draw the raw material with the script, never pick it by hand: your own picks are the ones every image gets.

```sh
node <this skill>/scripts/draw.mjs --count 5
```

Each draw is a **world** from [worlds.md](worlds.md) to collide with, a **verb** from [verbs.md](verbs.md), a **form** from [devices.md](devices.md), and three **finishes** from [finishes.md](finishes.md) for the polish round. Colors and styles aren't drawn: you choose them in step 3, for the brief. Keep a part if you can connect it, even loosely; redraw only a part that really can't fit (`--part world --count 1`). Write down every draw.

### 3. Collide into one metaphor

Creativity is collision: the subject and a world that doesn't belong with it. For each draw, ask *what is the core idea, as a metaphor from this world?* The world lends a metaphor, never a drawing. Then state that metaphor with the fewest, simplest shapes, at the scale of the whole sheet.

- A password manager, "forget them all but one" × pinned insects: a field of hundreds of tiny grey dashes, and one long pin (a line and a dot) through the single word ONE.
- A time tracker, "every minute counts" × hourglasses: two triangles meeting at a point, the top one made of the word MINUTES repeated, thinning to a single line of type in the bottom one.

Write one sentence for each: *core idea × world, by verb, as form: the metaphor*. Keep the one that is most surprising and still makes the core idea click at once.

- **The canvas is the metaphor.** Divide, fill, cut or tilt the whole sheet so that the sheet itself is the idea: a field, a wall, a horizon, a gap, a weight. Don't place a small picture on a background.
- **Simple shapes only.** Circle, square, triangle, bar, line, arc, wedge: flat, exact, big. A shape stands for a thing through its position, scale, color and the words next to it, never through detail. Simple isn't crude: crude is small, timid and approximate; simple is large, exact and deliberate.
- **The message is the material.** Build the shapes out of the brief's own words where you can (a shape filled with a repeated word, a line that is a sentence), so seeing and reading happen together.

Then **choose a style and a palette** for it, and add them to the sentence (*…, in style and palette*):

- **Style** from [styles.md](styles.md): the surface the metaphor is made in (Swiss print, Constructivist, risograph, halftone, vintage, soft focus, glass, pixel, ASCII, dither, glitch). Choose by what the subject's world would be printed or shown on and what the core idea means by its texture; Swiss print when nothing fits better. One style per card.
- **Palette** from the brand's own colors when it has them, otherwise a preset from [palettes.md](palettes.md) that suits the style and the metaphor. Write one line on why.

### 4. Reduce and construct

**Reduce the idea**, like Rand: make one form do two jobs, and cut every element that serves another idea. Rand's IBM rebus (an eye, a bee, an M), the arrow in the negative space of FedEx, Glaser's I♥NY.

- **Fuse.** Find the one form that reads as both the subject and the world: a letter of the name that is also the shape, the logo doing the shape's job, the space between two words making a third thing. This double reading is the wit.
- **Let the viewer finish it.** Show enough for the idea to click, not enough to explain it.
- **One idea, built in layers.** Reduce the *idea* to one; don't reduce the *sheet* to one word on white. The posters worth copying are dense: three to five layers that cross and act on each other.
  1. **Display:** the giant type or form, cropped by two or more edges.
  2. **Counter-layer**, acting on the display: the same word or a second one overprinted in a second ink and offset; highlighter bars striking through words; a cut that splits letters and slides the halves; letters broken into fragments on a grid; a word turned 90° crossing it.
  3. **Text:** real information (the name, the domain, dates, a list of what's offered, a sentence) in small type set *into* the shapes: up a stem, inside a counter, as a justified column flush against a letter's edge, as a long list down the bleed. Dense enough to read as texture from across the room and as content up close.
  4. **Tone or image** (optional): a halftone or dithered photo, a gradient sphere, a field of a repeated word.
  
  Each layer must serve the one idea. A single clean word on paper is a logo, not a poster.

**Construct** the sheet, like the Constructivists (Rodchenko, El Lissitzky, the Stenberg brothers):

- **An axis.** One strong diagonal (10–35°) or a hard vertical that the main type rides; everything else on it or square to it. Nothing centered by default.
- **Planes that overlap.** Type, bars and color fields in layers that cross, with overprint or a cut where they meet.
- **Geometry as structure.** Bars, circles, wedges and rules that hold, cut, point at or connect the type.
- **Balance through contrast.** Huge against tiny, heavy against hairline, dense text blocks against the big forms.

**Scale and proportion.** The measured habits of the posters worth copying:

- **The big form takes 60% of the sheet or more**: one word, numeral, letter or shape, **cropped by at least two edges** or set edge to edge. It never sits whole inside the margins with air above and below: that's a banner.
- **Two sizes, not five.** Display type (capitals 220px and up on a 630px card, or fit to the measure) and text (12–18px), at least 10:1 apart. Text comes in blocks and columns, not single labels. No medium headline in between: that's what makes a card look like a template.
- **Margins are 0 or 4–6% of the width** (48–72px on 1200), the same all round. Type bleeds off an edge or sits on the margin; it never floats at an arbitrary distance.
- **Pin type to the edges and the grid**: flush to a margin, a column line or the axis. Every small element shares a line with something else.
- **Full, or empty on purpose, never in between.** Most of the best posters are full: type crossing type, edge to edge. If you leave empty space, make it one connected area that is part of the idea (a sky, a silence). A band of white above and below the type is neither.
- **Information inside the image, never in a header or footer row.** The name, the domain, dates and lists are set into the construction: along the axis, up a stem, in a counter, in a column against a letter, turned 90° along an edge. A row of three labels across the top or bottom is what turns a poster into a web card. The name and the domain must still be findable in two seconds.
- **Measure shapes from the type**: rules as thick as the stems of the type next to them, a circle as wide as the cap height or the word, bars as tall as the x-height.

**Type.** A classic face from [fonts.md](fonts.md), at most two families, never a themed one: the shapes carry the world, not the font. The taste is in the setting:

- Tight but not touching (−0.02 to −0.04em at display sizes), line height 0.85–0.92 for stacked lines, kerning checked at display size.
- **Set each display line to the measure** (`textFit: 'grow per-line-all'`), so the stack is flush on both sides and short words get huge.
- **Width by word count**: long words in a heavy condensed face, one or two short words in a wide one.
- **Weights at the extremes**: the heaviest for display against regular or light text. One serif line inside heavy grotesk is a good second voice.
- **Break a word only at a syllable, in reading order** (DE / SIGN, not DES / IGN), and only if it still reads in under a second at 300px wide. If it doesn't, don't break it.
- **Repeat with one change**: 5–9 copies of a word with one thing stepping (weight, size, offset, color, crop), and one copy complete and sharp to anchor it.

Fetch fonts with `node <this skill>/scripts/font.mjs "Inter Tight" 400 900`, which writes them to `./fonts` and prints Satori's `fonts` entries.

**Color: paper, ink and one color.** The chosen palette gives a paper, an ink (black or a dark color) for the type, one strong color for the big shapes, and sometimes a spark. See [palettes.md](palettes.md).

- **Chosen, not random:** the brand's own colors first, when it has them; otherwise a preset that suits the style and the metaphor. Shift a value to fit, keeping its strength.
- **Proportions:** the dominant color 50–65% of the sheet, the ink 10–35%, a spark of a second color 3% or less (one word, one dot). Never two strong colors at equal area.
- **Ink prints on top**: color sits behind the type as a field or a highlight. Where colors cross, overprint (`mixBlendMode: 'multiply'`) so two make a third.
- **Tone on tone** is the other strong option: one hue, its tint and its shade, with the type in a tint or shade of the field.
- **Effects only where the style puts them.** In Swiss and Constructivist styles, color is a flat shape with crisp edges: no gradients, glows or vignettes. Other styles use gradients, blur, glass or a vignette as their material ([styles.md](styles.md)), on the big form or the root as their recipe says, never on the name or the message. A light color on a light ground is for big shapes only, never type.

**Logo.** The official file, on a line the composition already has (a margin, a baseline, the axis), upright, with clear space at least the height of its mark; part of the composition, not a header in the top-left corner. If there's no official lockup for a product, use the company's official wordmark unchanged and set the product name beside it in the brand's typeface, matching the wordmark's cap height and baseline; never retype the company name. When the mark stands in for a letter, scale it to the cap height and stand it on the baseline.

**Crop decisively.** When an edge or a wall cuts type, cut deep (a quarter of a letter or more) so it's clearly intended, or keep a clear gap. Never let an edge just nick or kiss a letter: near-misses read as a rendering bug.

### 5. Make, look, iterate, polish

Read the [satori](../satori/SKILL.md) skill and its [extensions](../satori/extensions.md) for how Satori works, then [techniques.md](techniques.md) for how to make the devices; open Satori's README or spec only when a render fails.

Build the best one or two ideas roughly, render to PNG and **look at it**; never judge from the code. Keep one and improve it in up to three rounds, each making the metaphor stronger. One round goes twice as far: bigger, more cropped, one more layer acting on the big form, the information pulled into the shapes. Most first drafts are too timid and too empty.

The last round is **polish**: apply the three drawn finishes, each to the layer it suits (swap one if it fights the idea or the style: a lens blur on a pixel card, say). Grain, a registration slip, a hand-cut angle, an overprint, a slight bend, a soft fringe: details that make the image feel printed and made by hand rather than generated. Keep each subtle, felt before it's seen, and check at full size.

**Check the edges** at full size, cropped: a flat shape or type with a soft, blurred or halo edge, or a light or colored fringe where a dark shape meets light paper, looks like a rendering error. Unless the style softens that edge on purpose, remove the filter that made it, or put the filtered shape on an opaque ground of its own.

**Look with your eyes, not only scripts.** Read the 600px PNG with the same tool you read text files with; it returns the image. Judge taste from the picture: scripts can measure an edge or a color share, not whether it's good. Only if the tool really returns no image, check the parts that matter with a script (colors along an edge, the share of each color, text outside the canvas), and say so in the handover.

Work lean, since every step re-reads everything before it: about 25 tool calls; check at 600px wide (the size feeds show), full size once at the end; render and downscale in one command; compare roughs side by side in one image; edit one `card.tsx`.

Before handing over, answer yes or no, and fix anything that's no:

1. Does it achieve the brief's goal, and would someone scrolling past stop at it?
2. **Stranger test:** described in one sentence by a stranger, without your notes, does it state the metaphor and what's being offered?
3. Is it one big metaphor, with the sheet itself as the idea?
4. Is everything drawn made of simple, exact shapes, with no illustration or mock-up?
5. **Board test:** pinned among the best typographic posters (Swiss, Japanese, Dutch), would it hold its own, or look like a web banner? Is there one form that means two things, built in three or more layers that act on each other?
6. **Construction:** a strong axis, overlapping planes, balance through contrast, nothing centered by default?
7. Is the type a classic face, at most two families, set with care: display and text at least 10:1 apart, text in blocks set into the shapes, display lines to the measure, any broken word still readable at a glance?
8. **Proportion:** does the big form take 60% or more and get cropped by two edges, is the sheet full (or empty as part of the idea), is there no header or footer row, and is every element pinned to an edge or a line?
9. Is the palette the brand's colors or a preset chosen for the style, with the dominant color at 50–65%, any spark tiny, and all type readable? Is the style's effect on the big form only, with the name and message sharp?
10. **Edges:** at full size, is every flat edge crisp, with no halo, blur or fringe the style didn't ask for?
11. Are the logo and wordmark the official files (no retyped company name), upright, on a line of the composition, and not in a header corner? Is every crop decisive, with no near-misses?
12. Are the three finishes applied, subtle, and checked at full size, and did you look at the final PNG yourself? If you can't view images, say so in the handover.

Hand it over with the core idea, the metaphor sentence, the draws, the style and palette (and why), the fonts, the finishes, and the techniques used.
