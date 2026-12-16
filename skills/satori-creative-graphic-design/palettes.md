# Palettes

Choose the colors; don't draw them at random. Start from the **brand's own colors** when it has them, otherwise from a **preset** below that suits the style ([styles.md](styles.md)) and the metaphor. Write down which one you chose and why in one line.

Each palette has a **paper** (the ground), an **ink** for the type, a **color** for the big shapes, and sometimes a **spark**.

## Choosing

1. **Brand first.** If the brand owns a color (from its site's CSS, its brand page or its logo), build the palette from it: the brand color as the color or the paper, and black or white as the ink. Add a spark only if the brand has a second color or the idea needs one. A brand that's black and white (many developer tools) takes any preset; its monochrome logo works on every ground.
2. **Then the style.** Each style in [styles.md](styles.md) names the presets that suit it. Vintage needs warm paper; glass needs a dark or saturated ground with light behind it; dither and ASCII need two inks with strong contrast.
3. **Then the metaphor.** If the world lends a color (a warning sign is yellow and black, a blueprint is blue and white), use it if it fits the brand.
4. **Then check:** the ink reads on the paper at caption size (contrast 4.5:1 or more), and no two strong colors take equal area.

Shift a value to suit the subject, but keep its strength.

## Rules for any palette

- **Proportions:** the dominant color (the color, or the paper on a color ground) takes 50–65% of the sheet; the ink 10–35%; the spark 3% or less: one word, a dot, a rule. Two strong colors at equal area fight.
- **Ink on top.** Color sits behind as a field or highlight; where the type crosses color, it stays the ink. Where two colors cross, overprint with `mixBlendMode: 'multiply'` to make a third.
- **Tone on tone** works with any palette: one hue at full strength with its tint and its shade, and the type in a tint or shade of its field.
- A light color (yellow, a tint) on a light ground is for big shapes only, never type.
- Neon (acid lime, electric pink) only as a spark, except in the screen and glitch styles.

## Presets

### Print: paper, black and one ink

For Swiss, Constructivist, risograph and halftone styles.

1. Signal orange: paper #FFFFFF, ink #0A0A0A, color #F04C00
2. Constructivist red: paper #F4F2EE, ink #0A0A0A, color #E81820
3. Ultramarine: paper #FFFFFF, ink #0A0A0A, color #1E2BC8, spark #F04C00
4. Process magenta: paper #FFFFFF, ink #0A0A0A, color #E4007C, spark #FFF200
5. Cyan: paper #FFFFFF, ink #0A0A0A, color #009FE3, spark #E81820
6. Green: paper #F4F2EE, ink #0A0A0A, color #00A651, spark #E81820
7. Yellow on white: paper #FFFFFF, ink #0A0A0A, color #FFD500 (big shapes only), spark #E81820
8. Black only: paper #FFFFFF, ink #0A0A0A, spark #F04C00

### A color field

For posters where the sheet itself is the color.

9. Process yellow field: paper #FFF200, ink #111111, spark #E6194B
10. Ultramarine field: paper #0A1EA8, ink #FFFFFF, spark #F02010
11. Orange field: paper #F04C00, ink #0A0A0A, color #FFFFFF
12. Red field: paper #E81820, ink #0A0A0A, color #FFFFFF
13. Green field: paper #00A651, ink #0A0A0A, color #FFFFFF
14. Lilac field: paper #B9A8FF, ink #0A0A0A, color #F04C00
15. Tone on tone, blue: paper #1E2BC8, ink #8FA0FF, color #0A1470

### Risograph

Riso inks are bright and slightly translucent; overprint two of them to get a third.

16. Fluorescent pink and blue: paper #F7F4EC, ink #0078BF, color #FF48B0
17. Yellow and teal: paper #F7F4EC, ink #00838A, color #FFE800
18. Orange and federal blue: paper #F7F4EC, ink #3D5588, color #FF6C2F
19. Red and black: paper #F7F4EC, ink #1A1A1A, color #FF665E

### Vintage

Warm paper, inks that have faded. Pair with the vintage style's recipe; type stays dark.

20. Sepia: paper #F1E2C2, ink #2B1D14, color #A0522D
21. Faded travel poster: paper #EFE3C8, ink #1F3A5F, color #D9643A, spark #E8B33A
22. Old press: paper #EDE6D6, ink #1C1C1C, color #B22A1E
23. Seventies: paper #F3E3C3, ink #3B2314, color #D9822B, spark #6B8E23
24. Blueprint: paper #1E3F6E, ink #E8EEF5, color #9FB8D8

### Black

For glass, blur, glitch and screen styles, and dark brands.

25. Black and orange: paper #0A0A0A, ink #FFFFFF, color #F04C00
26. Black and yellow: paper #0A0A0A, ink #FFFFFF, color #FFF200
27. Black and ultramarine: paper #0A0A0A, ink #FFFFFF, color #2E3CFF, spark #FF6A1A
28. Navy and coral: paper #14183A, ink #F4F2EE, color #F05A4A

### Light and glass

Saturated color fields behind a translucent pane. The colors blur into each other, so pick ones that mix well.

29. Dusk: paper #0B0B1A, ink #FFFFFF, color #FF5A36 and #6A3DF0 (two fields behind the glass)
30. Aqua: paper #031B2E, ink #FFFFFF, color #00C2FF and #00E0A4
31. Daylight: paper #EEF1F6, ink #0A0A0A, color #FF7A45 and #3D7BFF

### Screen: two inks with strong contrast

For pixel, dither, ASCII and glitch. One dark, one light, sometimes a phosphor color.

32. Terminal green: paper #050805, ink #33FF66
33. Amber monitor: paper #0B0700, ink #FFB000
34. Paper and ink dither: paper #F4F2EE, ink #111111
35. Blue dither: paper #E9ECF5, ink #1B2A6B
36. Handheld green: paper #C4CFA1, ink #1F2B12, color #8B956D
37. Glitch: paper #0A0A0A, ink #FFFFFF, color #FF0055, spark #00E5FF
