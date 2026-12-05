# Compose: pages built from the pattern library

New and Refine build pages **composition-first**. The rater scores the library's patterns, seen alone, at 4–5 out of 7; whole pages built from scratch land at 2–3. So a page starts from the rater-kept patterns that serve its subject, adapts them to the brand, and builds the sections between them to the same bar. The library is [../../screens/patterns/README.md](../../screens/patterns/README.md); every pattern's `pattern.json` carries a composition `contract` (root, slots, tokens, per-brand changes, motion, budget, globals, layout) and its README a **Compose** section.

## 1. Pick (right after the Direction)

**Read [../../screens/patterns/principles.md](../../screens/patterns/principles.md) first, on every New and Refine, whether or not a pattern fits.** The library feeds taste, it is not a catalogue: each principle says why a move works. The patterns are proof; the principles are what transfers.

**Time** ([time.md](time.md)): picking and planning are part of the direction step (done by minute 7 in New, 6 in Refine; about 3 minutes: `patterns pick`, the **Compose** sections of the kept patterns' READMEs only, `patterns compose`). Adapting and joining are the build. On a closed brief the core-motion proof built first is the signature pattern, adapted; on an open brief the three first screens may differ in their first-screen owner. The patterns gate runs inside `cli.mjs gates`. Record it: `progress add --phase patterns`.

- `cli.mjs patterns pick --brief "<the request>" --type <type>` ranks the patterns by fit and leaves out the ones that can't share the page (its "Left out" lines say why: a second first-screen owner, a third signature motion, pins over budget, a library conflict, product UI).
- Keep **2–4** for a site, story, showcase or landing page, each with **one reason tied to the subject** ("atlas-pacing: the tour is six places, one statement on each"). **None** when none serves the subject; say so in one line and **invent the move from principles.md** (its "When no pattern fits" steps: the subject's own physics or material, two or three principles, one non-default decision carried all the way through), never a generic layout.
- **Product UI and phone apps** (app, dashboard, data, settings, form): only patterns whose contract says `productUi` (`micro-motion`, `panel-stack` and the product-UI family the factory adds), or none. A product's landing page is a site.
- `section-transitions` is never auto-picked (a rater candidate at 3; `noAutoPick`); use it only when the person asks. Prefer a `kept` pattern over a `candidate` when two fit.
- Pick for what the subject needs, not for what impresses: the signature motion is the subject moving (the bridge being built, the flock lifting), not decoration.
- Write the picks on the contract's **Patterns** line (contract.md, rule 10).

## 2. Plan the page before building

- **One skeleton**: which pattern owns which section, in order, and the joining sections between them.
- **First screen has one owner.** `opening-2s`, `hero-3d-objects` and `painted-canvas-ui` own it; the others sit lower.
- **Motion budget: one or two signature motions per page** (`contract.layout.signature`); everything else stays quiet (reveals, hovers, micro-motion). Motion only where it serves the subject.
- **Pin budget**: at most two pinned sections and no more than 1000vh of pinned scroll together at 1440 (`contract.layout.pinVh`; each pattern's pacing knob shortens its pin).
- `cli.mjs patterns compose a,b,c` before writing code: library conflicts and these budgets.

## 3. Adapt deeply

Per pattern, everything but the mechanics changes: **type** (the page's one type system), **palette** (from the Direction's PALETTE-SOURCE; the page's tokens feed every pattern's `--p-*` on its root), **imagery** (the brand's own, from the SHOTS list), **copy** (the product's), **proportions** (grid, sizes, beats, pin length to the story) and **motion timing** (durations and easing tuned to the brand's tone). Keep what makes it work: easing curves, mount safety, reduced motion, the hidden-mount path. Never ship the demo look. Then `cli.mjs change <pattern demo.html> <page> --structure`: `reskin` means the page is the demo in new words, without the brand's own skeleton and joining sections.

## 4. Shared setup, once per page

- **Libraries once**, at the pinned versions: gsap 3.15.1 (+ ScrollTrigger, plugins registered once), lenis 1.3.30, three 0.187.0 through **one** import map.
- **One Lenis** when any pattern scrolls with it; pass it in as `opts.lenis` (atlas-pacing, panel-stack, pen-line-photo take it).
- **Assets** in `assets/<pattern>/`, so two patterns' files never share a name.
- **No duplicate ids** (the demos share `#top`, `#visit`, `#book`).
- **z-index layers** stay in each pattern's range (`contract.layout.z`); fixed bars and overlays above content.
- **Tokens on each root**, from the page's own: `.ap, .om { --p-ink: var(--ink); }`, never on `:root` or `html`.
- **Markers**: each pattern's root carries `data-pattern="<name>"` (a marker only; judged copies strip it).
- **Mount order**: init every pattern, wait for fonts and images, then call `ScrollTrigger.refresh()` **once**.

## 5. The sections between

The joining sections are built to the same bar as the patterns: the same type system, palette and spacing scale; each with its own picture, idea or detail, down to the footer. A page that reads as a gallery of demos, or that goes plain below the patterns, fails the brief. Fill-in card grids are not joining sections.

## 6. Gate

`cli.mjs patterns gate <page> --type <type>` (run by `cli.mjs gates`; hard): `pattern-unadapted` (demo copy, assets, or type plus palette) and the page compose check, which reads the `data-pattern` markers and fails `too-many-patterns`, `first-screen-owners`, `motion-budget`, `pin-budget` (pins measured at 1440), `product-ui-pattern`, library conflicts, `duplicate-id`, `library-twice`, `library-versions`, `import-maps` and `two-lenis`. Fix it, or override in writing (gates.md, "Overrides"); a duplicate id, a library loaded twice and two Lenis break the page and are never overridden.
