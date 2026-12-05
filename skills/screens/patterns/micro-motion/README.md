# Designed micro-motion for a shop
A small, real piece of shop UI where every interaction is designed: press, hover, list focus, menus, numbers and add-to-bag all move with one consistent physics.

- **Inspired by:** Oryzo (https://oryzo.ai/) — chase-the-target damping for markers and pointer followers, sibling dim (focus by subtraction), one material colour for every interactive accent, exits faster than entrances.
- **Use when:** a product page, shop, booking or catalogue needs the small interactions to feel finished: a nav, a product with options and a price, a list of items, a bag or cart, a phone menu.
- **Don't use when:** the page is a long scroll story with no controls, or a dense admin tool used all day (keep press and roll, drop the follow preview and loupe).
- **Covers:** micro-motion, opening
- **Libraries:** none (plain CSS + Web Animations API)
- **Ground:** light and dark (both designed)

## Why it works
- **Principle:** Every interaction says something true about the product (size, material, quantity), so the motion is information, not decoration.
- **Surprise:** The product hangs at true relative size with a dimension line; the add-to-bag flight lands in a bag that reacts.
- **Generic version it avoids:** A product card grid with hover lift and a toast on add-to-cart.

## How it works
- Markers and followers never replay keyframes: `track`, `follow`, `loupe` and `glow` chase a target with a frame-rate independent lerp (`1-exp(-k·dt)`), so every move is retargetable mid-flight. The nav marker damps its two edges separately and stretches as it travels.
- Hover is pointer-event driven (`pointerType === 'mouse'`), never `:hover` media, so a tap never leaves a list stuck dimmed. `dim` keeps the row under the pointer and steps the others back to `--p-dim`; `follow` shows that row's picture near the pointer, lagging and tilting with speed; `init(root, { follow: { lane } })` keeps it inside a lane (the list's empty middle) so it never covers titles or prices.
- Press is a 110 ms scale to `--p-press`; hover in 160 ms, out 110 ms. Moves (seg ring, rows) 340 ms `--p-ease-move`; size changes 640 ms; sheet and menu in 440 ms, out 280 ms. No overshoot anywhere. Corners are cut square (`--p-radius` 2px): controls read as seals, not pills.
- `seg` on `.mm-seg.mm-seg-ring` makes options into cards (a to-scale sheet, a frame swatch) with one ring that slides between them on transform only; plain `.mm-seg` is an inverted-label segment. A tap highlight never shows; every card presses.
- `roll` slides only the digits that changed (up for more, down for less); `swap` rolls a button label. In both, old and new travel as one strip on the same curve (420 / 380 ms), so they touch but never overlap mid-flight. `fly` sends a FLIP clone of the product into the bag on an arc (x and y on different curves) and resolves on landing, then the count rolls.
- The product hangs on a wall: each size at its true scale against the others (`--s` = height / largest height; the largest is the default, so it fills the wall), centred on the page and fitted in JS between the label and the hung title, so the largest, framed, never reaches the caption. A dimension line (bar `scaleY(--s)`, ticks at its ends, the number rolls) and the print's own title set vertically beside it ride the sheet's edge through CSS vars, on the piece's 640 ms curve, so they stay in register mid-change. A frame is built outward from the sheet's edge: the wood grows from the sheet's size to its own (`transform: scale`, factors set in JS from the sheet's box, so it stays on the compositor), then the mat, then its shadow settles; the black wood is a cross-faded layer, never a repainted colour; it leaves faster.
- The options sit in a full-bleed band in the print's Prussian (`--p-band`), wiped on like the print's own bokashi: a clean top edge with a 26 px lighter lip, no grey smear. Inside it the ink tokens are re-pointed to paper, so the same cards and ring work on the dark band; Add is the one red filled square (`--p-fill`, the seal).
- `menu` grows a panel out of its button's own box and corner radius (clip-path from the button rect) and leaves by fading in place in 160 ms; `set(false, { instant: true })` when an option was chosen, so nothing pale hangs over the change it caused; `sheet` is a side sheet on desktop and a bottom sheet at ≤ 640 px with blocker, Esc and focus return (the demo adds the Tab trap). `flip(els, mutate, {lift})` animates any layout change (filter, reorder, remove), interruptible. Filtering never blanks the list: the list changes at once, leaving rows stay as ghosts fading in 120 ms under the rows that travel; a reorder clears the dim first so no translucent rows cross.
- Opening (once, ~3 s, nothing blank): from 0 ms the band is wiped up from its bottom edge (clip-path, 900 ms) while its contents rise; at 100 ms the dimension line measures out the sheet's height from its centre; at 300 ms the print comes down as a window sliding down while the image counter-slides (transform only); at 900 ms the vertical title is written top to bottom the same way; the title rises in its mask; from 1.1 s the loupe glides over the print once to show what hover does.

```js
MicroMotion.init();                       // wires .mm-track, .mm-dim, .mm-follow-zone, .mm-glow, .mm-loupe-zone, .mm-roll
MicroMotion.roll(el, 134); MicroMotion.swap(label, 'Added');
await MicroMotion.fly(img, bagBtn); MicroMotion.seg(el, i => ...);
MicroMotion.menu(btn, panel); MicroMotion.sheet(panel, { blocker, closeBtn });
MicroMotion.flip(rows, () => reorder(), { lift: true }); MicroMotion.loupe(zone).glide(points, 2000);
```

## Adapt it (knobs)
- **Type:** `--p-font-display`, `--p-font-text` (demo: Rethink Sans). Keep the small set of sizes (13 / 16 / 20 / 24 / 34 / 50 / 76) and tabular figures on prices so rolls never shift width.
- **Colour:** `--p-ground`, `--p-wall`, `--p-ink`, `--p-ink-2`, `--p-line`, `--p-accent`, `--p-band`, `--p-band-2`, `--p-on-band`, `--p-fill`, `--p-on-fill`, `--p-glow`, `--p-shadow` per `html[data-theme] .mm-root`. Ground stays near neutral so the product is the colour; band, fill and accent come from the product (demo: the print's Prussian band and its seal red). Only one filled control per view (Add, Check out); choices are cards with a ring.
- **Pacing:** `--p-dur-press` (90–130), `--p-dur-hover` / `--p-dur-unhover` (exit always shorter), `--p-dur-move` (280–400), `--p-dur-enter` / `--p-dur-exit` (sheet; ≤ 500), the eases, `--p-dim` (.3–.5), `--p-press` (.96–.98; cards .99). Never add a bouncy bezier.
- **Layout:** `.hero` is a column: the wall (stage with the label laid over its left side) and the band with options and the buy row, all on the first screen at 1440 and 1024 (at ≤ 1180 the price stacks over Add; at ≤ 1000 the order is wall, band, label). Real sizes go in the `SIZES` table (height in cm drives scale and label).
- **Content:** product images (one large enough for the loupe at 2×), a list of items with a thumbnail, price and category, real prices and options; option swatches that show the option (the product at each size, each finish).
- **Never ship the demo look:** replace the Ōban print room, the Hiroshige prints, all copy ("Ten views in stock", "Sakasai Ferry", the Kiyosumi address), the Rethink Sans / Noto Serif JP pairing and the gallery-white / Prussian / seal-red palette. Keep the physics.

## Phone, reduced motion, hidden mount
- 390: the nav becomes a Menu button whose panel grows from it; the first screen holds the wall, the band with size and frame cards, and the price with Add (no sticky row); the title and story follow; the bag is a bottom sheet; the loupe works on press and hold; the follow preview is off (no hover). Press, roll, swap, fly and FLIP stay.
- Reduced motion: final states only. No opening, no glide, no flights, no FLIP; numbers and labels change in place; the dim and marker change without travel.
- Hidden mount: the opening waits for an IntersectionObserver on the wall with a non-zero box, plus image decode and fonts (≤ 450 ms). Measurements are re-read on resize; nothing is sized at 0×0.

## Compose
- **Root:** `.mm-root` (any element; the demo uses it on the whole shop). Every `--p-*` token is declared there, themes as `html[data-theme] .mm-root`, so another pattern's tokens never collide. Nothing in pattern.css styles html, body or bare elements.
- **Slots:** one product picture (≥ 2× shown width, for the loupe), name + label + optional vertical title, the `SIZES` table (real heights in cm drive the to-scale wall), option cards with swatches that show the option, price + one filled Add, optional list rows (`data-mm-img` thumbnail, title, category, price) and the bag sheet.
- **Per brand:** both faces, the palette from the product (band, fill and accent; ground stays near neutral), all copy, the pictures, sizes/options/prices, the finish swatches. Keep the physics and the tokens' timings.
- **Motion:** the ~3 s opening once on first visibility (demo-driven), then only interaction motion: press, hover, dim, follow, loupe, the 640 ms to-scale size change, frame build, ring, rolls, flight, menu, sheet, FLIP. Reduced motion: final states, numbers change in place.
- **Owns:** the pointer over the picture (loupe; touch press-and-hold, `touch-action: pan-y`) and over the list (follow preview); Escape while a menu or the sheet is open; fixed layers at z 30 (follow), 50 (blocker), 55 (sheet), 60 (menu), 70 (flight clone). A neighbour must not use those z-indexes for fixed UI, and no ancestor of the menus/sheet/follow may set transform, filter or contain.
- **Globals:** `window.MicroMotion`; `init(root, { follow: { lane } })` returns an api with `destroy()` (listeners via AbortController, observers disconnected); `menu()`/`sheet()`/`seg()`/... return `destroy()` too. `menu`/`sheet` listen for document Escape; `fly` appends its clone to `body`. Scroll stays native. Demo-only (do not copy blindly): resets, html background, the `mm-pre` opening class on html, the window scroll spy, document pointerdown, the bag Tab trap.
- **Budget (4× CPU, 1440):** every interaction 60 fps median, worst frame 17–33 ms, ≤ 2.4 % dropped, no long tasks; the opening's 2 long tasks (≤ 200 ms) are the hidden first layout. Assets 360 KB (10 prints); no WebGL; fonts from Google Fonts.
- **Composing:** one per page; it wants the first screen (wall + band + Add at 1440 and 1024). A scroll story above it is fine; don't put another pointer-following pattern in the same viewport.

## PALETTE-SOURCE
Sakasai Ferry, Hiroshige, Brooklyn Museum scan (assets/sakasai-ferry.webp): the Prussian river band for the band and the ink (#1b2b3f → #132032), the seal cartouche red for Add and the accent (#a43a29), the dawn band for the dark accent (#e0866a); light grounds neutral and a little cool, the dark ground a warm sumi black (#121110).

## Credits
All by Utagawa Hiroshige, *One Hundred Famous Views of Edo*, Brooklyn Museum scans via Wikimedia Commons ("Online Collection of Brooklyn Museum"), public domain; cropped ~1 % and lightly graded.
- sakasai-ferry.webp — Sakasai Ferry (no. 67, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_058.jpg
- nihonbashi-snow.webp — Nihonbashi, Clearing After Snow (no. 1, 1856), https://commons.wikimedia.org/wiki/File:100_views_edo_001.jpg
- moto-hachiman.webp — Moto-Hachiman Shrine, Sunamura (no. 29, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_029.jpg
- akasaka-kiribatake.webp — Akasaka Kiribatake (no. 52, 1856), https://commons.wikimedia.org/wiki/File:100_views_edo_048.jpg
- kanda-dyers.webp — Dyers' Quarter, Kanda (no. 75, 1857), https://commons.wikimedia.org/wiki/File:Hiroshige_Le_quartier_des_teinturiers_de_Kanda.jpg
- akiba-shrine.webp — Inside Akiba Shrine, Ukeji (no. 91, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_091.jpg
- ryogoku-fireworks.webp — Fireworks at Ryōgoku (no. 98, 1858), https://commons.wikimedia.org/wiki/File:100_views_edo_098.jpg
- asakusa-ricefields.webp — Asakusa Ricefields and Torinomachi Festival (no. 101, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_101.jpg
- fukagawa-susaki.webp — Fukagawa Susaki and Jūmantsubo (no. 107, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_107.jpg
- meguro-drum-bridge.webp — Meguro Drum Bridge and Sunset Hill (no. 111, 1857), https://commons.wikimedia.org/wiki/File:100_views_edo_111.jpg
- Fonts: Rethink Sans and Noto Serif JP, Google Fonts, SIL Open Font License.
