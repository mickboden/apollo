# Pattern library

Proven, polished building blocks: each folder is one pattern with a live demo (light and dark), its CSS and JS, its assets, a README and a `pattern.json`. Every pattern here passed the gates (finish, motion, opening, scroll, mount, reduced motion, 390/1024/1440) and was scored by a fresh blind judge. **Status** says where it stands: `kept` scored 5 or more; `candidate` scored 4 and waits for the rater's keep or drop in the pattern gallery (prefer a kept pattern when both fit; a candidate needs the closer look). Patterns at 3 or below were dropped.

They exist because a good idea built half-done scores worse than a plain page: weak transitions, cheap 3D, AI colours and a plain page below the first screen are the rater's standing complaints. A pattern carries the mechanics that make a move whole (timing, easing, pinning, mount safety, reduced motion) so a build spends its effort on the brand.

## Use

1. `node scripts/cli.mjs patterns pick --brief "<the request>" --type <artifact type>` names the patterns whose tags fit. `patterns list` shows them all.
2. Read each candidate's README (`patterns show <name>`): use when, don't use when, the knobs.
3. Pick **1–3** that serve the concept, or none. Name them on the contract's Bar section **Pattern** line.
4. Copy `pattern.css` and `pattern.js` into the build and **adapt deeply**: the Direction's type, colours from its PALETTE-SOURCE, the product's own copy, photos and pacing (each README's "Adapt it" lists the knobs). Keep the mechanics; change the look.
5. **Never ship the demo look.** `cli.mjs patterns check <page>` fails `pattern-unadapted` when a page carries a pattern's demo copy, its assets (by name or by bytes), or its type together with its palette.

Each pattern's root element carries `data-pattern="<name>"`. Like `data-signature` and `data-motion` it is a marker only: never select on it (judged copies strip it).

## Add a pattern

A folder `<name>/` with `demo.html`, `pattern.css`, `pattern.js`, `assets/` (≤ 600 KB, referenced only as `assets/<file>`), `README.md` (fields **Inspired by**, **Use when**, **Don't use when**, **Covers**, **Libraries**, **Ground**; sections "Adapt it" with **Type**, **Colour** and **Pacing** knobs and "Never ship the demo look", "Phone, reduced motion, hidden mount", "PALETTE-SOURCE", "Credits") and `pattern.json` (name, title, summary, covers, tags, types, inspiredBy, libraries, motion, and a `fingerprint` of the demo's copy, colours, fonts and assets for the unadapted check, plus `judge: {score, status}` once judged). Light and dark are styled only through `html[data-theme]`, set by the standard head script. CDN libraries are pinned (gsap 3.15.1, lenis 1.3.30, three 0.187.0). `cli.mjs patterns validate` checks all of it; `cli.mjs patterns index --write` refreshes the table below.

## Index

<!-- index:start -->
| Pattern | What it is | Covers | Motion | Inspired by | Status |
|---|---|---|---|---|---|
| [writing-column](writing-column/README.md) | A narrow reading column with a measuring ruler that maps the piece and tracks the screen, a margin contents list, sidenotes, link previews and one live figure. | writing-column | calm | Rauno Freiberg | candidate (judge 4) |
<!-- index:end -->
