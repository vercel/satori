---
name: satori-creative-graphic-design
description: Creative graphic design for images made with Satori, like Open Graph images, social cards and banners: a bold, tasteful typographic design that serves the brief's goal, in the spirit of the best posters, instead of a templated card. Finds the core idea, draws a random device (a form, or a named visual system such as C64, Aqua, blueprint or Bauhaus) and worlds to collide it with, reduces it to one big metaphor made of type and simple shapes, picks a style and palette (or takes the spell's), builds it with Satori and its extensions (see the satori skill), and polishes it. Use when an image should look designed, when a card looks generic, or when the user asks for something bolder.
---

# Creative graphic design with Satori

This skill is about the design; the [satori](../satori/SKILL.md) skill is the technical reference for Satori, its CSS and its extensions. Read both.

Treat the card as a poster that happens to be 1200×630: one idea, stated as one big metaphor, made of type and a few simple shapes. Work like the typographic poster designers (Müller-Brockmann and the Swiss, Crouwel and the Dutch, Tanaka and the Japanese, the Constructivists, Rand for wit): type as the image, scale, layering, contrast, color and wit. Not illustration.

Avoid these, even when well made:

- **Illustration or mock-up**: a picture of the subject or the borrowed object, or the object rebuilt with fake labels, IDs and fine print.
- **Template or banner**: a logo in a corner, a medium headline and a detail block, or one tidy word across a plain ground with a row of labels: everything at a middle size, nothing at stake.
- **Split card**: a picture on one side, a name and tagline block on the other.
- **Costume type**: a themed font standing in for an idea (a spell that names its type is the exception).

Two rules come before taste:

1. **Use the real logo and wordmark**, from the brand's press page or the SVG in its site's header, unchanged: no redrawn approximations, no name typed as a "logo", no recoloring outside its own variants. If you can't get the file, set the name in plain type and say so.
2. **Serve the brief's goal.** A poster is an ad: it has to do what the user asked (announce, explain, invite, intrigue) and stop someone scrolling. Striking but off-goal fails; on-goal but safe fails too.

## Workflow

### 1. Find the core idea

Write down the **goal**, the **words** that must appear, the **brand assets** (fetched now), and the subject's **features**: the color and shape it owns, its iconic object, people's impression of it, what it does.

Then write three **core ideas**: the one thought the viewer should leave with, as a short claim with tension, not a feature list. For a password manager, "secure, synced, simple" is a feature list; "forget them all but one" is a core idea. Cross out the most obvious one, and keep the sharpest of the rest.

### 2. Draw

Draw the raw material with the script, never by hand: your own picks are the ones every image gets.

```sh
node <this skill>/scripts/draw.mjs
```

It draws **one device** from [devices.md](devices.md), **three worlds** from [worlds.md](worlds.md), **three verbs** from [verbs.md](verbs.md), and **three finishes** from [finishes.md](finishes.md) for the polish round.

**The device is the commitment: build it.** It is either a **form** (a way to arrange the sheet or treat the letters) or a **spell** (a named visual system with strict rules, in [spells.md](spells.md)). It decides the composition, so cards don't all come out as the same giant word. An odd device for the subject (a Game Boy for a bank, a sequence of frames for a portfolio) is the point: find what's true in it. Redraw it (`--part device`) only if it truly can't carry the core idea, and say why. The worlds and verbs are options: use whichever makes the strongest metaphor. Write the draw down.

### 3. Collide into one metaphor

Creativity is collision: the subject and a world that doesn't belong with it. Ask *what is the core idea, as a metaphor from this world, made with this device?* The world lends a metaphor, never a drawing.

- A password manager, "forget them all but one" × pinned insects: a field of hundreds of tiny grey dashes, and one long pin (a line and a dot) through the single word ONE.
- A time tracker, "every minute counts" × hourglasses: two triangles meeting at a point, the top one made of the word MINUTES repeated, thinning to a single line of type in the bottom one.

Write a sentence for each world: *core idea × world, by verb, as device: the metaphor*. Keep the one that is most surprising and still makes the core idea click at once.

- **The sheet is the metaphor.** Divide, fill, cut or tilt the whole sheet so it is the idea: a field, a wall, a horizon, a gap, a weight. Don't place a small picture on a background.
- **Simple forms, made of the message.** Hard things are flat, exact, big shapes (bar, circle, triangle, line, wedge); soft things (cloud, fog, light, water, smoke, speed) are blur, gradients and glass, never outlines or clusters of circles. Either way they stand for things through position, scale and color, never detail. Build them from the brief's own words where you can (a shape filled with a repeated word, a line that is a sentence).
- **Fuse.** Find the form that reads as both the subject and the world: a letter that is also the shape, the logo doing the shape's job, the space between two words making a third thing. Show enough for it to click, not enough to explain it.

Then the surface:

- **A spell is the style.** Follow its entry in [spells.md](spells.md): its palette, grid and type. Cast it on the brief's own content; never draw the machine or the product it comes from.
- **Otherwise choose a style** from [styles.md](styles.md) by the material of the metaphor: air, light, water and depth are glass or soft focus; print and systems are flat. Flat isn't the default.
- **Palette**: the brand's colors when it has them, otherwise a preset from [palettes.md](palettes.md) that suits the style and the metaphor; a spell with a hardware palette keeps its own. Write one line on why.

### 4. Construct

**The device is the composition**; [techniques.md](techniques.md) says how to make it. Around it, the craft of the posters worth copying:

- **One thing dominates**, at the scale of the sheet, and everything else is small. No medium headline in between: that's what makes a template.
- **One idea, in layers.** Three to five layers that act on each other: the dominant form; a counter-layer that overprints, cuts, strikes or crosses it; real information (the name, the domain, a sentence, a list) set *into* the shapes; optionally tone (a halftone, a gradient, a field of a repeated word). A single clean word on paper is a logo, not a poster.
- **Structure.** Margins 0 or 4–6% of the width, the same all round. An axis (a diagonal or a hard vertical) if the device doesn't bring its own. Every element pinned to an edge, a column or the axis; nothing centered by default. Information sits inside the construction, never in a header or footer row.
- **Legible at feed size.** Cards are seen 500–600px wide. The name, the claim and the domain are at least 28px on the 1200px card; smaller text is texture and carries nothing the viewer needs.
- **Crop letters, not words.** An edge or a wall cuts a letter deep (a quarter or more) or leaves a clear gap; never a near-miss. A cropped word still reads at 600px.
- **Overlaps are deliberate.** Where forms cross, one clearly acts on the other (overprint, knockout, a cut). Type never tangles with a mark or another word by accident.

**Type.** A classic face from [fonts.md](fonts.md) (or the spell's), at most two families, in sentence case: capitals only for one short label, never for lines of text or a set of small labels. Tight display setting (−0.02 to −0.04em, line height 0.85–0.92 for stacks), display lines to the measure (`textFit: 'grow per-line-all'`), weights at the extremes, long words condensed and short words wide. Break a word only at a syllable, and only if it still reads at a glance.

Fetch fonts with `node <this skill>/scripts/font.mjs "Inter Tight" 400 900`, which writes them to `./fonts` and prints Satori's `fonts` entries.

**Color.** A paper, an ink, one strong color, sometimes a spark (see [palettes.md](palettes.md)). The dominant color takes 50–65% of the sheet, a spark 3% or less; never two strong colors at equal area. Ink prints on top; where colors cross, overprint (`mixBlendMode: 'multiply'`). Effects (gradients, blur, glow, glass) only where the style or spell puts them, never on the name or the message.

**Logo.** The official file, upright, on a line the composition already has, with clear space at least the height of its mark; never a header in the top-left corner. With no official lockup for a product, use the company's wordmark unchanged and set the product name beside it in the brand's typeface, matching cap height and baseline.

### 5. Make, look, polish

Read the [satori](../satori/SKILL.md) skill and its [extensions](../satori/extensions.md) for how Satori works; open Satori's README or spec only when a render fails.

Build the idea roughly, render to PNG and **look at it** at 600px wide: read the PNG with the same tool you read files with. Judge from the picture, never from the code. Improve it in up to three rounds, each making the metaphor stronger; one round goes twice as far (bigger, one more layer acting on the dominant form, the information pulled into the shapes). Most first drafts are too timid.

The last round is **polish**: apply the three drawn finishes, each on the layer it suits (swap one that fights the idea or the style). Keep each subtle, felt before it's seen.

Work lean, since every step re-reads everything before it: about 25 tool calls; render and downscale in one command; edit one `card.tsx`.

Before handing over, look at the final PNG at 600px and at full size, and fix anything that's no:

1. Does it serve the goal, and would someone scrolling past stop at it?
2. Would a stranger describe it in one sentence as the metaphor, and say what's offered?
3. Is the drawn device built, as the composition, with the sheet as the idea and no illustration or mock-up?
4. At 600px, do the name, the claim and the domain read, and does every cropped word still read?
5. Is every edge crisp and every overlap deliberate, with no halo, fringe or near-miss the style didn't ask for?
6. Is the logo the official file, on a line of the composition?
7. Are the finishes applied and subtle?

Hand it over, in the user's language, with the core idea, the metaphor sentence, the draw, the style or spell and palette (and why), and the fonts.
