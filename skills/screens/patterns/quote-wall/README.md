# Quote wall
Press and guest quotes set as a page of cuttings: one quote large beside its own photograph, and a loose stack of numbered proof slips carrying the pulled one-liners. The reader pulls a proof (click a slip, arrow keys, "Next proof", or a sideways swipe on the bed) and an inked roller is run down the bed. It drops onto the paper, squashes under pressure, turns as it travels and lifts off at the foot. Behind it the new quote and photograph are printed: over-dense and wet for a hand's width, settling to final density, with a faint offset of the previous sheet riding on the fresh print. Then the editor's blue pencil underlines the pulled words, across line breaks, and loops the galley number on the slip. Nothing advances on its own.

- **Inspired by:** the proof press and the brayer (hand ink roller) of letterpress and lino printing (https://en.wikipedia.org/wiki/Proof_press): one pass of an inked cylinder leaves a fresh, still-wet print behind it, and proofs come off numbered and pile up as galleys. Also newspaper front pages (https://frontpages.freedomforum.org/): the lead set large, column rules, one-liners down the side.
- **Use when:** a restaurant, bookshop, gallery, small hotel, studio or maker has real press notices or guestbook lines and wants them believed: 3–8 quotes, each with a source, a date and a photograph of the thing it talks about.
- **Don't use when:** there are only one or two quotes (set one large and stop), the quotes are vague praise with no fact in them ("Amazing service!"), there is no real photograph per quote and you won't drop the photo slot, it's product UI, or a large serif statement already sits on the same screen.
- **Covers:** quote-wall
- **Libraries:** none
- **Ground:** light and dark (both designed)
- **Presets:** `press` (light: newsprint, Libre Caslon, black prints, white proof slips, black inked roller with steel caps, blue pencil), `harbour` (dark theme: tomato-red ground, cream wide Archivo, cream slips printed in red, colour prints pinned askew, cobalt roller with copper caps, cobalt band and pencil)

## Why it works
- **Principle:** Show the evidence and the soundbite together. Let the short line a reader scans point at the exact words in the full source, and print the source with the thing it praises, so praise reads as a cutting, not a claim. The reader pulls each proof; the page never turns itself.
- **Surprise:** the change is a print run, not a slide. A roller with weight drops, squashes and rolls; the line it has just passed is blacker and a touch soft, then dries; the last quote's ghost rides faintly on the fresh paper. Then the pencil goes under the pulled words and rings the proof's number.
- **Generic version it avoids:** rounded testimonial cards with five stars and avatars sliding behind carousel arrows; auto-rotating testimonial tabs with a progress bar; the stock split-text line reveal.

## How it works
Each quote is a `.qw-sheet` holding its own photograph and quote. All sheets are stacked in one grid cell (`.qw-bed`), so the bed always has the height of the tallest sheet and nothing below it jumps. Only the sheet on show (plus the leaving one during a roll) is visible.

**The roll** runs on one `requestAnimationFrame` clock (eased by `--p-roll-ease`), which writes every part in the same frame, so nothing can drift. With bed height H and roller height h, the roller's top edge r goes from −h to H:
- the new sheet: `clip-path: inset(0 0 (H − r) 0)`, printed from the top down;
- the old sheet lies on top, masked: fully opaque from r down, and above r at `--p-offset` (about 5%) fading to nothing over about 0.24 H. That faint ghost is the offset of the previous sheet on the fresh print;
- the roller: `translateY(r)`. Its body runs its own keyframes on the roll's time: it drops from the air, squashes on contact (scaleY .8), rolls at working pressure (.93), releases and lifts off at the foot. The cylinder's ink texture (a fractal-noise layer over a glossy gradient) travels with the distance rolled, so it turns;
- the wet band: a 150 px band riding just behind the roller, clipped to the bed, with `backdrop-filter: var(--p-wet)` and a gloss line at the nip, strongest at the roller and fading upward. On a light paper `brightness(b) contrast(c)` with b = (.5 + (paper − .5) / c) / paper leaves the paper's tone alone and makes only the ink over-dense (plus a hair of spread), so each line goes down heavy and settles. On a coloured ground, where no single scalar filter holds every channel, the wet is spread and gloss only.

The seam is always the roller, so the two sheets never show at full strength at the same pixel. Duration is `--p-roll-ms` × clamp(H / 560, .85, 1.3). A pull during a roll lands it at once and starts the next from a clean page, so fast repeated clicks leave nothing half-clipped. It runs the same way every time.

**The marks:** the underline is the `<mark>` itself, a background band (`--p-mark-y`, `--p-mark-h`) with `box-decoration-break: slice`, its `background-size` going from 0 to 100% (`--p-mark-dur`), so it runs left to right across line breaks like one pencil pull. The script adds a hand-drawn loop (an SVG path, `pathLength=1`) to each galley number; the pulled slip's loop draws in 520 ms after the roll.

**The proofs:** an ordered list of slips (`button.qw-proof`, `aria-current` on the pulled one), each with its galley number, the pulled words and a normal-case source line. They lie in a loose stack (overlapping, each a fraction of a degree off square); the pulled one slides out to the left. ←/→/↑/↓/Home/End move through the stack; "Next proof" in the folio pulls the next; a sideways swipe on the bed (touch, `touch-action: pan-y`) pulls the next or previous. The bed is `aria-live="polite"` for the reader's pulls.

**Opening:** on first visibility (fonts ready, at most 1.4 s) the roller makes one pass over the empty bed and prints the first sheet, then the marks draw.

**Labels:** one deliberate spaced-caps label, the folio's section title. Everything else is normal-case sentence text.

```html
<section class="qw" data-pattern="quote-wall">
  <header class="qw-folio">name + place · h2.qw-folio-title · .qw-count (Proof x of n) · button.qw-next</header>
  <div class="qw-body">
    <div class="qw-bed" aria-live="off">
      <div class="qw-sheet" role="group" aria-roledescription="proof" aria-label="Proof 1 of 6"> figure.qw-photo (img, figcaption) · blockquote.qw-quote (p.qw-text with one <mark>, p.qw-by with cite and time) </div> × n
      <div class="qw-roller" aria-hidden="true"></div>
    </div>
    <nav class="qw-proofs"> ol.qw-stack > li > button.qw-proof[aria-controls] (.qw-proof-no, .qw-proof-pull, .qw-proof-src) </nav>
  </div>
</section>
<script src="pattern.js"></script><script>initQuoteWall({ root: document.querySelector('.qw') });</script>
```

## Adapt it (knobs)
- **Type:** `--p-font-quote` (big quote, folio name, galley numbers), `--p-font-pull` (slip pulls, press captions), `--p-font-ui` (by-lines, sources, folio). `--p-quote-size`, `--p-quote-lead`, `--p-quote-weight`, `--p-quote-stretch`, `--p-quote-track`; keep 22–34 characters per line at 1440.
- **Colour:** `--p-ground`, `--p-ink`, `--p-muted`, `--p-faint`, `--p-rule`, `--p-hair`, `--p-mark`, `--p-pencil`, slips `--p-slip`, `--p-slip-ink`, `--p-slip-edge`, `--p-slip-shadow`, per preset and per `html[data-theme]`. Take the ground from the place's own room, sign or paper, and the pencil, mark and roller from one object it is known for.
- **Pacing:** `--p-roll-ms` (1000–1200 ms for a 560 px bed, scaled by bed height), `--p-roll-ease`, `--p-mark-dur`. Nothing auto-advances; there is no timer to tune.
- **Roller and ink:** `--p-roller` (a vertical gradient reads as a cylinder), `--p-roller-sheen`, `--p-roller-cap`, `--p-roller-shadow`, `--p-roller-h`; `--p-wet` (recompute b for your paper, or blur only on a coloured ground), `--p-wet-gloss`, `--p-offset` (keep it ≤ .06: an offset, not a double print).
- **Mark:** `--p-mark-y` / `--p-mark-h` (94% / .065em is an underline; 88% / .4em a highlighter), `--p-mark-dur`.
- **Prints:** `--p-photo-filter`, `--p-photo-blend`, `--p-photo-frame`, `--p-photo-tilt` (alternates per sheet), `--p-photo-radius`.
- **Never ship the demo look:** replace Libre Caslon + Libre Franklin and wide Archivo, the newsprint `#efeee9` with blue pencil `#2c46a0`, the tomato red `#c13b25` with cobalt `#15357f`, The Net Loft and Porthwenna, every quote, publication, date and name (The Western Ledger, Coast & Table, The Sunday Gazette, Harbour Radio, the guestbook tables), the folio title "Notices & the guestbook", and all six photographs.

## Phone, reduced motion, hidden mount
At 1180 px and below the columns narrow and the folio title hides. At 760 px and below each sheet stacks quote then photo (4:3) and the roller crosses both; the proof stack becomes a row of galley numbers (46 × 52 px slips) under the bed, the pulled one raised and looped in pencil, with the pulls kept for screen readers. A sideways swipe on the bed pulls the next proof; vertical scrolling is untouched. "Next proof" stays in the folio.
Reduced motion: no roller, no wet band, no drawing; the chosen sheet swaps instantly with its marks drawn, and clicks, keys and swipes work the same.
Hidden mount: nothing is measured until a roll starts (H is read then); sheets are laid out by the grid, not the script. A ResizeObserver on the bed lands a running roll when the width changes; the opening waits for first visibility (IntersectionObserver). Without JavaScript the first sheet shows and the slips are inert.

## Compose
- **Root:** `.qw` (all classes `qw-`). Marker `data-pattern="quote-wall"` only; never select on it.
- **Slots:** folio (name, title, Proof x of n, Next proof); bed of 3–8 sheets, each with a photo tied to its quote (or no photo slot at all), the quote with one `<mark>`, and a normal-case by-line; one proof slip per sheet in the same order (galley number, pull, source); the roller.
- **Tokens:** see `pattern.json` → contract.tokens (colour, slips, type, mark and pencil, prints, layout, roller and ink). All on `.qw`; dark/light variants under `html[data-theme]`.
- **Motion:** the opening print, the roll on every pull (roller body, wet band, offset), the marks drawing, the slip sliding out. Reduced: instant swap, marks drawn.
- **Owns:** arrow keys / Home / End inside the proof stack and sideways swipes on the bed. No timer, no auto-advance, no scroll hijack, no pin.
- **Globals:** nothing outside `.qw` in CSS (the demo alone sets `.qw { min-height: 100vh }` and html `color-scheme`); the Google Fonts link in the head. `window.initQuoteWall(opts) → { destroy(), select(i) }`; one requestAnimationFrame loop only while a roll runs; destroy() removes every listener, disconnects both observers, cancels the roll and removes the roller parts, wet band and pencil loops it built.
- **Budget:** 441 KB assets (six WebP photos), no WebGL. Opening at 1440, CPU 4× slower, DPR 2, busy machine: press 3% frames dropped, longest freeze 33 ms, 52 ms blocking in one long task; harbour 1%, 33 ms, 0 ms. The roll is one rAF loop (clip-path, mask-position, transforms) and one backdrop-filter band, only while rolling.

## PALETTE-SOURCE
- `press`: the newsprint ground `#efeee9` is a cool, slightly grey paper so the grayscale prints multiplied onto it read as halftone on newsprint; ink `#141312`; the mark `#2c46a0` is an editor's blue pencil (dark theme `#9fb2ff` on `#161614`).
- `harbour`: the ground `#c13b25` is the red of a harbour buoy and the tomato in the stew; ink `#fff3e2` is the cream of a sun-faded hull; the roller and the band `#15357f` are the cobalt of a painted fishing boat. Three colours at full strength, no near-black; the proof slips are the cream printed in the red. Light theme: cream `#fbf1e4` with red ink `#a92f1c` and a faint cobalt band.

## Credits
- *Frozen fresh mackerel*, Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Frozen_fresh_mackerel.jpg), CC0 1.0. Resized, WebP, as `assets/mackerel-on-ice.webp`.
- *Amalfitana Fish Stew – Tavola Di Famiglia 2026-02-27*, Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Amalfitana_Fish_Stew_-_Tavola_Di_Famiglia_2026-02-27.jpg), CC0 1.0. Cropped, resized, WebP, as `assets/fish-stew-table.webp`.
- *St Ives Habour July 2026 02* by ArildV, Wikimedia Commons (https://commons.wikimedia.org/wiki/File:St_Ives_Habour_July_2026_02.jpg), CC BY-SA 4.0. Cropped 4:5, resized, WebP, as `assets/boats-on-the-sand.webp`.
- *St Ives, Harbour Boats* by Lewis Clarke, geograph.org.uk via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:St_Ives_,_Harbour_Boats_-_geograph.org.uk_-_2499685.jpg), CC BY-SA 2.0. Cropped 4:5, resized, WebP, as `assets/boat-in-at-low-tide.webp`.
- *Fishing boats in Newlyn harbour (7337)* by Nilfanion, Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Fishing_boats_in_Newlyn_harbour_(7337).jpg), CC BY-SA 4.0. Cropped 4:5, resized, WebP, as `assets/boats-in-harbour.webp`.
- *Brick-oven-thumbnail*, Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Brick-oven-thumbnail.jpg), CC0. Cropped 4:5, resized, WebP, as `assets/the-stove.webp`.
- Libre Caslon Display and Libre Caslon Text (Impallari Type), Libre Franklin (Impallari Type) and Archivo (Omnibus-Type), SIL Open Font License, loaded from Google Fonts (https://fonts.google.com/).
- All code written for this pattern; no libraries.
- All copy, the restaurant, the place, the publications, critics and guests are fictional.
