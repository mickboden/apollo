# Pattern library

Proven, polished building blocks: each folder is one pattern with a live demo (light and dark), its CSS and JS, its assets, a README and a `pattern.json`. Every pattern here passed the gates (finish, motion, opening, scroll, mount, reduced motion, 390/1024/1440). **Status** says where it stands, from `rating` in `pattern.json`: `kept` means the rater kept it after scoring it live in the pattern gallery (the score, 1–7, is shown); `candidate` means it still waits for the rater's call or the rater asked for another look. The rater's score always wins over the blind judge, which runs harsh on patterns; before the rater has looked, a judge 5+ is `kept` and a 4 is `candidate`. `offered` is a page's own signature move that a judge scored 5 alone (`cli.mjs patterns offer`, lanes/new.md §4b): it is never auto-picked until the rater scores it in a gallery (`patterns pick --all` shows it), and `patterns add <folder>` copies it in once validate passes. Prefer a kept pattern when two fit.

They exist because a good idea built half-done scores worse than a plain page: weak transitions, cheap 3D, AI colours and a plain page below the first screen are the rater's standing complaints. A pattern carries the mechanics that make a move whole (timing, easing, pinning, mount safety, reduced motion) so a build spends its effort on the brand.

## Use

Pages are composed from this library first ([../../director/references/compose.md](../../director/references/compose.md)).

1. `node scripts/cli.mjs patterns pick --brief "<the request>" --type <artifact type>` names up to four patterns that fit the brief **and fit on one page together**, and says why it left others out. `patterns list` shows them all.
2. Read each candidate's README (`patterns show <name>`): use when, don't use when, the knobs.
3. Keep **2–4** that serve the subject, each with a reason, or none. Product UI and phone apps: only `micro-motion` or `panel-stack`, or none. `section-transitions` is never auto-picked (`noAutoPick`). Name them on the contract's **Patterns** line.
4. Copy `pattern.css` and `pattern.js` into the build and **adapt deeply**: the Direction's type, colours from its PALETTE-SOURCE, the product's own copy, photos, proportions and motion timing (each README's "Adapt it" lists the knobs). Keep the mechanics; change the look. Build the sections between the patterns to the same bar.
5. **Never ship the demo look.** `cli.mjs patterns check <page>` fails `pattern-unadapted` when a page carries a pattern's demo copy, its assets (by name or by bytes), or its type together with its palette. `cli.mjs patterns gate <page>` runs it together with the page compose check below.

## Compose

A page can carry 2–4 patterns. Each `pattern.json` has a `contract`, and each README a **Compose** section that says the same in words:

- `root`: the one class (or id) every rule hangs from. The pattern's class names share one prefix that no other pattern uses.
- `slots`: the content a brand supplies (headline, photos, items), with limits.
- `tokens`: the `--p-*` custom properties to set per brand. They are declared on the root (`html[data-theme="dark"] .root` for dark), never on `:root`, `html` or `body`, so two patterns never overwrite each other.
- `perBrand`: what must change for every brand (at least three things).
- `motion`: where it moves, what reduced motion shows, and which inputs it takes over (scroll, pointer, time).
- `budget`: asset KB, longest task and dropped frames at 4× CPU throttle, WebGL or not.
- `globals`: rules outside the root, the scroll owner (native, Lenis, ScrollTrigger, sticky), and window or document listeners and globals.

Before composing, run `node scripts/cli.mjs patterns compose a,b,c`. It fails on shared class names, roots or ids, `--p-*` tokens set globally by two patterns, two Lenis instances, and one asset name with different bytes. It notes what to do once per page: load gsap, Lenis or three once at the pinned version, merge global rules, refresh ScrollTrigger once after every pattern mounts, and copy each pattern's assets into its own folder (`assets/<pattern>/`).

`contract.layout` gives each pattern's footprint on a page: `firstScreen` (it owns the opening: opening-2s, hero-3d-objects, painted-canvas-ui), `pinVh` (its pinned track at 1440), `beats` (the story beats the pin shows in the demo) and `beatSel` (the class of one beat, counted on a page; or `data-beats` on the root), `signature` (a signature motion, or a quiet one like micro-motion, product-shelf and writing-column), `z` (its z-index range) and `productUi` (fit for product UI and phone apps: micro-motion, panel-stack). `patterns pick` and `patterns compose a,b` hold the page budgets: one first-screen owner, at most two signature motions, pins counted per beat: each beat earns one screen (100vh), at most two sections hold scroll beyond that, 600vh held in all (`pin-budget`), and none over 260vh per beat (`pin-slow`).

On a built page, `node scripts/cli.mjs patterns compose <page.html>` reads the `data-pattern` markers and fails too many patterns (over 4), the budgets (pins measured in Chrome at 1440 unless `--static`), a loud pattern on product UI (`--type`), library conflicts between the patterns used, duplicate ids (the demos share `#top`, `#visit`, `#book`), a library loaded twice or at two versions, two import maps and two Lenis instances. `patterns gate <page>` runs it with `patterns check`; `cli.mjs gates` runs that in New and Refine.

Each pattern's root element carries `data-pattern="<name>"`. Like `data-signature` and `data-motion` it is a marker only: never select on it (judged copies strip it).

## Add a pattern

A folder `<name>/` with `demo.html`, `pattern.css`, `pattern.js`, `assets/` (≤ 600 KB, referenced only as `assets/<file>`), `README.md` (fields **Inspired by**, **Use when**, **Don't use when**, **Covers**, **Libraries**, **Ground**; sections "Adapt it" with **Type**, **Colour** and **Pacing** knobs and "Never ship the demo look", "Phone, reduced motion, hidden mount", "PALETTE-SOURCE", "Credits") and `pattern.json` (name, title, summary, covers, tags, types, inspiredBy, libraries, motion, and a `fingerprint` of the demo's copy, colours, fonts and assets for the unadapted check, a `rating: {score, scale: 7, by: "rater"|"judge", status: "kept"|"candidate"|"offered"}` once scored, and the `contract` above, with a README "Compose" section). Light and dark are styled only through `html[data-theme]` (set by the standard head script) over the pattern's root. CDN libraries are pinned (gsap 3.15.1, lenis 1.3.30, three 0.187.0). `cli.mjs patterns validate` checks all of it; `cli.mjs patterns index --write` refreshes the table below.

## Index

<!-- index:start -->
| Pattern | What it is | Covers | Motion | Inspired by | Status |
|---|---|---|---|---|---|
| [atlas-pacing](atlas-pacing/README.md) | One statement per screen on full-bleed pictures under a paired hairline grid; scroll hands each scene to the next through the grid (a cell that opens to full bleed, a picture that closes into one cell, a column that rises and widens). | site-pacing, scroll-story, page-transition, opening | showcase | Atlas Motion | kept (rater 5) |
| [construction-reveal](construction-reveal/README.md) | A pinned scroll story where one object is built in front of you inside a measured ink drawing of its place: a setting-out drawing, the recovered parts standing in a row with their numbers, each lifting into its slot as lit material, a last part dropped in and the temporary support struck, with small corner readouts. | scroll-story, pinned-scrub, hero-3d | showcase | Igloo | kept (rater 5) |
| [cutout-headline](cutout-headline/README.md) | A huge two-line headline woven through a cut-out photograph, one line behind and one in front, with a pointer light casting real soft shadows, a pleat-fold opening and a pinned one-move scroll story where the material rises over the subject into the closing. | cutout-headline, opening | showcase | Motion Sites "shadow 3D" | kept (rater 4) |
| [hero-3d-objects](hero-3d-objects/README.md) | A few product-lit 3D objects fly in over a huge two-line name, float and get pushed by the pointer, then return in a closing band. | hero-3d, opening | showcase | Mondragon, Lusion | kept (rater 5) |
| [micro-motion](micro-motion/README.md) | A shop piece where every interaction is designed: the product hangs on a wall at true relative size with a dimension line and its vertical title riding the sheet's edge, a frame that builds outward from the sheet, option cards on a hand-wiped Prussian band with one sliding ring, rolling prices and counts, add-to-bag that flies into the bag, list dim with a laned pointer-following preview, shaped menus, FLIP filtering with ghost rows and a bag sheet. | micro-motion, opening | expressive | Oryzo | kept (rater 4) |
| [object-morph](object-morph/README.md) | A concertina book holds the whole section and changes shape with scroll: closed, unfolded zig-zag, read page by page, folded onto its back cover. | object-morph, scroll-story, pinned-scrub | showcase | Foldfolio | kept (rater 5) |
| [opening-2s](opening-2s/README.md) | A 2.6-second opening: the screen opens filled with an extreme close-up of the hero picture, steps back in footsteps, and on the hero beat the whole picture settles from full-screen into its frame on the page while the title stays on top, white turning to ink. | opening, micro-motion | showcase | Mondragon | kept (rater 5) |
| [painted-canvas-ui](painted-canvas-ui/README.md) | A real painting is the ground and metaphor of a product screen; a chrome-free UI sits on its sky and the painting's weather follows the product's state. | painted-canvas, opening, micro-motion | expressive | Painted finance landing screen (rater's reference set) | kept (rater 5) |
| [panel-stack](panel-stack/README.md) | Full-viewport panels slide up over the last on a shared hairline grid; the covered panel recedes and photos drift inside their frames. | scroll-story, site-pacing, page-transition | showcase | Nika Stern | kept (rater 4) |
| [pen-line-photo](pen-line-photo/README.md) | One hand-drawn red line traces each person in an archival group photo on scroll; numbers land on the print and names ink into a register. | pen-line, pinned-scrub, scroll-story | expressive | DGVS Gegen das Vergessen | kept (rater 4) |
| [pinned-scrub](pinned-scrub/README.md) | One stage pinned for four beats and scrubbed by scroll: straight rods on a cut list steam, bend onto their forms, are clamped while a drying front turns them into the real product photo, then the camera pushes in on a joint and the last pinned frame is the closing. | pinned-scrub, scroll-story, pen-line | showcase | Atlas Motion, Oryzo | kept (rater 4) |
| [product-shelf](product-shelf/README.md) | Real cut-out objects on one oak shelf, each under its own lamp, drawn as flat eye-projected planes: drag with inertia, objects rock and lift into their light, a pick carries one forward as the house lights dim, with a loupe for a closer look. | product-shelf, micro-motion, opening | showcase | Shopify Editions | kept (rater 5) |
| [section-transitions](section-transitions/README.md) | Index-to-detail shared-element morph, a colour flood from the clicked element, and a scroll handover that uses a shape from the photo as the wipe. | page-transition, object-morph, scroll-story, opening | expressive | Atlas Motion, Lusion | candidate (rater 3) |
| [text-match-cut](text-match-cut/README.md) | A giant word turns into another letter by letter, then scroll flies the camera through the counter of one letter into a photograph, through the letters of a caption title into a second scene, and lands back inside the counters of a closing time. | text-match-cut, scroll-story, pinned-scrub, opening, micro-motion | showcase | Lusion | kept (rater 5) |
| [writing-column](writing-column/README.md) | A narrow reading column with a measuring ruler that maps the piece and tracks the screen, a margin contents list, sidenotes, link previews and one live figure. | writing-column | calm | Rauno Freiberg | candidate (judge 4) |
<!-- index:end -->
