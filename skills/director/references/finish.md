# Finish: the fine-tuning pass

In blind round 4, "sloppy" was the main complaint in five of seven notes: uneven spacing, cheap-looking cards, mismatched scales. Two round-3 pages (a portfolio and an event poster) came back as "almost": the idea was right, the craft stopped one pass short. Type sat at default leading, lines ran too long, gaps came from five different scales, and nothing small moved. The finish pass is that last pass. It runs in New and Refine after the quiet pass and the flow gate, before the bar check. Tweak never runs it.

## Type

- **Scale.** One modular scale (for example 1.25 or 1.333) from a 15–17px body; every size on the page is a step of it. At most 5–7 sizes (`cli.mjs density` counts them).
- **Measure.** Body text 45–75 characters per line (`max-width: 65ch` is a good default). Over 90 is a fail (`measure-long`).
- **Leading.** Body 1.4–1.6; large display lines 1.0–1.15; never body under 1.3 (`leading-tight`).
- **Rag.** `text-wrap: pretty` on paragraphs, `text-wrap: balance` on headings, a non-breaking space before the last word of a headline. No single word alone on a heading's last line.
- **Tracking.** Slightly negative on large display sizes (−0.01 to −0.03em), slightly positive on small caps labels (.06–.12em), zero on body.
- **Stroke weight on light grounds.** A hairline under half a pixel renders as grey fuzz. In blind round 5 a star projector set its headline and logo in a high-contrast didone at its display optical size on a light ground; the rater: "the font doesn't really work in white mode, some strings are too thin". On a light ground use a didone or other high-contrast face only at about 48px and up, in a cut with sturdier hairlines (a lower optical size, a text or "micro" cut), or switch to the dark ground the face was chosen for. Logos and small labels in a display cut are where it breaks first. Light weights (300 and under) stay above 16px.
- **Figures.** Tabular figures in tables and numbers that update; old-style or proportional in prose when the face has them.

## Spacing rhythm

- One spacing scale (4 or 8px base) and nothing off it. Check every margin, padding and gap.
- Related things close, groups further apart, sections furthest (density.md, "Structure floor").
- Optical alignment: icons and text on one baseline, hanging punctuation in large quotes, images aligned to the text column edge.

## Colour and edges

- Every colour comes from the palette tokens, in both themes.
- One radius family and one border weight; shadows only where something actually floats.

## Micro-animations

Two or three small, purposeful details, no more ([motion-standard.md](motion-standard.md)):
- press feedback on the primary action (scale .97, ~120ms);
- one state change that orients (a sheet rising, a selected card settling, a tab underline moving);
- where it fits the dial, one small moment of character tied to the content (a number ticking once on arrival, a pen line finishing its stroke).

Never a loop on working UI, never a stagger for its own sake.

## Check before the bar

- `cli.mjs finish <url> --widths 1440,390` (a hard gate in New and Refine): `radius-mix` (more than three corner radii), `shadow-mix` (more than two shadows), `section-rhythm` (section padding from more than three scales), `near-miss-edges` (left edges a few pixels apart that should be one), `type-steps` (two sizes too close to read as a step), `image-stretched`, `image-upscaled` (drawn past its native width, 5% slack; until round 7 it allowed 1.6×) `no-states` (controls with no hover or focus style) and `thin-strokes` (it photographs one line of every face, weight and size at 4× and fails a line on a light ground when, by length, a quarter of its strokes are under half a pixel, a third for a string under 20 characters such as a logo, or when running text is set at weight 300 or lighter under 16px; in round 5 it failed the projector's didone headline and wordmark and passed the editorial's Caslon wordmark). In round 4 it failed every baseline the rater called sloppy and passed the Apollo pages that weren't. Fix each finding, or override one in writing (gates.md, "Overrides").

- `cli.mjs density <url> --type <type>`: no `measure-long`, `leading-tight`, `type-sizes` or `type-families` finding. A composed pattern's ladder (text inside its `data-pattern` root) counts as one scale toward `type-sizes`; its own ladder must still fit the budget.
- Screenshot at 1440 and 390, zoom in on the hero and one body paragraph: rag, leading and spacing look deliberate.
- `critic-bar` marks a missing finish pass as `unfinished-finish` (slop-list.md), which fails the bar check.
