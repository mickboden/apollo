# Imagery

Most of what separates a studio page from a competent one is the pictures. A page with real, art-directed imagery reads as a product; the same page with icons, blobs or SVG scenes reads as a template. This file says where images come from and how to direct them. The `imagery` dial ([dials.md](dials.md)) sets the kind; this sets the standard.

## Where images come from, in order

Real materials are the biggest single lever on the score. Across eight blind rounds the rater's worst notes were about pictures ("looks extremely awfully generated", "both need real photos of the bag", "headless adult", "the 3d model looks rather cheap"), and the pages praised for imagery all used real photographs. Get real ones; never stand in a drawing for a photo because finding one was hard.

1. **The person's own assets.** Product shots, screenshots, photography, logos, illustration they own. Look in the project (`public/`, `assets/`, `static/`, the CMS) and ask once if nothing is there and the surface needs pictures. Their assets always beat anything sourced.
2. **Real photographs found for the shot list**, when there are none (no key or account needed for any of these):
   - **`cli.mjs assets fill "<subject>" --slot <slot>`** for a page's marked slots: reviewed Commons, Openverse, Cleveland and Smithsonian CC0 objects, Poly Haven materials and NASA, licence-filtered, lab-checked (size, upscaled, soft, border), then a fresh-context vision check before `pick`, `build` (one grade) and `apply`. The whole pipeline, the slot markup and the manifest format are in [assets.md](assets.md).
   - **The host's own search tools first**, when the session has them: an image or web search tool (tool names like `image_search`, `web_search`, `WebSearch`/`WebFetch`, an MCP server for a photo library). Use them to find candidates and the licence page; keep only photos whose licence lets anyone ship them, and record the credit.
   - **`cli.mjs assets search "<shot>"`**: CC0 and public-domain photos from Openverse and Wikimedia Commons, each checked for its real pixel size (not the size the index claims), that it loads, and CORS. `--sheet <png>` renders a numbered contact sheet; `assets add <n> --focus x,y,w,h --alt "…"` records it in `.design/assets.json` with its credit and prints the `<img>` with `data-focus` and `data-credit`. Search for the subject, the material, the activity, not the mood ("hot air balloon envelope burner flame", not "freedom"); when a precise shot finds nothing the command strips style words, drops words from the end, then tries subject + setting and the subject alone, and prints what it searched. Results come best first: enough pixels, colour over greyscale, a photo of today over a historic scan or engraving, a sane aspect, the asked orientation, and under 800 KB (Commons originals are swapped for a standard 1280/1920/3840 thumbnail). The ranking flags what it cannot judge; the contact sheet still decides. `--sources openverse,commons,unsplash,pexels` adds licensed stock when `UNSPLASH_ACCESS_KEY` / `PEXELS_API_KEY` are set; their licence is recorded with the credit.
   - **Licensed stock (Unsplash, Pexels)**, used under their licences:
     - Only with `UNSPLASH_ACCESS_KEY` / `PEXELS_API_KEY`: without a key their search answers 401 and pexels.com pages 403 to scripts, so search Commons and Openverse with `assets search` instead. Their image CDNs (`images.unsplash.com`, `images.pexels.com`) do serve files, so a URL the person gave can still be checked.
     - Hotlink the direct image URL with a size cap (Unsplash: `https://images.unsplash.com/photo-…?w=1600&q=80&auto=format&fit=crop`; Pexels: `https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?auto=compress&w=1600`). Check each URL loads before using it.
   - Credit every photo: photographer, licence and source, in a visible credit line where the design allows (a caption, the footer) and always in an HTML comment next to the image (`<!-- Photo: Name / Unsplash -->`) or a `data-credit` attribute. `cli.mjs imagery` notes `uncredited-photo`.
   - Width: request the rendition that covers the largest size shown (CSS px × 2, at most 2400px; 800px for thumbnails), `width`/`height` or `aspect-ratio` set, `loading="lazy"` below the fold, meaningful `alt`.
   - In production work, tell the person which images are sourced placeholders to replace with their own.
3. **Generated or abstract imagery**, art-directed, when photography would be wrong (an invented world, a texture, an abstract field):
   - **Generated photographs** only from a host image-generation tool (tool names like `generate_image`, `image_gen`, `create_image`, an MCP image server) and only when the result passes the artefact check below at full size. Never generate the product, people's faces and hands, or text in the image: those are where generation shows. A real photo of the right kind of thing beats a generated one of the exact thing. Label generated people or places as such where a visitor could take them for real.
   - Otherwise a deliberate abstract system: type as image, a colour field with grain, a cropped macro texture (Poly Haven textures via `cli.mjs assets search --kind texture` are real photographed materials), a data-driven pattern from the product's own numbers.
4. **Interface as image.** For software, the product itself, rebuilt in HTML at full width or as a real screenshot, is usually the best picture there is.
5. **No tools and no network:** say so, and design for type, colour and the interface rather than drawing stand-ins; leave clearly marked photo slots with the shot list as their captions.

## The shot list

Before searching, write the shots the Direction needs, one line per photographed section, in the contract next to the Direction:

```
SHOTS
hero      envelope from below, burner flame lit, dawn sky | wide | warm low sun | 1440 landscape, 390 portrait crop | focus: flame + basket
detail    hands on the burner valve | tight | same warm grade | 4:5 | focus: hands
place     balloons over a valley at sunrise | establishing | same | 21:9 | focus: nearest balloon
```

Subject, framing, light (one grade for all), the ratio at 1440 and 390, and where the subject sits. One subject, specific to this product; a wide establishing image, tight crops of detail, people doing rather than posing. Search each line, and keep the list honest: when no real photo fits a line, change the line (a different angle, a detail instead of a wide), not the standard.

## Pick by eye

Render the candidates (`assets search … --sheet sheet.png`) and look at the sheet, then at each pick at full size. Reject:
- **AI artefacts:** wrong hands or fingers, gibberish lettering, melted or impossible geometry (wheels, spokes, rails, stitching), waxy skin, doubled limbs, smeared backgrounds, a too-perfect symmetrical render look.
- **Watermarks, borders, frames, burnt-in captions or logos**, scans of prints with paper edges.
- **Dim, soft, dated or small** photos (see Photo quality): the command already drops files under 1600px; you still judge softness and light.
- **A different grade** from the rest of the set, unless one treatment will unify them.

Three good photos beat eight mixed ones.

## Crop by the subject

Mark the subject of every large photo once, as a box in percent of the photo: `data-focus="x,y,w,h"` (from looking at the full image; `assets add --focus` writes it). Then set `object-position` per width so the subject stays in frame, with a portrait source or its own `object-position` on the phone (`<picture>` or a media query). `cli.mjs imagery` maps the box through the real layout at 1440, 1024 and 390 and fails `cut-subject` when less than 90% of it shows, and notes `focus-unmarked` on a photo filling 15% of a screen with no box; it writes `crops.png` with the visible region at each width drawn on the photo and the subject at real pixels, so cut heads and artefacts show at a glance.

Inline SVG and CSS are for diagrams, charts, icons and UI, not for scenes. **No clip-art:** no flat-vector people, isometric offices, blob characters, hand-drawn doodles standing in for a photograph, or emoji scenes. When the dial is `stylised`, the style is commissioned-looking and consistent (one illustrator's hand, one palette, one line weight), never a mixed bag of generic vectors.

## Art direction

Pick images like a photo editor, not a search box:
- **One subject, specific to this product.** Rope-access cleaners on glass at height, not "teamwork"; a hand rehairing a bow, not a violin on a table. Search for the activity, the material, the place, the tool.
- **Light and palette that agree.** All images on a page share a temperature and contrast level; grade them together (one CSS filter or overlay for all, or choose by palette). One cold blue image among warm ones breaks the page.
- **People doing, not posing.** Hands, work, mid-action, looking away from the camera. Faces only when the face is the point.
- **Detail and scale.** Mix one wide establishing image with tight crops of texture and hands; a page of medium shots is flat.

## Cropping and scale

- **Commit to scale.** A hero image is full bleed or a confident block (at least 50–70% of the first viewport), not a 300px card thumbnail. Small images everywhere is the most common weak version.
- **Crop with intent.** `object-fit: cover` plus `object-position` on the subject; crop tight enough to cut into the subject rather than float it in empty space. Re-check the crop at 390: a landscape hero usually needs a different `object-position` or a portrait source on the phone (`<picture>` with a `media` source).
- **Round 7: a product with no real photo scores 2.** Both rolltop-backpack pages drew the bag (SVG and CSS); the rater: "both need real photos of the bag". A physical product page uses real photographs of that kind of product (licensed stock of a real rolltop bag, a real ice-cream scoop, a real bike), cropped and graded as one set, for the hero and the gallery. A drawn product is allowed only when the Direction is drawn or painted throughout and the drawing is at the level of the painted references (handmade.md); otherwise it reads as cheap.
- **Real photographs for physical products.** A drill, a bell, a van, a chair: photograph it (the person's own, or licensed stock of the real kind of object), never an icon, a vector or a 3D stand-in unless that render holds up next to a photo ([three-d.md](three-d.md)). The real photos were what round-4 raters praised on three different pages.
- **Scale follows importance, especially on the phone.** In a product or app screen an image is as big as its role in the task, not as big as it is beautiful: a listing thumbnail is a thumbnail. In round 4 a borrow-a-drill app led its Home with a drill photo taking a fifth of the phone screen, 22 times its neighbours, and the rater asked why it was that big. `cli.mjs density --type app` fails it (`oversized-media`). Check proportion at 390: one image dominating a utility screen is a hero the task didn't ask for.
- **Consistent ratios.** Pick two or three ratios for the page (for example 3:2, 4:5, 21:9) and stick to them.
- **Text on images** only where the image has a calm area, with a scrim or gradient that keeps text at 4.5:1; never centred white text over a busy photo.

## Photo quality

A photograph is either good enough to carry its space or it is not on the page. In blind round 6 a night-train scroll page used dim, soft night photos at full width, some drawn past their own pixels; the rater: "poor image quality and looks outdated". The bike-shop refine used bright, crisp photos graded alike; the rater: "pictures are used quite good". Reject a photo before you build with it when:
- **It is dim.** Dark and flat at the same time (low mean lightness and little spread) reads as dated, not moody. Night and low-key scenes work only with real contrast: lit windows, a bright sky band, a sharp highlight. Otherwise pick a brighter shot or grade it up.
- **It is soft.** Shallow depth of field is fine; a photo with no sharp region at the size it is shown is not. Large photos (a fifth of the screen and up) need a sharp subject at that size.
- **It is dated.** Washed colour, heavy vignette, HDR halos, 2010s filter looks, period cars and phones that are not the point. If it looks like a stock library from ten years ago, it is.
- **It would be shown past its native width.** Never draw a photo wider than its own pixels (after `object-fit: cover` crops it): request a larger rendition (`w=2400` on the CDN) or show it smaller. `finish` (`image-upscaled`) and `imagery` (`past-native`) fail it.

## The product photo

When the page sells or shows a product, the product photo is the one image the page cannot fake. A weak product photo (dim, soft, dated, past native, a different object than the product) is an automatic fail, whatever else the page does: reshoot it, find a real better one, or draw the product as a crafted illustration. Mark it `data-product` (or `data-image="product"`) so `cli.mjs imagery` holds it to the bar (`weak-product-photo`), and critic-bar scores the page no higher than 3 while it stands.

**Every variant is its own picture.** A product with variants (glazes, colours, finishes, sizes) shows each one in a real photograph, a 3D render or a close real CC0 object, secured before the build ([lanes/new.md](lanes/new.md) §3c). **Never recolour one stock image per variant**: a hue-shifted copy reads as fake at once (compose proof, 2026-12-05: a re-tinted stock cone, "product drawn, not photographed", capped the page at 3). `cli.mjs imagery` fails `recolored-variant` when two local images are one picture under another tint (same aspect, luminance structure correlation ≥ 0.9 and edge correlation ≥ 0.8, with a mean colour shift of 8+ ΔE or a lightness shift of 12+). When no real picture exists per variant, change the direction: illustration, type, a 3D render, or one real photo with honest swatches.

## One grade

A set of photographs shot for the page shares one light and one grade. Mixed stock does not: one warm golden-hour shot, one cool blue overcast one and one saturated phone snap read as collected. Choose photos that already match (similar time of day, colour temperature and saturation), or apply one treatment to all of them (a shared tone curve, duotone, a slight warm grade, grain). `cli.mjs imagery` fails three or more photos whose warmth or colourfulness spread far apart (`mixed-grade`). `cli.mjs assets build --look natural|warm|cool|matte|mono` applies that one grade by numbers (a capped white-balance, saturation and midtone move per photo toward the set's target) and prints the spread before and after ([assets.md](assets.md), "One grade, by numbers").

## Treatment

- At most one treatment for the whole page: natural, or a single grade (duotone in the brand colours, monochrome with one accent, a slight grain). Never a different filter per image.
- Corners, borders and shadows follow the page's system; photographs rarely need shadows.
- Hover zooms on images are small (scale ≤1.03) and slow, or absent.

## Expressive treatments (from the top tier)

These are art direction, not filters; use one when the brief and the dials ask for it ([bar/top.md](bar/top.md), base-taste rules 34, 35 and 39).
- **Pen line over photo.** One thin hand-drawn stroke in a single colour (often red) that traces or annotates the subject of a photograph, as on DGVS "Gegen das Vergessen". Draw it as one SVG path over the image with a hand-made wobble and an even, thin stroke; it may continue into the layout to link sections, and may draw itself on scroll (`stroke-dashoffset`, reduced motion shows it drawn). One line, one colour; never several decorative squiggles.
- **Naive marks.** Childlike paint, crayon or marker marks and hand-drawn characters, held by strict type on a real grid. Best from real hand-made scans (the person's own, or commissioned); generated or drawn ones need pressure, overlap and imperfect fills to read as made by hand. Generic vector blobs and doodles are still `clip-art-illustration`.
- **Hyperbloom field.** Two or three large, heavily blurred colour blooms with fine grain, as a static image (or a very slow drift), under crisp wide caps. Render it as an image or a CSS layer of blurred shapes plus an SVG noise texture; the type on top never blurs, and the blur never moves as a transition (`blur-motion`).
- **Products as objects.** Covers or products standing on a simple shelf with soft shadows (Shopify Editions): a **single section** for an archive or collection, never the whole page.

Images can also move inside their frames (parallax in the frame, mask reveal, push-in, pen-line draw, product turn): see [motion-standard.md](motion-standard.md), "Image-level motion".

## Stock clichés to avoid

Handshakes, people pointing at laptops, diverse teams laughing at a whiteboard, headset smiles, lightbulbs, puzzle pieces, glowing brains and circuit boards for "AI", generic city skylines, a laptop on a wooden desk with a plant, mountain summits for "success", and any image you would expect from the category word alone. If the image could sit on a competitor's page unchanged, choose another.

## Checks

- Every image loads (a dead hotlink is a broken page) and has `alt`, a fixed box and a credit.
- At most 8 photographs on a page unless it is a gallery or portfolio; each one earns its place.
- `cli.mjs imagery <url or file>` (a hard gate on any page with photographs): it photographs every large raster as shown, with text and overlays hidden, notes `dim-photo` (mean L* under 26, or under 38 with an L* spread under 20; advisory, a dark ground on purpose is fine, but it fails as `weak-product-photo` on the product) and fails `low-detail-photo` (a photo over a fifth of the viewport whose sharp tiles, the 80th percentile of mean |Laplacian| over an 8 × 6 grid, stay under 2.0), `past-native` (drawn more than 1.05× its pixels), `weak-product-photo` (any of those on the photo marked as the product) `recolored-variant` (two local images that are one picture recoloured: the same aspect, luminance structure and edges under another tint; never overridden for product variants) and `mixed-grade` (three or more photos whose mean b* spreads more than 18 or mean C* more than 22). On round 6 it failed the night-train page (dim, soft, past native, mixed) and the portfolio (past native, mixed), and passed the bike-shop refine whose photos the rater praised.
- The same command checks crops at 1440, 1024 and 390: it fails `cut-subject` (under 90% of the `data-focus` box shows), notes `focus-unmarked` and `uncredited-photo`, and writes `crops.png`.
- `critic-slop` checks `half-real-imagery`, `icon-standin` and `clip-art-illustration` ([slop-list.md](slop-list.md)); `critic-bar` compares the imagery with the bar references.
