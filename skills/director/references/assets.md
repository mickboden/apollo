# Assets: the pipeline from a slot to a graded picture

Pages lost most of their points on pictures: faked imagery, mixed stock, cheap 3D ([imagery.md](imagery.md), [three-d.md](three-d.md)). `cli.mjs assets` turns a page's marked slots into real, checked, graded files with credits, and puts a real CC0 model on a studio stage when one fits. It needs no key and no setup; optional providers (stock keys, an image generator, an AVIF encoder) are used only when present.

## The steps

```
assets slots page.html                                  # what the skeleton asks for
assets fill "<subject>" --slot detail --id hands         # search, licence, download, lab check → candidates
  (fresh-context vision check on the contact sheet)      # a sub-agent with no stake judges each candidate
assets vision hands --record verdicts.json               # record the verdicts; only passes can be picked
assets pick hands 3 --as hands --crop 10,20,70,60        # into the manifest, with crop, focus and alt
assets build --look warm                                 # one grade for the whole set + WebP/AVIF renditions
assets apply page.html --credits                         # <picture>s into the marked slots, credits line
assets stage <model> --subject "stoneware vase"          # a real CC0 model on the product stage, or the fallback
```

1. **Fill** a slot. Each slot has a preset (`hero-product`, `texture`, `portrait`, `landscape`, `detail`): the width it must cover, an orientation, the shot it needs and the sources to try first. Fill searches every source with query variants from precise to broad, keeps open licences only, drops what the metadata marks (watermark and stock-agency words, AI-generated, rawpixel 1300px renditions), keeps at most two frames of one series, downloads the best and measures each in the lab (Chrome): too small, upscaled (almost nothing finer than 2px at the size shown), soft, a flat border band (scan margin, mat, frame), greyscale, dim and flat. It writes `.apollo/assets/fill-<id>.json`, a numbered contact sheet and a vision brief.
2. **Vision check.** No metric sees a watermark in a corner, a different object, a 2000s stock look or melted hands. Hand the brief (`.apollo/assets/vision-brief-<id>.md`) and the files to a fresh-context sub-agent (no part of the build in its context). It answers JSON per candidate: on subject, watermark, artefacts, dated, cheap, a 1–7 score for the slot, the focus box and an alt line. `assets vision <id> --record` passes a candidate only when it is on subject, free of every flag and scores 4 or more. Without sub-agents, do it yourself at full size, and say so.
   **One world per page.** A page whose pictures come from five places reads as a Wikimedia mix, however sharp each one is (proof run: a street potter in India, a Chinese museum jar and a CG studio vase on one ceramics page scored 3/7; the same brand with one matte vase and two workshop details scored higher). Pass `--world "<region, kind of place, light>"` to every fill of a page; the brief tells the vision check to mark a photo from another world off subject. Prefer frames by one photographer on one coast or in one workshop; a smaller set that agrees beats a fuller set that does not.
3. **Pick** with the crop that makes the shot (the verdict's `crop` is the default; `--crop` overrides, `--crop none` drops it): archive photographs are documentary; a tight crop of the hands, the joint or the surface is what makes them editorial. The crop is measured again (it must still cover the slot). `--no-vision "why"` takes an unchecked candidate and records why.
4. **Build** grades every picked photo to one look (below), writes 640/1024/1600/2400 widths (never past the photo's own width) as WebP, plus AVIF when an encoder exists (avifenc, vips/magick with AVIF write, or ffmpeg with libaom/SVT-AV1), and records the warmth and colour spread before and after.
5. **Apply** replaces `<img data-slot-id>` with the built `<picture>` (keeping its class, style and sizes) or fills any other element with that `data-slot-id`; `--credits` adds the credit line before `</body>`.

## Slot markup (skeletons)

A skeleton marks every picture it needs; `assets slots` lists them and `assets apply` fills them:

```html
<img data-slot="hero-product" data-slot-id="hero" data-subject="handthrown stoneware vase" sizes="(min-width: 900px) 50vw, 100vw" class="hero-img" alt="">
<figure data-slot="detail" data-slot-id="hands" data-subject="potter hands throwing clay on wheel"></figure>
```

- `data-slot`: the preset (`hero-product`, `texture`, `portrait`, `landscape`, `detail`, or a producer's own name).
- `data-slot-id`: the page's name for it, unique on the page; it becomes the manifest `role`.
- `data-subject`: what the photograph shows, in plain words (the activity, material or place, not the mood).

## The manifest

`.design/assets.json`, one per project. Every producer writes it and every page reads it; the format stays stable, and consumers ignore fields they do not know. Version 2:

| field | meaning |
|---|---|
| `id` | unique per asset (`wc:123`, `blender:hero-still`, `own:team-photo`) |
| `kind` | `photo`, `model`, `hdri`, `texture`, `sequence`, `video` |
| `source` | who made the file: `archive`, `stock`, `generated`, `blender`, `own`, `library` |
| `provider` | `commons`, `openverse`, `cleveland`, `smithsonian`, `nasa`, `polyhaven`, `khronos`, `unsplash`, `pexels`, … |
| `slot`, `role` | the preset and the page's `data-slot-id` |
| `title`, `creator`, `licence`, `licenceClass`, `licenceUrl`, `page` | the credit; `licenceClass` is `free`, `attribution`, `stock`, `generated` or `own` |
| `attributionRequired`, `shareAlike`, `modified` | what the credit must say (`modified: "cropped, graded"`) |
| `alt`, `focus`, `crop` | alt text; crop as `[x, y, w, h]` in percent of the original photo; focus in percent of the delivered (cropped) picture, for `object-position` (`assets pick` takes `--focus` in percent of the original, like `--crop`, and converts it) |
| `raw`, `width`, `height` | the downloaded original (project-relative) and its size after the crop |
| `lab`, `vision` | the measurements and the verdict that let it in |
| `files` | `[{ width, height, webp, avif? }]` responsive renditions (project-relative) |
| `frames` | sequences: `{ pattern: "seq/frame-%04d.webp", count, fps }` |
| `glb`, `urlMap` | models: the `.glb`/`.gltf` (path or URL) and the texture map for `.gltf` |
| `grade` | `{ look, params }` as applied; the top-level `grade` holds the set's look, target and spread before/after |

Other producers (a Blender render step, the person's own photos, a host image tool) add entries with their own `source` and `provider`. A Blender still is `kind: photo, source: blender` with `raw` set, so `assets build` grades it with the set; a turntable is `kind: sequence` with `frames`; an optimised model is `kind: model` with `glb`. `validateEntry` in `scripts/lib/manifest.mjs` says what each must fill in.

## Sources and licences

| source | key | what it is good for |
|---|---|---|
| Wikimedia Commons, reviewed (Quality, Featured, Valued images) | none | the best open photographs: sharp, well exposed, mostly CC BY-SA |
| Wikimedia Commons, open | none | breadth; documentary quality |
| Openverse | none | Flickr and others, CC0 to CC BY-SA |
| Cleveland Museum of Art | none | CC0 object photographs on clean grounds (ceramics, metalwork, textiles) |
| Smithsonian Open Access | `SI_API_KEY` or `DATA_GOV_API_KEY` (falls back to the shared `DEMO_KEY`, rate-limited) | CC0 object shots, natural history |
| NASA images | none | used only when the subject is space, sky or aerial |
| Poly Haven | none | CC0 photographed materials (textures), HDRIs, models |
| Smithsonian 3D, Khronos samples | none | CC0 scanned objects (`--kind model`) |
| Unsplash, Pexels | `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY` | named in `--sources` only |

`--licence open` (default) takes CC0, public domain, CC BY and CC BY-SA, all with a credit; `--licence free` takes CC0 and public domain only. NC and ND are never taken: a page may be commercial, and a crop and grade is a derivative. Share-alike files stay under their licence after the grade; the credit says so (`modified`).

## One grade, by numbers

`assets build --look` picks the set's target from the photos themselves, then moves each photo part of the way there with one LUT: white balance at most 7 a*/b* units, saturation between ×0.8 and ×1.2, midtones by at most 8 L*. It closes the gap that `cli.mjs imagery` reads as `mixed-grade` without repainting a photo. Looks: `natural` (the set's own average, neutral-leaning), `warm` (food, craft, wood, skin), `cool` (sea, steel, winter, clinical), `matte` (lifted blacks and lower saturation: editorial, quiet), `mono` (one light and form; for sets that will not match in colour). The build prints the spread before and after; when it stays wide, the photos do not belong together: pick again.

## Products of invented brands

A page for a brand that does not exist has no product photo. In order:
1. **The closest real object, framed honestly.** A real CC0 model or photograph of the same kind of thing (a stoneware vase for a ceramics studio, a sea kayak for a kayak maker), credited, and named as a stand-in in the brief and the credits. `assets stage --subject` reports `exact` (same kind), `closest` (same family: a tea bowl for a teapot) or `none`.
2. **The material, close.** No fitting object: photograph the material and the making instead (glaze, clay, the hull's laminate, hands at work) and let type carry the product name.
3. **Nothing exists** (no open photo or CC0 model of the kind: a sea kayak, as of the proof run, has neither): show the place the product is for and say so in the brief; the page is capped until the owner's product shots, a modelled product (the Blender producer, `source: blender`) or a generated *place* (never the product) fills the slot.
4. **Never** primitives standing in for the product, a recoloured stock image per variant ([imagery.md](imagery.md), "The product photo"), or a generated product.

## Product stage (real 3D)

`assets stage <n|id|url> --subject "<product>"` writes a page with the preset ([kit/product-stage.js](kit/product-stage.js)) inlined: one real model, a studio HDRI (Poly Haven `studio_small_09` by default, `--hdri <id|url>`), Neutral tone mapping for true colour, a soft contact shadow, a long lens (22° field) and a camera that sways a few degrees or follows a drag instead of spinning. Transparent canvas: the page's ground is the studio sweep. It is safe to mount hidden and resize, renders only on screen, holds still under reduced motion and sets `data-stage-error` when the model fails, so the page can show the photograph instead. With `--subject` and no fitting model it refuses and points to photographs. A scan straight off an archive reads as "an old museum scan": flat, dry, the light from nowhere. Art-direct its surface and light with `--options` (JSON passed to `mountStage`): `material: { tint, roughness, clearcoat, clearcoatRoughness }` shifts the scan's own albedo to the brand's glaze or finish and adds a satin glaze layer (keep clearcoat at 0.15-0.3: higher reads as plastic under the studio softboxes), `rim` draws the silhouette off a light ground, `shadow: { blur, opacity }` tightens the contact so the object sits instead of floating. Render it and compare two or three variants side by side before choosing. In a page, `import { mountStage } from './product-stage.js'` (served over http) or inline the module as the stage page does.

## Generated images (optional)

Off by default. `APOLLO_IMAGE_PROVIDER=openai` with `OPENAI_API_KEY` (model `APOLLO_IMAGE_MODEL`, default `gpt-image-1`), or `APOLLO_IMAGE_PROVIDER=command` with `APOLLO_IMAGE_COMMAND`, a shell template using `{prompt} {out} {width} {height}` for any other tool. `assets generate "<subject>" --slot texture --id <fill>` adds the result to a fill as a candidate: it goes through the same lab and vision checks and is recorded as `source: generated`. The `hero-product` and `portrait` slots are refused: never generate the product, faces, hands or lettering.

## Gaps to know

- Open archives are documentary: expect to crop tight and to fill twice with other words. Reviewed Commons images are the best source and mostly share-alike.
- The vision check needs a fresh-context sub-agent or your own eyes at full size; it is the step that catches watermarks and wrong objects.
- Judge sharpness at 100% inside the crop: archive renditions are often enlarged phone snapshots or museum photos through glass that pass the pixel count; the vision brief asks for it, the lab's upscale check catches only the worst.
- AVIF needs an encoder on the machine; without one the build writes WebP only and says so.
