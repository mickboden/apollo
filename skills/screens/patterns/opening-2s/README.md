# Step-back opening
A 2.6-second page opening: the screen opens filled edge to edge with an extreme close-up of the hero picture (a face that is only dots). The camera steps back, footstep by footstep, still full-screen; on the last step the whole picture arrives full-screen and then settles into its frame on the page while the page appears around it. The title, the distance readout and Skip stay on top of the picture in white and turn to ink as the frame leaves them.

- **Inspired by:** Mondragon (https://mondragon4.framer.website/): the name readable from frame 0 while only the hero material performs, then settles. Also the motion standard's "one confident hero beat, then a clean hand-off": here the hand-off is the picture itself shrinking into the place the layout gave it.
- **Use when:** a landing or exhibition page has one great image whose close-up looks different from the whole (a painting, a textile, a map, a mosaic, a large photograph), and the idea is "look closer / step back".
- **Don't use when:** there is no single hero image, no source large enough for a real close-up (the close-up must be cut 1:1 from a scan at least ~15× the final display width), or the page is a tool people open many times a day.
- **Covers:** opening, micro-motion
- **Libraries:** none (plain JS, Web Animations)
- **Ground:** light and dark (both designed)

## Why it works
- **Principle:** The first two seconds should move like a camera with intent: one continuous gesture that ends exactly in the page's resting layout.
- **Surprise:** The screen opens on an extreme close-up of the hero picture that steps back until it settles into its frame on the page.
- **Generic version it avoids:** A logo fade-in followed by a hero that slides up.

## How it works
- `.op-frame` has the picture's exact aspect (`--p-aspect`) and `img.op-final` fills it. The frame is laid out in its final place; during the opening it is scaled up from its top-left corner (one more transform animation) to cover the screen, centred, and sits above the page (`z-index` while waiting/playing). Its section needs `overflow-x: clip`, because the scaled frame passes the screen's sides. That `<img>` is the page: it shows without JS (a `<noscript>` rule), under reduced motion and after the opening. The frame carries `is-waiting` in the markup, so a cold load never flashes the finished picture before the opening.
- Four crops of one scan form an image pyramid (`layers`, coarse → fine): the whole picture, a far crop, a mid crop and the close-up (1:1 with the scan). Each is a plain `<img>` at its natural size in `.op-stage`, moved only by transform + opacity: one Web Animation per layer with sampled keyframes, on the compositor.
- **Beats (2.6 s):** (1) the close-up fills the screen (300 ms hold); (2–3) two footsteps back, still full-screen; (4, the hero, 2.9× as long) the last pull-back brings the whole picture full-screen (`zoomEnd` 0.7 of the step), and from `shrinkStart` 0.26 the frame settles into its place with a long soft landing, ending exactly on `img.op-final`. Each footstep lands where its crop covers the screen at about its own pixel size. The zoom is a fixed-point exponential about `focus` in frame coordinates, so the view always stays inside the picture: no matte, no grey.
- **On top of the picture:** `over` lists elements that must stay readable while the frame covers them (title, readout, Skip). They get `.op-over` (positioned above the frame); while `.op-is-opening` is on `scope` they are white with a soft shadow, and each gets `.op-clear` (a 220 ms fade to its own ink) at the moment the settling frame has left about two thirds of it. Everything else in the first screen sits under the frame and is uncovered as it shrinks. Skip hides when the hero step starts; its space is always kept (`visibility`), so nothing shifts when it reads Replay.
- Finer layers have feathered edges (CSS mask) and hand over to the next coarser crop during the step that leaves their stop; a coarser crop stays `visibility: hidden` while the finer one above it still fills the frame, so at most two layers paint at once.
- The caption row under the frame has three parts. "Seen from" shows each label as its step plants; it follows the animation's own clock once a frame and never shows two values. In the middle is the credit, and on the right Skip, which reads Replay afterwards. Skip, any pointer press, wheel or any key (not Tab or modifiers) plays the rest in about 420 ms; it never jumps.
- The opening plays once per session (`sessionStorage[key]`); `?opening=always` forces it. A page loaded scrolled away from the frame (a reload mid-page) skips it. Replay scrolls back to the top first.
- Below, "Where to stand" walks the same crops at three distances (12 cm, 50 cm, 4 m): each picture steps back on scroll from 1.4× to its place. The timeline is a named `view-timeline` on the unclipped picture box (`.step-pic`), not on the clipped `<img>` (a `view()` on an image inside `overflow: hidden` resolves to the clip box and never moves). Only where view timelines are supported.

```js
const op = StepBackOpening.init(frameEl, {
  focus: [x, y],                                         // scan px
  layers: [{ img: wholeImg, rect: [x, y, w, h] }, { img: farImg, rect }, { img: midImg, rect }, { img: macroImg, rect }],
  labels: ['12 cm', '50 cm', '1.5 m', '4 m'],            // fine → coarse, one per layer
  readout, skip, over: [titleEl, seenEl, skipEl], scope /* default: the .op root */, key,
  durationMs: 2600, holdMs: 300, heroWeight: 2.9, zoomEnd: 0.7, shrinkStart: 0.26, startScale: 0.75, onDone });
op.replay(); op.skip(); op.finish(); op.destroy();
```

## Adapt it (knobs)
- **Type:** `--p-font-display` for the title (one or two short words, two lines in the side column), the distances and the readout; `--p-font-text` for body text (17–19 px). Nothing in the first screen is under 15 px.
- **Colour:** set `--p-ground`, `--p-ink`, `--p-ink-2`, `--p-accent`, `--p-on-ink`, `--p-line` and `--p-under` (seen for a blink before the close-up decodes) on `.op`, per theme as `html[data-theme] .op`. Sample them from the picture (`cli.mjs palette sample`).
- **Layout:**
  - Desktop: the frame spans 9 of 12 columns (8 on laptop), capped so that the frame and its caption row fit the first screen. The side column holds the dates, title, lede and CTA at the bottom, level with the caption row.
  - ≤900 px: dates and title, then the frame full-bleed, then the caption row, lede and CTA.
- **Pacing:** `durationMs` 2200–2900 and `holdMs` 240–400. `heroWeight` sets how much longer the last step is than the others; `zoomEnd` and `shrinkStart` split it between "whole picture full-screen" and "settles into place". `startScale` is the smallest close-up zoom, in css px per close-up pixel, so phones still open on big dots.
- **Content:** one source scan, cut into 2–4 crops with their rects in scan px:
  - the whole picture, ≥1600 px wide;
  - optional middle crops, each about 3× the density of the next coarser one;
  - the close-up, cut 1:1 from the scan and containing `focus`.

  Put `focus` near the middle of the picture (a focus near an edge forces bigger zooms at the start) and at the same relative spot in every crop; the close-up must cover the screen at ~1×, so cut it about 1.15× the largest screen you target (1640×1082 for 1440×900). Grade all crops identically and give one honest label per crop.
- **Never ship the demo look.** Replace the Seurat painting and its crops, the Ostrand name and all the copy ("Step back.", "Seen from", the distances), the Funnel Display / Funnel Sans pairing and the river-haze-and-shade palette. Keep the structure: full-screen close-up, footsteps back, the picture settling into its own frame, the title on top of it the whole time.

## Phone, reduced motion, hidden mount
- 390: the close-up fills the tall screen with the title over its top and the readout and Skip over its middle (where the caption row will be); the frame then settles into the full-bleed strip under the title. At rest: dates, title (68 px), the full-bleed frame, the caption row (readout, Replay), credit, lede and CTA, all on the first screen.
- Reduced motion: the whole picture at once, the readout at the last label, no Skip; the scroll crops do not move.
- Hidden mount: the opening waits for the frame's first visibility (IntersectionObserver), every layer's decode and `document.fonts.ready` (max 0.7 s). After 1.6 s it gives up and shows the picture. The close-up is posed as soon as it alone has decoded. Geometry comes from the laid-out `<img>`, never from a 0×0 box. A resize mid-play lands on the final state; a resize before the start re-poses the first frame (the frame re-covers the new screen).

## Compose
- **Root:** `.op` on the first-screen section; every `--p-*` knob is declared there (`html[data-theme] .op` for the themes), so another pattern's tokens never collide. The page keeps its own palette for everything outside.
- **Slots:** the picture + 1–3 finer crops of one scan (rects in scan px, close-up 1:1), one label per layer (≤ 6 characters), the title (passed in `over`), the caption row (readout, credit, Skip), an optional side column.
- **Per brand:** the picture and crops, all copy and labels, both faces, the palette from the picture, the focus point and pacing.
- **Motion:** only the 2.6 s opening (once per session) and Replay; any key, press or wheel speeds it up. Reduced motion: the whole picture at once.
- **Owns:** the whole screen while it plays (the frame is scaled over the page at z-index 5, `.op-over` at 6), and window pointer/key/wheel listeners until it finishes. It must be the first pattern on the page and sit in the first screen; a pattern below it must not start its own opening in the same 2.6 s.
- **Page duties:** `overflow-x: clip` on the section; no ancestor stacking context under the header; load the faces once.
- **Globals:** `window.StepBackOpening`; `init(frame, opts)` returns `{ replay, skip, finish, destroy, phase }` (`destroy()` lands on the picture and removes the resize/reduced-motion listeners and observers); `sessionStorage[key]`; `?opening=always`; Replay may `scrollTo(0)`; `.op-is-opening` goes on `scope` (default the `.op` root). Scroll stays native.
- **Budget (4× CPU, 1440):** opening 60 fps, 0.6–5.5 % dropped, longest task 53–142 ms (cold font + decode); scroll ≤ 0.1 % dropped; assets 568 KB; no WebGL.

## PALETTE-SOURCE
assets/painting.webp (Seurat, A Sunday on La Grande Jatte): parasol #7f4833, tree shade #2f3834, river haze #909391.

## Credits
- Georges Seurat, *A Sunday on La Grande Jatte — 1884*, 1884–86, oil on canvas, Art Institute of Chicago (artwork 27992, CC0). Scan: "Georges Seurat - A Sunday on La Grande Jatte -- 1884 - Google Art Project.jpg", https://commons.wikimedia.org/wiki/File:Georges_Seurat_-_A_Sunday_on_La_Grande_Jatte_--_1884_-_Google_Art_Project.jpg (public domain). `painting.webp` (border cropped), `far.webp` (scan px 7083,4417 14230×9400), `mid.webp` (scan px 11518,7161 4545×3005) and `macro.webp` (the girl in white's face, scan px 12849,7986 1640×1082, 1:1) are crops of that scan, graded as one set.
