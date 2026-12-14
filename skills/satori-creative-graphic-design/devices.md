# Devices

How the image is made. A device is either a **form**, a way to arrange the image or treat the letters, with its technique in brackets (see [techniques.md](techniques.md)), or a **spell**, a named visual system with strict rules: a palette, a grid, a type, an era. A spell's rules, moves and recipe are in [spells.md](spells.md); read its entry before building.

## Scale and crop

1. Larger than the canvas (size, crop)
2. One letter fills the canvas (size, crop)
3. A letter's counter as a window (size, layering)
4. Cropped on all four sides (size, crop)
5. Giant and tiny, nothing between (scale contrast)
6. Numeral as landscape (size, crop)
7. A detail of a glyph enlarged (size, crop)
8. Tiny in a vast field (space)
9. Stepped sizes of one word (repetition)
10. Every line set to the measure (text fit)

## Arrangement

11. Scattered letters (absolute positions)
12. Letters pushed to the corners (absolute positions)
13. Stacked, one word per line (line height)
14. Staircase (offsets)
15. Broken at a syllable, still readable (manual breaks)
16. Rows in alternate directions (text path)
17. Vertical along an edge (writing mode)
18. Border as content (text path: inset, corners avoid)
19. Concentric rings (text path)
20. Spiral (text path)
21. On a curve (text path)
22. One strong diagonal (rotation)
23. Radiating lines (text path, rotation)
24. Grid with one break (layout)
25. Columns at different speeds (layout)
26. Word as pattern (repetition)
27. Interlocking words (absolute positions)
28. Text packed into a shape (line widths)
29. Colliding lines (negative line height)
30. Hanging from the top (rotation, origin)

## Treatment of letters

31. Depth of field (blur)
32. Motion smear (motion blur)
33. Dissolve by degree (halftone)
34. Halftone screen (halftone)
35. Threshold (threshold)
36. Posterized (posterize)
37. Duotone (gradient map)
38. Grain (noise)
39. Misregistration (misregister)
40. Lens fringe (chromatic aberration)
41. Extruded (long shadow)
42. Long trail (long shadow, fade)
43. Layered extrusion (long shadow)
44. Outline and fill (text stroke)
45. Knockout (masks, background clip, element())
46. Half visible (clip, overflow)
47. Erased parts (masks)
48. Eroded, swollen or rough-cut (erode, dilate, roughen)
49. Reflection (transform, mask)
50. Echo (repetition, opacity)
51. Overprint (mix-blend-mode)
52. A letter replaced by a shape (SVG)
53. Bent (warp: arc)
54. Arched (warp: arch)
55. Swollen or pinched (warp: bulge)
56. Waving (warp: wave)
57. Twisted (warp: twist)
58. Tilted into depth (warp: perspective)
59. Stretched (transform: scale)
60. A different treatment per word (per-word filters)

## Structure

61. Word as architecture (warp, long shadow)
62. Table as image (layout, rules)
63. One treatment per stage (layout, filters)
64. Timeline (absolute positions)
65. Bars of type (size from data)
66. Map of type (absolute positions)
67. Diagram (SVG paths)
68. One shape cut out of the field (layout, clipPath)
69. Seal (text path)
70. Inventory (layout)
71. Index with one entry marked (layout)
72. Notation: marks on lines (SVG)
73. Specimen of one letterform (size, rules)
74. Sliced image (overflow, filters)
75. Sequence of frames (repetition)
76. Before and after (layout)
77. Fragments, some displaced (overflow, offsets)
78. Numbered instructions (layout)
79. Ruler and ticks (SVG, rules)
80. One unique mark against strict type (SVG)

## Space

81. Vast empty field (space)
82. Broken symmetry (layout)
83. Heavy corner (layout)
84. Horizon line (rules)
85. Frame within the frame, broken (borders)
86. Near and far layers (size, blur)
87. Figure and ground (spacing, color)
88. Split field (layout, color)
89. Full bleed, no margins (crop)
90. Centered and still (space)
91. Mostly off the edge (crop)
92. Receding frames (borders, size)
93. Tilted world (rotation)
94. Columns of air (layout)
95. Ground line (layout)
96. Ceiling (layout)
97. Vanishing point (size, position)
98. Spotlight (gradients)
99. Margin as stage (layout)
100. Overflow in every direction (crop)

## Print and construction

101. Constructivist kit: a red circle 25–45% of the short side, cut by the edge, one diagonal at 30–40°, a line of type turned 90° along an edge (shapes, rotation)
102. Repeated 5–9 times, one thing stepping, one copy complete (repetition)
103. Weight cascade: the same word from the lightest weight to the heaviest (repetition)
104. Text around the outline of a letter (text path: outline)
105. Tilted label strips: bars of type turned 2–8° across the sheet (rotation)
106. Pattern field: a coarse pattern of a word or shape where there'd be empty space (element(), gradients)
107. Construction left visible: the grid, circles and guides that built the type, in hairlines (SVG, rules)
108. Leader lines: callouts from a detail of the big form to small notes (SVG, absolute positions)
109. Text column against a letter: a justified block of small text flush against the big letter's edge (layout, text fit)
110. Tone on tone: one hue, its tint and its shade, type included (color)
111. Cut-paper planes (long shadow on boxes)
112. Frosted pane over the type (backdrop filter)
113. Word as a window: a big word masking an image or pattern (element() as a mask)
114. Serif against grotesk: one line in a serif inside heavy grotesk (type)

## Screens and lenses

115. A big letter made of characters: a gradient-filled letter turned to ASCII (ascii)
116. ASCII gradient field: the sheet as a field of characters, dense where it's dark (ascii)
117. Blown-up bitmap: one form pixelated to blocks as big as the type's stems (pixelate)
118. Dithered sphere or horizon: a gradient shape in one-bit dots (dither)
119. Fade from solid to paper: a dithered gradient across the whole sheet (dither)
120. Focus falloff: one word sharp at one end, blurring away along the line (progressive blur)
121. Slipped signal: the big word cut into bands, some slid sideways (glitch)

## Layers that act on the type

122. Struck through: highlighter bars of a second ink across some words of a huge stack (boxes, multiply)
123. Split and slid: the big word cut along a line, one half shifted (overflow: hidden, two copies)
124. Fragments on a grid: letters broken into pieces placed on a loose grid, still readable (clip-path)
125. Two words overprinted: a second word in a second ink across the first, both huge (multiply)
126. Text up the stems: small lines set vertically inside the strokes of a giant letter (writing mode)
127. Filled counters: small text set inside the counters of the big letters (absolute positions, text path)
128. Image inside the type: a photo or halftone visible only through the letters (element() mask, background-clip)
129. Huge numeral behind dense text: a long list or paragraph laid over a giant cropped number (layout)

## Glass and light

130. Glass pane over light: a frosted plane over big soft color fields, with a form crossing its edge (backdrop filter, blur)
131. Lens over the word: a clear capsule across a giant word, the letters bending at its rim (lens)
132. Magnifier: a round clear lens over part of the type, the letters swelling inside it (lens)
133. Fluted glass: a panel of narrow reeded strips over the type, each strip repeating its own slice (lens, backdrop blur)
134. Frost that grows: a pane clear at one end and frosted at the other, laid over the type (progressive blur as backdrop filter)
135. Frosted band: a band of frost across the type, the word sharp above and below, a soft ghost inside (backdrop blur)
136. Prism edge: a clear slab whose rim splits what's behind it into color fringes (lens, chromatic aberration as backdrop filter)
137. Light through frost: a bright word behind a frosted pane, its light bleeding through (glow, backdrop blur)
138. Glass letters: the big word as clear glass over a field, the field shifted and brightened inside the letters, with a bright rim (element() mask)

## Spells: machines and screens

139. C64: dusty purple-blue on purple-blue, chunky type, a thick screen border (spell)
140. Game Boy: four greens, a tiny screen, soft dither (spell)
141. ZX Spectrum: pure saturated colors, black ground, rainbow stripes (spell)
142. DOS and CGA: cyan, magenta, white on black, or the blue text screen (spell)
143. Teletext: eight colors on black, chunky mosaic blocks, double-height headlines (spell)
144. Mac 1984: one bit, black on white, dither patterns as gray (spell)
145. Terminal phosphor: one glowing color on near-black, scanlines (spell)
146. Vector display: thin bright lines on black, glowing, no fills (spell)
147. LCD: gray-green panel, dark segments, faint "off" segments behind (spell)
148. Split-flap board: white or yellow letters on black tiles, each tile split by a hairline (spell)
149. LED ticker: dots of light on black, one hot color (spell)
150. PICO-8: a bright, friendly sixteen colors, tiny chunky art (spell)

## Spells: interfaces

151. System 7: black and white windows with striped title bars, 1px lines, a close box (spell)
152. Windows 95: gray `#c0c0c0` bevels, a navy title bar, a teal desktop (spell)
153. Platinum (Mac OS 8–9): light gray platinum, soft bevels, thin pinstripe title bars (spell)
154. NeXTSTEP: dark gray, black title bars, beveled edges, a serious workstation (spell)
155. Aqua (early Mac OS X): glossy gel buttons like candy, pinstripes, blue `#3d8ef7` and white (spell)
156. Windows XP: a saturated blue title bar, a green start button, rolling green hills and blue sky (spell)
157. Frutiger Aero: glass, water, bubbles, sky and grass, bokeh, glossy optimism of 2006–2012 (spell)
158. Skeuomorphic iOS: linen, leather, stitching, embossed type, glossy icons (spell)
159. Metro: flat squares of saturated color, huge light type, no chrome (spell)
160. Material: paper surfaces stacked at elevations, bold primary color, a floating circle (spell)
161. Liquid Glass: clear capsules floating over content, the content bending and brightening through them, bright rims that catch light (spell)
162. Neumorphism: soft plastic, shapes pressed out of the same color as the ground (spell)
163. Brutalist web: default browser styles: Times, blue underlined links, gray buttons, raw borders (spell)
164. Y2K chrome: liquid metal, chrome type, iridescence (spell)
165. TUI: panels drawn with box characters, one highlighted row, function keys at the bottom (spell)

## Spells: print and paper

166. Xerox zine: photocopied, high contrast, toner speckle, cut and paste (spell)
167. Blueprint: white lines on cyan-blue, technical drawing, dimensions (spell)
168. Thermal receipt: a narrow white strip, gray thermal print, dotted rules, a barcode (spell)
169. Dot-matrix printout: tractor-feed paper with holes, green-bar stripes, dotted type (spell)
170. Letterpress woodtype: huge wooden letters, uneven ink, impression into paper (spell)
171. Fax: one bit, smeared, a header line with a number and a time (spell)

## Spells: movements

172. Bauhaus: circle, square, triangle; red, yellow, blue, black; type on diagonals (spell)
173. De Stijl: black lines on a grid, rectangles of red, yellow, blue (spell)
174. Memphis: squiggles, terrazzo confetti, clashing pastels and black, 80s (spell)
175. Polish poster: one painterly surreal image, hand lettering, a bold idea (spell)
176. Psychedelic 60s: warped lettering filling the space, vibrating complementary colors (spell)

## Spells: systems and signage

177. NASA manual (1975): clean red worm type, generous white, a strict modular grid, technical clarity (spell)
178. Subway signage: white type on black bands, colored circles with line letters, arrows (spell)
179. Safety card: flat illustrated steps, numbered panels, arrows, calm instruction (spell)
180. Topographic map: contour lines, elevation tints, a north arrow, a scale bar (spell)

## Spells: scenes

181. Rave flyer: chrome or neon type, tight sponsor rows, smiley, acid colors on black (spell)
182. City pop: 80s Japanese album art: pastel sunset skies, pools, palm silhouettes, clean airbrush gradients (spell)
183. Showa matchbox: tiny printed labels, two or three spot colors, compact Japanese and English type, a central emblem (spell)
