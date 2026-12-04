# Imagery

Most of what separates a studio page from a competent one is the pictures. A page with real, art-directed imagery reads as a product; the same page with icons, blobs or SVG scenes reads as a template. This file says where images come from and how to direct them. The `imagery` dial ([dials.md](dials.md)) sets the kind; this sets the standard.

## Where images come from, in order

1. **The person's own assets.** Product shots, screenshots, photography, logos, illustration they own. Look in the project (`public/`, `assets/`, `static/`, the CMS) and ask once if nothing is there and the surface needs pictures. Their assets always beat anything sourced.
2. **Licensed stock photography** when there are none. Unsplash or Pexels, used under their licences:
   - Hotlink the direct image URL with a size cap (Unsplash: `https://images.unsplash.com/photo-…?w=1600&q=80&auto=format&fit=crop`; Pexels: `https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?auto=compress&w=1600`). Check each URL loads before using it.
   - Credit every photo: photographer and source, in a visible credit line where the design allows (a caption, the footer) and always in an HTML comment next to the image (`<!-- Photo: Name / Unsplash -->`).
   - Width at most 1600px (800px for thumbnails), `width`/`height` or `aspect-ratio` set, `loading="lazy"` below the fold, meaningful `alt`.
   - In production work, tell the person which images are stock placeholders to replace with their own.
3. **Generated or abstract imagery**, art-directed, when photography would be wrong (an invented world, a texture, an abstract field): a generated photograph only when it is fully convincing; otherwise a deliberate abstract system (type as image, a colour field with grain, a cropped macro texture, a data-driven pattern from the product's own numbers). Label generated people or places as such where a visitor could take them for real.
4. **Interface as image.** For software, the product itself, rebuilt in HTML at full width or as a real screenshot, is usually the best picture there is.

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

## One grade

A set of photographs shot for the page shares one light and one grade. Mixed stock does not: one warm golden-hour shot, one cool blue overcast one and one saturated phone snap read as collected. Choose photos that already match (similar time of day, colour temperature and saturation), or apply one treatment to all of them (a shared tone curve, duotone, a slight warm grade, grain). `cli.mjs imagery` fails three or more photos whose warmth or colourfulness spread far apart (`mixed-grade`).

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
- `cli.mjs imagery <url or file>` (a hard gate on any page with photographs): it photographs every large raster as shown, with text and overlays hidden, and fails `dim-photo` (mean L* under 26, or under 38 with an L* spread under 20), `low-detail-photo` (a photo over a fifth of the viewport whose sharp tiles, the 80th percentile of mean |Laplacian| over an 8 × 6 grid, stay under 2.0), `past-native` (drawn more than 1.05× its pixels), `weak-product-photo` (any of those on the photo marked as the product) and `mixed-grade` (three or more photos whose mean b* spreads more than 18 or mean C* more than 22). On round 6 it failed the night-train page (dim, soft, past native, mixed) and the portfolio (past native, mixed), and passed the bike-shop refine whose photos the rater praised.
- `critic-slop` checks `half-real-imagery`, `icon-standin` and `clip-art-illustration` ([slop-list.md](slop-list.md)); `critic-bar` compares the imagery with the bar references.
