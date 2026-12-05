# Panel stack
Full-viewport panels that slide up over the previous one on a shared hairline grid; the covered panel recedes, photos move inside their frames.

- **Inspired by:** Nika Stern (https://nikastern.framer.media/?active-discipline=image-making) — sheets rising over the last on a hairline column grid, column labels on grid lines, a name broken across columns.
- **Use when:** a portfolio, studio or small-service site with 3–6 distinct chapters, each worth a full screen, and real photos.
- **Don't use when:** long reading pages, dense product UI, or content that needs free scrolling back and forth (forms, docs); fewer than 3 chapters.
- **Covers:** scroll-story, site-pacing, page-transition
- **Libraries:** Lenis 1.3.30 (optional smoothing; the stack runs on native scroll without it)
- **Ground:** light and dark (both designed)

## Why it works
- **Principle:** Depth through order: each new panel physically covers the last, so the sequence reads as a pile you are working through.
- **Surprise:** The covered panel recedes while photos keep drifting inside their frames under the hairline grid.
- **Generic version it avoids:** Sections separated by alternating background colours.

## How it works
`.ps` holds `.ps-panel` sections (sticky) each with one `.ps-sheet`. Panels taller than the viewport scroll to their end, then hold (`top = viewport − height`, set by pattern.js).
Every sheet starts with an empty band, `--p-tab-h` tall, that holds only its chapter label (`.ps-tabs > .ps-tab`, in grid column `(n mod cols) + 1`, which pattern.js writes as `--p-tab-col`). As panel *n* travels from the viewport bottom to the top (one viewport of scroll), only that column of its band, the chapter tab, reaches the band's top edge, with rounded corners (`--p-radius`). The rest of the edge sits one band lower and closes flat as the sheet lands (`(1 − p)^0.7`). The cut stays inside the empty band, so it never crosses the slate, a label or a button. Meanwhile panel *n−1* scales to `--p-recede-scale`, lifts by `--p-recede-lift` and darkens to `--p-recede-shade`.
Every sheet draws the same `.ps-lines` column rules at the same x positions, but only through its band and slate (`--p-tab-h` + `--p-slate-h`). The columns read as one rail across the stack, and the tab visibly takes one of them. The rules stop above the content: rules running through headlines and copy read as noise, and masking them around text broke them into stubs. The recede defaults to lift plus shade at scale 1, so the covered sheet's rail stays on the same x as the incoming one. (`.ps-mask`, the sheet's own ground behind a block, is still there for anyone who extends the rules down.)
There is no fixed header: under its band, every sheet carries its own `.ps-row.ps-slate`: a wordmark, a plain place label and one action, which sits in the last column. Nothing floats over text during a handover; the slate rides in with its sheet. Labels are plain text, not boxes: `.ps-tag` for places and `.ps-cap` for captions, which sit under each photo frame (two short lines).
`.ps-frame` photos travel ±`--p-drift` of the frame height while the frame crosses the viewport, and keep moving while their sheet is covered. A frame can also set `--p-settle`: it arrives that much larger and eases to scale 1 as its sheet lands (`1 + settle·(1 − p)²`). Use it on photos that fill a sheet, because a full-sheet photo barely shows its drift while the whole sheet is moving. Both are read per frame, so a single frame can set its own values. `.ps-sheet > .ps-frame.ps-bleed` is a full-sheet photo under the lines and copy; add a scrim on the sheet for legibility. The last sheet can end in a photo strip that fades in from the ground at its top (a `mask-image` feather), with the booking text in the last column over its dark top, so the page closes on a picture and never cuts hard into it.
Opening, once the page has a size: the first sheet is dealt in like every later one.
- It rises from below over `--p-ground` (1050 ms, ease-out), with its tab standing proud.
- Two ground-coloured pieces cover the band outside the tab, with the tab's rounded corners cut in.
- The band closes flat as the sheet lands: the pieces shrink to the top (700–1060 ms).
- It uses transforms only, and the sheet's animation fills backwards only, so the recede can still transform it later.
- While the sheet is dealt, the later sheets stay hidden (`.ps-dealt` lifts this at the end of the deal, at the first scroll, or at once under reduced motion). They sit below it anyway, and the moving sheet would otherwise stack its text over theirs.
- Then the rail draws, the name rises line by line (1 s, 130 ms apart), the hero opens by clip, the labels fade in, and the hero photo pushes in slowly (scale `--p-push` 1.22 → 1 over 9 s).
The page's first motion is the signature itself, not a separate reveal.
Per frame only transform, opacity and clip-path are written, and the clip is built from cached widths, so no layout is read. All positions are measured on resize (ResizeObserver). Sheets carry no `border-radius`, and nothing has a standing `will-change`. Radius plus transform on the covered sheet, or layers held on every sheet, frame and shade, made the compositor drop frames in a click-scroll. Lenis starts at the first wheel, touch, key or pointer press (or after 2.6 s), never during the opening.

```html
<main class="ps ps-opening" id="stack"> <section class="ps-panel ps-panel--a"><div class="ps-sheet"><div class="ps-lines"></div><div class="ps-tabs"><span class="ps-tab"><b>02</b> Chapter</span></div> … </div></section> … </main>
<script src="pattern.js"></script><script>initPanelStack(document.getElementById('stack'));</script>  <!-- at the end of body: the first measure lands in the first layout, before first paint -->
```

## Adapt it (knobs)
- **Ground:** `--p-ground` (default `--p-b-bg`) is what shows above the first sheet while it is dealt in; set it to the page colour.
- **Settle:** `--p-settle` on a frame (0 by default; .1–.15 for full-sheet photos; above .2 it reads as a zoom effect).
- **Band and slate:** `--p-tab-h` (30 px; 28 on phone) is the empty band holding the chapter tab. 24–40 px works: below 20 the tab stops reading as one, and above 48 the sheet looks like a folder. `--p-radius` (8 px) rounds the tab and the sheet's top corners. `--p-slate-h` (56 px) is the row under the band: one wordmark, one place label and one small action.
- **Type:** `--p-font` (one grotesk with a heavy weight), `--p-display-size` (the name must fit 3 of 4 columns at 1024 and 1440; measure it), `--p-title-size`. Keep to three text sizes plus display (12 for labels and captions, 14 for small copy, 17 for body).
  - Titles are one element (`Salt<br>at sunrise`): line 1 sits on a grid line in `--display`, and line 2 hangs in by `--p-indent` (default one column) in `--tone`.
  - Check that every title breaks on exactly two lines at 1024 and 1440.
  - On a full-bleed photo sheet, set `--display`/`--tone` to light values on that panel.
  - The name's second line drops by `--p-name-step`, so the two lines never touch.
- **Colour:** there are two grounds. `--p-a-bg/ink/display/tone/line` is a saturated mid tone sampled from the brand's photos, with a dark ink and a light tone. `--p-b-*` is the near-black second ground with one warm tone. Override both under `html[data-theme="dark"]` with a deeper ground; `--p-shade` is the recede colour.
- **Pacing:**
  - `--p-recede-scale`: 1 by default. Below 1 the covered grid slides off the shared columns; .96–.99 at most.
  - `--p-recede-lift`: 0–.08.
  - `--p-recede-shade`: .4–.7.
  - `--p-drift`: .04–.1.
  - One handover is one viewport of scroll; don't make panels shorter than the viewport.
- **Content:**
  - 3–6 chapters, each one statement plus photos or a list;
  - a two-part name;
  - 4–7 real photos graded as one set;
  - one short chapter label per tab;
  - plain list lines under a column label. Numbered rows in every chapter read as template.
  - Fill the columns: put the index or copy beside the hero, captions under frames, and lists in their own columns.
- **Never ship the demo look.** Change all of these for every brand:
  - the mustard ground #d4a72c with the #16130c ink and the #7a2a12 rust tone, and its #5e3a0e dark variant with the #f3e8c8 / #f0c24a colours;
  - the #141210 / #0d0c0b black grounds with the #e2b43c / #e9bd45 tones;
  - the #f2d77e photo-sheet tone;
  - Schibsted Grotesk;
  - the "Dry Lake Locations" copy (Salt at sunrise, Off the highway, How a scout works, See the three places, One day rate plus mileage);
  - the Highsmith desert photos.

## Phone, reduced motion, hidden mount
At ≤700 px:
- the grid drops to 2 columns and the band to 28 px;
- the name goes full width, the hero photo sits under it, and the chapter index stays visible under the caption;
- the places fit one screen: the big frame at 16:10, then two 3:4 frames side by side, with second caption lines hidden;
- the scrim on the photo sheet deepens at the bottom so the caption and facts card stay legible;
- the places sheet keeps 40 px under its captions, so the next sheet's tab does not reach them before they have been read;
- the booking text runs the full width, on the same edge as the lists;
- the slate keeps the wordmark and the action, and drops the place label.
The handover and recede still run, as one transform and one clip per frame.
Reduced motion: no opening, no clip, no recede, no drift, no Lenis; panels simply scroll over each other in their final state.
Hidden mount: nothing is measured or started at 0×0. The opening waits for a real size (and fonts, at most 500 ms), and ResizeObserver re-measures stick points and column edges on every resize.

## Compose
- **Root:** `.ps` (all classes `ps-`). `initPanelStack(root, opts)` returns `{refresh, destroy, lenis}`.
- **Slots:** a two-part name (two `.ps-line`, each fits 3 of 4 columns at 1024/1440); 3–6 `.ps-panel > .ps-sheet` chapters, each ≥ one viewport; one nowrap tab label per sheet (one column wide); a slate (wordmark, place, one action); two-line titles (`A<br>B`, exactly two lines at 1024/1440); 4–7 real photos graded as one set (full-bleed ≈ 1760 px); two-line captions.
- **Tokens:** grid (`--p-cols`, `--p-margin`, `--p-pad`, `--p-line-w`), handover (`--p-recede-*`, `--p-drift`, `--p-tab-h`, `--p-shade`), type (`--p-font`, `--p-display-size`, `--p-title-size`), the two palettes `--p-a-*` / `--p-b-*`, per-frame `--p-push`, `--p-push-origin`, `--p-settle`. All declared on `.ps`.
- **Per brand:** the typeface, both palettes sampled from the brand photos, all copy, the photos, the chapter structure and tab labels, the closing strip photo.
- **Motion:** opening (sheet 1 dealt in ≈ 1.05 s, name rises, rail draws, 9 s hero push-in) and the scroll handover per panel (tab clip, recede, drift). Reduced: panels scroll over each other in their final state.
- **Owns:** page scroll through the stack (sticky panels, one viewport per handover) and wheel smoothing. Put other sections before or after the stack, never inside it; no ancestor of `.ps` may have `overflow` or `transform` (breaks sticky).
- **Lenis:** starts its own instance lazily (first wheel/touch/key/pointer or after 2.6 s). If the page already runs Lenis, pass it: `initPanelStack(root, {lenis: pageLenis})` (the stack only listens to it, never destroys it); `{lenis: false}` for native scroll. Never let two Lenis instances run.
- **Globals:** `html.ps-js` class; window scroll/resize listeners, a ResizeObserver on the root, a document click listener for `a[href^="#"]` when `anchors: true` (writes `history.replaceState`), a reduced-motion matchMedia listener. `destroy()` removes them.
- **Budget:** 580 KB assets, no WebGL; at 4× CPU throttle longest task 96 ms, 12.4% dropped frames (1440×900 (2 runs) opening 60 fps, 0% dropped, no long tasks; wheel scroll-through 60 fps median, 0–12.4% dropped (worst frame 67 ms), no long tasks. 390×844: opening 5% dropped with 2 long tasks (longest 96 ms), scroll 0% dropped. Busy shared machine (load ≈ 5), so dropped % is an upper bound.).
## PALETTE-SOURCE
- **Ground:** the yellow of the Salt Flat water tank in loc-tower.webp (LCCN2014631682; median #d0bb5f in light, #aa9a4d in shade), pushed in saturation toward ochre to the mustard #d4a72c so it carries a near-black ink (#16130c).
- **Tone:** #7a2a12, the rust of the Desert Air Motel sign in loc-motel.webp (LCCN2014631236; #95655c lit, #63443a shade) deepened for contrast on the mustard (5.5:1).
- **Dark theme:** #5e3a0e is the mustard taken down toward burnt umber, so it does not go olive.
- **Black:** #141210 (#0d0c0b in dark) is the darkest shadow of the set taken down.
- **Black-ground tone:** #e2b43c is the mustard lifted.

## Weight
The six photos total about 580 KB (WebP; a median denoise before resizing, except the dusk photo, which is exported without it at q70 so it stays crisp). That is over the 400 KB soft budget and under the 600 KB hard one: the full-bleed salt (1760 px, 198 KB) and the dusk strip need the pixels.

## Credits
All photographs: Carol M. Highsmith, Carol M. Highsmith Archive, Library of Congress; public domain (no known restrictions). Via Wikimedia Commons (https://commons.wikimedia.org/wiki/…), cropped (the café to 3:4), denoised, graded as one set (S-curve, lifted blacks, split tone, warmth evened, midday blue skies pulled pale and dusty so they sit with the sunrise and dusk photos) and converted to WebP.

| Asset | Title (Commons file page) |
|---|---|
| loc-road.webp | File:One of many long, straight, black roads in California's Death Valley LCCN2013631064.tif |
| loc-salt.webp | File:View from Badwaer Road in Death Valley National Park in California LCCN2013631101.tif |
| loc-dusk.webp | File:Sunset over the desert and Funeral Mountains just outside Death Valley National Park in California LCCN2013631103.tif |
| loc-motel.webp | File:Sign for the Desert Air Motel in Marathon, Texas LCCN2014631236.tif |
| loc-tower.webp | File:Long-abandoned water tower in the ghost town of Salt Flat along the road carrying U.S. Highways 62-180 near the New Mexico border in Hudspeth County, Texas LCCN2014631682.tif |
| loc-cafe.webp | File:The closed-for-business, 1929-vintage Salt Flat Cafe and bus stop along the road carrying U.S. Highways 62-180 near the New Mexico border in Hudspeth County, Texas LCCN2014631676.tif |
