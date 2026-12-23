# Agent instructions

## Engine: no hacks

Do not add exceptions, special cases, or workarounds in the layout, SVG, pagination, or PDF engine.

- Fix the CSS, fragmentation, or PDF rule that is wrong. Do not hide the symptom.
- Do not skip paint, cull, or clip for a named example (CV, sidebar, one playground file).
- Do not match “page-tall” boxes, one colour, one `id` prefix, or one layout to paper over a bug.
- Do not shrink a page box so that in-flow keep-together can start at a Y that is not a page edge. A page fragment is the page content box.
- Do not omit overflowing paint on page 2 to hide a page 1 window that is too short.
- Playground markup may use normal CSS (`overflow`, `position`, `break-inside`, `box-decoration-break`). The engine must implement those properties, not special-case the markup.

If a shortcut has a known ceiling, do not put it in the engine. Put it in the example, or do not do it.

The engine must be W3C spec compliant.

## PDF vs SVG

Satori SVG is the source of truth for `satori/pdf`. Do not change the SVG renderer to hide a PDF bug. See `.cursor/skills/pdf-visual-parity/SKILL.md`.
