# Folding Object
One physical object, a concertina book of panels, holds the whole section and changes shape as you scroll: closed, unfolded into a standing zig-zag, read page by page, folded shut onto its back cover.

- **Inspired by:** Foldfolio (https://foldfolio.framer.website/): one object that is the whole site and morphs with scroll, the name flanking it and sliding away as it opens, and an ending that mirrors the start.
- **Use when:** a short, ordered set (6–10 items: works, seasons, chapters, products, a menu) belongs to one physical thing: a catalogue, a lookbook, a programme, a portfolio, an exhibition.
- **Don't use when:** the content is long text, needs search or filtering, or has more than about 10 items. Also not when the brand has no imagery strong enough to carry a panel each.
- **Covers:** object-morph, scroll-story, pinned-scrub
- **Libraries:** none (plain JS, CSS 3D, a sticky pin)
- **Ground:** light and dark (both designed)

## Why it works
- **Principle:** Let one object hold the whole section and change shape with the reader, so scrolling feels like handling it.
- **Surprise:** A concertina book unfolds, is read page by page and folds onto its back cover as you scroll.
- **Generic version it avoids:** A carousel of screenshots with arrows and dots.

## How it works
`.om > .om-track > .om-stage` pins a 100vh stage for `--p-length` of scroll. Inside, `.om-world` holds N `.om-panel`s. JS places every panel from one 2D hinge chain (x, z, angle, alternating mountain/valley), so the shape is physically consistent in every frame, and shades each face by its angle to a light at the front left.
Beats (scrubbed by scroll, smoothed with τ 0.085 s, in-out cubic): **opening** (no scroll needed): from a settled poster frame the closed book turns toward you and breathes once, its folds fanning a little behind the cover (0–2.8 s), while the flank words slide in; after that it sways slowly (7.5 s period, a few degrees) for as long as it is closed and on screen, and follows the pointer on desktop. **unfold** (0.033–0.275, about 145vh of scroll) opens it into a standing zig-zag at a 3/4 view, framed exactly by projecting its corners: the folds open one after another from the cover back (each over half the beat, eased on its own), so every fold reads, and scroll smoothing deepens to τ 0.16 s inside this beat so even a flick unfolds deliberately; the words make way as the first folds open and fade (they never slide off the edge). It holds until 0.312. **read** (0.312–0.402) pushes in to reading size. **travel** (0.365–0.823): the book is read the way a concertina book really is. It lies open on one spread (an odd hinge flat, slightly cupped toward you), read pages piled on the left, the rest on the right; a page turn closes that hinge while the next odd one opens, so the two-page leaf between them turns over like a page and both piles stay put. Rests are short and never still: the book drifts a couple of degrees with the scroll between turns. Desktop rests on three spreads; the phone rests on each single page, the spread bent back like a screen so the other page recedes whole beside it. A camera fit projects every corner each frame and eases back only if the book would cross the frame, so it is never cut. **fold** (0.823–0.958): one last turn lays the back cover over the last spread, the shut book settles into its hero pose and the words return.
A pointer tilt (desktop, mouse only) works only while the book is closed.

## Adapt it (knobs)
- **Type:** `--p-font-display`, `--p-font-text`, `--p-flank-size` (flank words: 1 short word each, ≤ 7 letters at 1440). Panel type is a fraction of `--om-w`, so keep the ratios and change only the face.
- **Colour:** `--p-ground`, `--p-ground-lit` (the soft pool of light under the object), `--p-ink`, `--p-ink-soft`, `--p-paper`, `--p-accent`, `--p-floor` (contact shadow). Each panel's band takes `--band` / `--band-ink` inline. Sample them from that panel's own image.
- **Pacing:** `--p-length` (700vh; not below 560vh for 8 panels, or the reading steps rush) and `init(root, { beats, zigzag, closed, thickness, idle, onProgress })`. `zigzag` is the fold angle of the standing strip, 45–70° (64 in the demo). `idle: 0` turns off the slow sway of the closed book. `thickness` (px per closed fold, 7.5) gives the shut book its page block. On wide screens the flank words shrink to fit beside the book. Keep unfold ≥ 0.2 of the track and the hinge cascade (the rater asked for an unfold that takes its time).
- **Content:** N panels (6–10). Each needs an image (roughly square, it fills the top 58%), a short title (≤ 4 words), a numeral or index and a one-line fact (≤ 120 characters). Also a cover panel first, a closing panel last (it ends facing the reader, so put the call to action there), and an even number of pages between them (they are read as spreads), and two flank words that bracket the set.
- **Never ship the demo look:** change Epilogue, the Hiroshige prints, the Edo copy (SPRING / WINTER, "A Year in Edo", Muro Print Room), the grey-green ground #e4e8e2, the night ground #121817, the Prussian #335475 and every band colour.

## Compose
- **Root:** `.om` (`section.om > .om-track > .om-stage`). Tokens live on `.om`; dark overrides as `html[data-theme="dark"] .om`. Nothing styles html, body or bare elements; the only global name is `@keyframes om-cue`.
- **Slots:** 6–10 panels: a cover (plate image, 2–3 word title, subtitle, caption), an even number of pages (square-ish image, kicker, numeral ≤ 3 digits, title ≤ 4 words, fact ≤ 120 characters, inline `--band` / `--band-ink`), a closing back cover that carries the one call to action; two flank words ≤ 7 letters; optional rail and cue.
- **Tokens:** `--p-ground`, `--p-ground-lit`, `--p-ink`, `--p-ink-soft`, `--p-paper`, `--p-accent`, `--p-floor`, `--p-font-display`, `--p-font-text`, `--p-length` (700vh), `--p-flank-size`, `--p-ink-on-paper`, `--p-ink-soft-on-paper`.
- **Per brand:** faces; tokens from the brand's own images; every image and band colour; all copy; the board, seal, cartouche, button and endpaper colours hard-coded in pattern.css (`.om-cover`, `.om-visit`, `.om-tag`, `.om-book`, `.om-edge`); the rail mapping.
- **Motion:** opening (0–2.8 s), idle sway while closed and on screen, the pinned scrub, a mouse tilt while closed. Reduced motion: `.om--static`, a flat grid of pages between the words.
- **Owns:** page scroll for the 700vh track (one sticky 100vh stage) and the window pointer while the book is closed. Put other pinned or scroll-driven patterns before or after it, never inside; the sections either side should be static or calm.
- **Globals (JS):** `window.ObjectMorph`; passive window `scroll` and `pointermove` listeners, a document `visibilitychange` listener, ResizeObserver on the stage and `<html>`, IntersectionObserver on the stage, a reduced-motion `change` listener. `ObjectMorph.init(root, opts)` returns `{ refresh, destroy }`; `destroy()` removes all of them.
- **Scroll:** native scroll + CSS sticky. No ancestor of `.om-stage` may set `overflow` (hidden/auto/clip), or the pin breaks. The track offset is re-measured whenever `<html>` resizes; call `refresh()` if content above it changes height without a resize.
- **Budget:** assets 369 KB; at 4× CPU throttle 60 fps median, 0 dropped in the opening, 2–12% dropped and a worst task of 50–92 ms while scrolling (loaded sandbox). CSS 3D only, no WebGL.

## Phone, reduced motion, hidden mount
At 390 px the flank words stack above and below the object, the camera frames the near half of the standing zig-zag (cover and two pages) at full height and lets the far end recede out of frame, and the book is read one page at a time at about 75% of the width, the other page of the spread bent back beside it, whole. Under `prefers-reduced-motion`, the root gets `.om--static`: no pin and no scrub, the book lies open as a flat grid of pages (4 columns, 1 on the phone) between the two words. Sizes come from the stage box through ResizeObserver. Nothing is set up at 0×0, the opening starts the first time the stage has a size, and a resize re-measures and re-poses the object at the current scroll.

## PALETTE-SOURCE
Hiroshige's prints in the demo: the light ground from the rain-grey of *Sudden Shower over Shin-Ōhashi*, the dark ground from the night of *Fireworks at Ryōgoku*, the accent from the Prussian blue river of *Nihon Bridge*, and each band from its own print.

## Credits
All by Utagawa Hiroshige, *One Hundred Famous Views of Edo*, Art Institute of Chicago, public domain (CC0):
- Clear Weather After Snow at Nihon Bridge, 1856: https://www.artic.edu/artworks/13199
- Plum Garden at Kameido, 1857: https://www.artic.edu/artworks/26577
- Sudden Shower over Shin Ohashi Bridge and Atake, 1857: https://www.artic.edu/artworks/26545
- Irises at Horikiri, 1857: https://www.artic.edu/artworks/34100
- Fireworks at Ryōgoku, 1858: https://www.artic.edu/artworks/26522
- Kinryuzan Temple at Asakusa, 1856: https://www.artic.edu/artworks/34096
- Fukagawa Susaki and Jumantsubo, 1857: https://www.artic.edu/artworks/26605
- Files, in the order above: nihonbashi.webp, plum.webp, shower2.webp, irises.webp, fireworks.webp, kinryuzan.webp, eagle.webp (Fukagawa Susaki, the eagle).
