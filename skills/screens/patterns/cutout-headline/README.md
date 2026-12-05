# Cutout headline
A huge two-line headline woven through a cut-out photograph: one line behind the subject, one in front of it, with a pointer-driven light that casts the subject's soft shadow onto the wall and the type, then a pinned scroll story: one continuous push-in with annotations, and the material rising over the subject into the closing.

- **Inspired by:** Motion Sites "shadow 3D" (https://motionsites.ai/?prompt=shadow-3d) — the cut-out figure with the headline passing behind and in front of it on one saturated ground; here with a real cast shadow, a pleat-fold opening and a scroll story.
- **Use when:** one strong object or person carries the page (exhibition, product launch, portrait, event) and you have a clean cut-out photograph with a short, two-line headline.
- **Don't use when:** there is no clean subject photo, the headline is longer than about 14 letters per line, or the page must be calm (dense product UI, docs).
- **Covers:** cutout-headline, opening
- **Libraries:** none
- **Ground:** light and dark (both designed)

## Why it works
- **Principle:** Put the subject and the type in the same physical space so one passes in front of the other; depth makes a headline an object.
- **Surprise:** One headline line runs behind the cut-out photo and one in front, with light casting real shadows on both.
- **Generic version it avoids:** A big headline set over a darkened full-bleed photo.

## How it works
Layers on a sticky stage: wall + light pool / back line / the back line's shadow / the subject's pre-blurred cast shadow / the cut-out / the front line and its shadow / (optional) a recoloured copy of the front line clipped to the subject outline / notes / material layer with its own lamp / closing / header.
- Opening (< 2.2 s): the light swings in (2.6 s cubic-out); each letter unfolds from an accordion pleat (`perspective rotateY`, alternate letters opposite, 1000 ms expo-out, 45 ms stagger; back line at 90 ms, front at 320 ms, after the font loads and the subject image has decoded, so the first frames do not stutter). The shadows land last (from 1.6 s, 900 ms), so nothing heavy is composited during the opening.
- Pointer moves the light; shadows move away from it, layers parallax by depth (none on phone). Without a pointer the lamp swings slowly, so the shadows visibly travel.
- Scroll beats (share of the pinned length), one continuous move: front line drops behind the subject .03–.11, both lines fold shut .10–.20, camera push-in .06–.42 that keeps drifting in (`drift`) until the material covers the subject, notes one after another on hairline leaders (desktop: labels in the free side of the wall; phone and portrait: a caption panel along the bottom edge paired with its dot by timing, no long leader through the photo), the material rises from below .60–.80 like cloth drawn up over the steel: a gathered, scalloped top edge and pleat shading that relaxes flat as it settles (its pattern lags its edge; the subject lifts more slowly), closing words rise into place .78–.82 and the header comes back. A scroll-held frame is never a half-folded word: only the time-driven opening folds.
- Only transform and opacity change per frame; layout is read on resize only. The lit wall and the material's lamp are gradients drawn once per resize into small canvases (about 0.42 of their box) and moved as textures (no blend modes, no full-screen raster); the dark cast shadow is baked to black once, not filtered per frame; the material's gathered edge is clipped in a 20 px strip only. Settled letters drop their 3D transform, so a resting line is one layer.

## Adapt it (knobs)
- **Type:** `--p-font-display` (a wide, heavy grotesk with a width axis; demo: Archivo 800 at `wdth` 125), `--p-display-weight`, `--p-display-stretch`, `--p-span` (back line width as a share of the stage, .8–.95). Keep both lines short (5–7 letters) and lowercase or caps, never mixed.
- **Colour:** `--p-ground`, `--p-ground-edge`, `--p-light`, `--p-ink`, `--p-ink-back` (match `--p-ink` so both words read as one headline), `--p-ink-on-subject` (only with `recolour`: use the ground colour), `--p-shadow`, `--p-cast` (subject shadow strength, .4–.8), `--p-pool` (light pool diameter), `--p-closing-shade`. Take them from the brand's material, not from the subject.
- **Layout:** `--p-back-y`, `--p-front-y` (line tops as a share of the stage), `--p-front-scale` (front line size against the back line, 1–1.4; use it when the front word is shorter), `--p-subject-h`, `--p-subject-top`, `--p-subject-x`, `--p-subject-ratio` (the cut-out's width / height); place the subject so it covers only part of one or two letters of the back line (the word must still read), and set again per breakpoint (the demo has phone, portrait tablet and short-height values).
- **Pacing:** `--p-scroll` (pinned length, 280–360svh; shorter rushes the notes); init options `beats` (the windows above), `camera` / `cameraPhone` (`{x, y, scale, to:[x, y]}` on the subject; one stop reads as one move, a second stop adds a pan), `drift`, `light` (rest position), `fold` (pleat angle, 86°), `perspective`, `shadowIn` (ms), `recolour` (default off).
- **Recolour (optional):** with `recolour: true` the front line takes `--p-ink-on-subject` inside the subject. Use it only where the silhouette is smooth where the line crosses it; armour, hair or hands cut the letters into jagged pieces, and a plain light line with its shadow reads better. `--p-outline` is then the subject's silhouette as a CSS `polygon()` in % of its box (CSS masks need CORS and fail from file:// and srcdoc). Trace it from the cut-out's alpha: skimage `find_contours(alpha, 0.5)`, keep the longest, `approximate_polygon(..., 0.6)` px, write points as percentages (about 300 points).
- **Content:** a clean cut-out WebP (feathered, decontaminated edges, subject bleeding off the bottom), its pre-blurred shadow (silhouette in the light theme's `--p-shadow` colour, so it tints the type instead of greying it; baked to black once in JS for the dark theme; 12% margin left/right/top, blurred about 2% of its width), a material image for the rise and the closing, 2–3 notes with `data-x`/`data-y` on the subject, a two-line headline.
- **Never ship the demo look:** change the Archivo display face, the crimson velvet palette (#901838 / #77102e / #f3eeec), the "Pleated Steel" / "Ostrand Collection" copy, the armour cut-out and the velvet image.

## Phone, reduced motion, hidden mount
- 390: the helmet crown crosses the foot of "pleated" (the word still reads), the front line is set 1.36× (`--p-front-scale`) across the visor, the lede sits in a solid caption panel along the bottom; the nav reduces to Tickets, no parallax; notes take the same bottom panel, the dot on the detail lights with it; the closing stacks.
- Reduced motion: no opening, pointer or pin (`.ch--still`): hero in its final state, notes as a grid below it, closing as a plain section on the velvet.
- Hidden mount: nothing is set up at 0×0; a ResizeObserver and an IntersectionObserver start the opening on first real size and visibility, and every resize re-measures.

## Compose
- **Root:** `.ch` (a tall section: 100svh + `--p-scroll` of sticky stage); every `--p-*` knob is declared on it, dark values on `html[data-theme="dark"] .ch`. No rules outside the root; the demo's html/body styles live in demo.html.
- **Slots:** back line (one word, 5–7 letters) and front line (4–6) in `h1.ch-head`; the subject cut-out `img.ch-subject.ch-box` (feathered alpha, bleeds off the bottom, aspect in `--p-subject-ratio`); its pre-blurred cast `img.ch-cast` (12 % margins, `--p-shadow` colour); the material image (≥ 2400 px) for the rise and closing; 2–3 `.ch-note` with `data-x/y/in/out` (+ `-phone`) and a short label; optional lede `.ch-fade` and header `.ch-bar`; the closing (2-line title, info, CTA).
- **Per brand:** display face and words, palette from the brand's material, all copy, the cut-out + shadow, the material image, note positions, subject placement and `camera` stops. Never ship the armour, velvet, Archivo or crimson.
- **Motion:** opening < 2.2 s on first visibility; pointer light; pinned scrub inside the root. Reduced motion: `.ch--still`, a plain page.
- **Owns:** page scroll while pinned (330svh by default), pointermove over the stage, a rAF loop while visible. Put at most one pinned story per page and none directly above or below it.
- **Globals:** `window.initCutoutHeadline(root, opts)` returns `{ destroy }`; passive window scroll listener; MutationObserver on `<html>` data-theme/class; `document.fonts` loadingdone; Resize/IntersectionObserver on the stage. `destroy()` removes them all. Scroll stays native (CSS sticky).
- **Budget (4× CPU, dpr 2, 1440):** 60 fps median; opening/pointer 0–1.5 % dropped, scroll story 0–4 %; long tasks ≤ 170 ms only at page load; assets 476 KB; no WebGL.

## PALETTE-SOURCE
assets/velvet-1500s.webp (Met 227220, silk velvet): sampled #961938 81%, #77102e 19%; quantiles #6f0a2a / #821131 / #901838 / #9d1c3c / #a52544. The steel subject stays achromatic; all colour comes from the cloth it imitated.

## Credits
- `field-armor-cutout.webp` and `armor-shadow.webp` (derived): Field Armor, German (Nuremberg), ca. 1525, The Metropolitan Museum of Art, Rogers Fund 1904, image DP345352, https://www.metmuseum.org/art/collection/search/22001 — Public Domain (Met Open Access). Cut out and shadow derived for this demo.
- `velvet-1500s.webp`: Piece, silk velvet, 16th century, The Metropolitan Museum of Art, Fletcher Fund 1946, image DP250067, https://www.metmuseum.org/art/collection/search/227220 — Public Domain (Met Open Access). Cropped.
- Font: Archivo (Omnibus-Type), SIL Open Font License, via Google Fonts.
