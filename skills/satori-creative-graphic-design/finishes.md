# Finishes

Details that aren't the idea but make the image feel made by hand and printed, not generated. Each value is a subtle starting point: if you notice the effect before the idea, it's too strong. Put each on the layer that needs it, not the whole card (grain is the exception).

## Lens and focus

One at most, and only on a layer with tone (a photo, a gradient, a far layer behind sharp type) or on a card whose style is soft focus or glass. On a flat shape or flat type, blur and fringes read as a rendering error: swap the finish for another.

1. Lens fringe: `--satori-chromatic-aberration(3px)` on the largest type, over a dark field
2. Side fringe: `--satori-chromatic-aberration(5px 0deg)` on one moving element
3. Soft far layer: `blur(1.5px)` on a background layer, the foreground sharp
4. Depth of field: near layer `blur(6px)`, middle `blur(2px)`, far sharp
5. Smear: a copy behind the main word with `--satori-motion-blur(24px 0deg)` at 40% opacity
6. Hand-cut: a color shape rotated 0.5–1.5° off the grid, as if cut out and pasted
29. Lens falloff: `--satori-vignette(0.25)` on the root, so the corners darken a little
30. Focus falloff: `--satori-progressive-blur(6px 180deg)` on one background layer, sharp at the top

## Print

7. Grain: `--satori-noise(0.1 1px)` on the root
8. Grain in the darks: `--satori-noise(0.25 2px)` on one dark shape only
9. Misregistration: `--satori-misregister(3px 30deg <second ink>)` on one layer, so a second plate shows along one side and darkens where it overlaps
10. Overprint: two inks crossing with `mixBlendMode: 'multiply'`, making a third color where they meet
11. Halftone tone: a radial-gradient shape with `--satori-halftone(5px 45deg <ink>)` as shading
12. Ink gain: `--satori-dilate(0.8px)` on large type, so edges swell like ink on paper
13. Melted edge: `blur(2px)` then `--satori-threshold(0.5)` on one shape
14. Stepped tone: a gradient with `--satori-posterize(4)`, for flat printed bands
15. Production marks: crop marks at the corners and one mono line of facts (edition, date, color names) at caption size along an edge
16. Letterpress edge: `--satori-roughen(0.8px 2px)` on large type, so its edges bite into the paper
17. Hand-cut edge: `--satori-roughen(2px 10px)` on one color shape, as if cut with scissors
31. Dithered shade: a gradient shape with `--satori-dither(2px <ink>)` as its shading, instead of a halftone

## Surface and paper

18. Paper tooth: `--satori-noise(0.15 0.8px)` on the color shapes only, so the paper shows through the ink
19. Registration slip: a color shape offset 2–4px from the black that should sit on it
20. Thin ink: one color shape at 90% opacity, so overlaps and the paper breathe through
21. Veil: a plane of the field color at 85% opacity crossing the type, so what's behind it reads as a ghost
22. Line screen: `repeating-linear-gradient` of 1px lines at 8% over one layer
32. Signal slip: `--satori-glitch(6px 3px)` on one small element only, so one line looks slightly torn
23. Type texture: a field of 6px repeated words under the main element at 8% opacity (draw one word once, off the canvas, with an `id`, and tile it with `backgroundImage: 'element(#id)'`)

## Bend and lift

24. Paper bend: `--satori-warp: bulge(0.03)` or `wave(2px 600px)` on the whole type group, barely visible
25. Tilted plane: `--satori-warp: perspective(0deg -8deg)` on one plane
26. Cut-paper lift: `--satori-long-shadow: 6px 135deg <darker field>` on the main word
27. Frosted pane: a plane with `backdropFilter: 'blur(14px)'` and a 10–15% white fill crossing part of the type, so what's behind it blurs
28. Cut-paper planes: `--satori-long-shadow: 8px 135deg <shade of the field>` on two or three color boxes, so they lift off the paper
