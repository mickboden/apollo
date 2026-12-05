# Grid-paced scroll scenes
One statement per screen on full-bleed pictures under a paired hairline grid, where scroll (never a timer) hands each scene to the next through the grid itself.

- **Inspired by:** Atlas Motion (https://atlasmotion.com/) — the paired hairline grid over full-bleed pictures, the headline that opens letter-spaced and splits across grid columns, lines that rise one by one, long scroll pins per statement.
- **Use when:** a brand site or product story has 3–5 strong full-bleed photographs and one short statement for each; the pace should feel deliberate and made (makers, hardware, craft, studios, places).
- **Don't use when:** the page is dense or scanned (docs, pricing, dashboards), there are no strong photographs, or each screen needs more than a headline and a short paragraph.
- **Covers:** site-pacing, scroll-story, page-transition, opening
- **Libraries:** GSAP 3.15.1 + ScrollTrigger, Lenis 1.3.30
- **Ground:** light and dark (both designed; pictures carry the colour, the ground screen and chrome follow the theme)

## Why it works
- **Principle:** The layout system itself is the transition: a grid that is visible on every screen becomes the thing that carries the reader from one scene to the next.
- **Surprise:** Scenes hand over through a single grid cell opening to full bleed, never through a fade.
- **Generic version it avoids:** Stacked full-width sections with a fade-up on each block.

## How it works
- `.ap` is a tall track; `.ap-stage` sticks for 100vh and layers the `.ap-scene`s. One scrubbed GSAP timeline (in screens of scroll, ≈6.5 screens for 4 scenes) drives the pictures, the grid handovers and the headline's travel; Lenis smooths the wheel.
- Text is never scrubbed: each statement plays in (tracking closes 1.1 s expo.out, lines rise 0.8 s, staggered) or out (letters scatter, lines lift, 0.3–0.4 s) in time when the scroll crosses its window, so a stop mid-scene never leaves half-tracked letters or half-masked lines. No dead beats and no picture over text: the old statement leaves exactly as the handover starts, so the opening picture never runs over it, and the next one arrives while the handover is still moving, but only once the opening picture has uncovered that statement's text box (measured per text item from the grid geometry; ≈ 72–76% in at 1440), and on the ground only once the closing picture has left every text item (≈ 76% in), so text never arrives under a crop edge and every stretch of scroll changes something.
- In-page links (`href="#scene-id"`, also to anything inside a scene) scroll to the moment that scene's statement has arrived; the browser's own jump would land on the top of the stacked track.
- Opening (time, on first visibility, no loader): grid hairlines draw in (1.3 s, expo.inOut), the headline closes from open tracking (1.6 s, expo.out; per-letter translateX from the line centre, never letter-spacing), the first picture pushes in 1.12 → 1 over 9 s.
- Scroll: the headline opens straight into its grid slots (add `.ap-gather` to a part to have it travel there from the centre on the first scroll instead), lines rise from masks; letters scatter out; the next scene enters by its `data-ap-in`: `window` (the centre cell opens from its centre point at its own proportions, solid from the first pixel, then opens along the grid lines to full bleed while the picture counter-scales 1.32 → 1), `under` (the previous picture closes into one grid cell and stays as a framed picture beside the statement), `column` (rises inside the centre column on power2.out, so it is up fast and settles, then widens); the framed `under` cell wipes away at the start of the next handover, so it never sits beside an empty screen.
- Over a `.ap-scene--ground` scene every header link and button turns to ink on its own (`.is-ink`), timed from the grid geometry for the moment the ground actually reaches that item's centre, so no part of the header sits ink on a picture or cream on the ground, at any breakpoint. The progress hairline follows the first item.
- Handovers use power2.inOut (scrubbed), so even the first stretch of each one moves; the timeline's own length (never shorter than its last tween) is the clock for text, header and anchors; a 0.2-screen tail ends it.
- The picture that closes into the cell is scaled at least enough to cover the cell, whatever `data-ap-focus` and `data-ap-cell-scale` say.

```js
initAtlasPacing(document.querySelector('.ap'), { chrome: headerEl, split: .7, handover: .85, textIn: .9, hold: .35, textOut: .35, tail: .2, track: .34 });
```

## Adapt it (knobs)
- **Type:** `--p-font-display`, `--p-display-size` (desktop 5.5–6vw so it reads as the screen's one statement; phone 10–11vw), `--p-display-wdth`/`--p-display-wght` (one cut for every statement on every screen; the demo: Mona Sans 82% / 600, 75% on the phone, uppercase, 2–3 words per part), `--p-font-text`, `--p-copy-size` 14–16 px, `--p-copy-measure` ≤ 32ch.
- **Colour:** `--p-ground`, `--p-ink`, `--p-muted`, `--p-on-photo`, `--p-line-photo`/`--p-line-ground` (hairlines at 13–20% alpha), `--p-shade`, per `html[data-theme]`. Sample them from the brand's own photographs; grade the set as one.
- **Opening:** `--p-open-x` / `--p-open-y` place the centred opening stack in the first photo's quiet zone (the demo: 36% / 50% on desktop, 29% / 33% on the phone, clear of the ship).
- **Pacing:** `split` (0.7 when the headline opens in its slots, 1.1 with `.ap-gather`), `handover` (0.75–1.1 screens; below 0.7 the grid move reads as a cut), `textIn`, `hold`, `textOut`, `track` (0.25–0.4). Grid: `--p-x1..x4`, `--p-y1/y2`, `--p-pair`; where a scene closes or opens: `.ap-probe--cell`, `--win`, `--col`.
- **Content:** 3–5 full-bleed photos (≥ 1800 px, one grade), one statement of two parts per photo, a paragraph ≤ 40 words (prose, not numbered steps), text placed in each photo's quiet zone; check every part's final slot against the subject at 1440, 1024 and 390, since the parts move apart on scroll. The picture that closes into a cell needs `data-ap-focus` on a detail that reads small. Set the closing statement with `text-wrap: balance` in the photo's open sky, clear of masts and horizons (the demo: right of the mast, two lines).
- **Never ship the demo look:** replace the Morven brand and every line of copy, the three sea-and-rope photographs, the Mona Sans face and the slate-teal / hemp palette. Keep the grid, the handovers through it and one statement per screen.

## Compose
- **Root:** `.ap` (`main.ap > .ap-stage > .ap-scene…`), optional header `.ap-chrome`. Tokens live on `.ap` (and `.ap-chrome`); theme colours as `html[data-theme] .ap, html[data-theme] .ap-chrome`. No rule styles html, body or bare elements; the pinned layout is gated by `html.ap-js` (a one-line head script sets it, JS removes it under reduced motion).
- **Slots:** 3–5 scenes, each but the last on a full-bleed picture (≥ 1800 px, one grade) entering by `data-ap-in` = `window` / `under` / `column`; a two-part statement per scene (2–3 words a part, grid slot classes); a paragraph ≤ 40 words; optional ground scene with a framed `.ap-cell` and a ≤ 2-line note; a closing balanced statement and one link; optional header ≤ 5 items.
- **Tokens:** colour `--p-ground`, `--p-ink`, `--p-muted`, `--p-on-photo`, `--p-on-photo-muted`, `--p-line-photo`, `--p-line-ground`, `--p-shade`; grid `--p-x1..x4`, `--p-y1/y2`, `--p-pair`, `--p-gut`, `--p-edge`; type `--p-font-display`, `--p-font-text`, `--p-display-size/-wdth/-wght`, `--p-copy-size`, `--p-copy-measure`; `--p-open-x/-y`; `--p-screens` (set by JS).
- **Per brand:** every picture, its quiet zone, `data-ap-focus` and object-position; colour tokens from those pictures, light and dark; faces and the one display cut; all copy; each part's slot and the opening position checked at 1440, 1024, 390; the scrims under each picture's text.
- **Motion:** opening on first visibility (grid draw 1.3 s, tracking close 1.6 s, 9 s push), scrubbed grid handovers, text played in time, header turns to ink over the ground. Reduced motion: no `ap-js`, scenes in normal flow, still figure, no Lenis.
- **Owns:** page scroll for the track ((`--p-screens` + 1) × 100vh, one sticky 100vh stage) and in-page anchor clicks (`history.pushState`). Put other scroll-driven patterns before or after it, never inside.
- **Scroll / Lenis:** starts its own Lenis by default. On a page that already runs Lenis (or composes another Lenis pattern), start one Lenis for the page and pass it: `initAtlasPacing(root, { lenis })`. Then the pattern adds no raf/ticker of its own, only subscribes ScrollTrigger to it, and `destroy()` unsubscribes and leaves it running.
- **Globals (JS):** `window.initAtlasPacing(root, opts)` → `{ rebuild, destroy }`; `gsap.registerPlugin(ScrollTrigger)`, `ScrollTrigger.refresh()` per build, `gsap.ticker.lagSmoothing(0)` + a ticker callback (own Lenis only); window `resize`, capture-phase wheel/touchstart/keydown/scroll (first scroll intent, removed after the build); document `click`, `fonts` loadingdone, `visibilitychange`; ResizeObserver + IntersectionObserver on the stage; a reduced-motion `change` listener. `destroy()` removes all of them.
- **Fixed layers:** `.ap-grid` and `.ap-progress` are `position: fixed` (z 40/45) and clipped to the track by `clip-path: inset(0)` on `.ap`; keep page chrome above z 45 or inside `.ap-chrome`.
- **Budget:** assets 328 KB, GSAP + ScrollTrigger + Lenis in `<head>`; at 4× CPU: opening 60 fps, 0% dropped; scroll 0.2–0.6% dropped; one 78–80 ms long task (the one-time timeline build at the first scroll intent or idle). No WebGL.

## Phone, reduced motion, hidden mount
- 390: grid moves to 5/22/78/95% and 31/64%; headline parts wrap and stack in the photo's quiet column (the hero crops to put the ship in the right half and the headline in the open water on the left); paragraphs drop into scrimmed bands; the cell moves to the centre column; the closing picture rises across the whole inner grid (`.ap-probe--col` x1–x4) so it takes the header with it at once. Same beats.
- Reduced motion: `html.ap-js` is never set, so the scenes sit in normal flow at their final layout (the framed cell is a still `<figure>`); no scrub, no Lenis, no opening.
- Hidden mount: nothing is measured until the stage has a size and is on screen (ResizeObserver + IntersectionObserver); the opening starts then, splitting and measuring only the first headline. The full scroll timeline is built once the opening settles (idle) or at the first scroll intent, and the libraries load in `<head>`, so the first 2 s stay smooth on a slow laptop. A width change, or a height change over 25%, rebuilds the timeline and keeps an unfinished opening going.

## PALETTE-SOURCE
assets/dusk.webp and assets/aloft.webp: sea slate #596364 and #1d2729, horizon haze #dcdcd6, hemp highlight #ece6da (the grade's highlight tone), night water #12171a.

## Credits
All CC0 via Wikimedia Commons, graded as one set (slate-teal shadows, hemp highlights); `aloft.webp` is mirrored and cropped.
- Tobias Fischer, "Atlantic Ocean (Unsplash cS3fWKSnDqY).jpg", https://commons.wikimedia.org/wiki/File:Atlantic_Ocean_(Unsplash_cS3fWKSnDqY).jpg — CC0. `aloft.webp`.
- Gwen Weustink, "Double rope up close (Unsplash).jpg", https://commons.wikimedia.org/wiki/File:Double_rope_up_close_(Unsplash).jpg — CC0. `strand.webp`.
- Jeremy Bishop, "Jeremy Bishop 2016-10-01 (Unsplash).jpg", https://commons.wikimedia.org/wiki/File:Jeremy_Bishop_2016-10-01_(Unsplash).jpg — CC0. `dusk.webp` (cropped to the moored boat alone).
