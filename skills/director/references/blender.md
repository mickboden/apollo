# Blender: product 3D that holds up next to a photograph

Round 10's two folding-kayak pages put a real-time three.js kayak at hero size and the rater called both "unrealistic and cheap". A browser renderer with hand-built geometry and flat materials can't light a product the way a studio does. Blender's Cycles path tracer can: soft area lights falling off across panels, real contact shadows, bounce light, figured materials and a filmic tone curve. So **a hero product shot is a Blender render by default**, and real-time 3D is used only when the visitor must handle the object.

`cli.mjs blender doctor` says whether Blender is here. Everything below is optional: without Blender, the hero is a real photograph ([imagery.md](imagery.md)) or the three.js studio stage ([three-d.md](three-d.md)), and nothing fails.

## Which medium (decide in the Direction)

| The page needs | Use | Why |
|---|---|---|
| The product at hero size, first screen | **Blender still** (`blender render`) | Path-traced light reads as a photograph; a 300 KB webp costs nothing to show |
| The product changing as you scroll: unfolding, assembling, day to dusk, an orbit | **Blender sequence** (`blender sequence`), scrubbed on a canvas | Every frame is a studio render; scrubbing is exact both ways; no GPU on the visitor's side |
| The visitor turns, configures or takes the object apart | **GLB** (`blender export`) in a three.js stage | Only interaction justifies real-time; baked textures keep the Blender look |
| A material close-up, a detail | A still crop at 2× | Detail is where CG gets caught; render it, don't zoom a GLB |

A page usually has a still hero, one scrubbed sequence for its story, and at most one GLB lower down. Never a GLB at hero size when a still would do.

## Runtime

- **Blender 4.2 LTS or newer** (tested on 5.2 LTS). Found in this order: `$APOLLO_BLENDER`, `$BLENDER`, `PATH`, `.apollo/tools/blender-*/` (project, home or plugin), `/Applications/Blender.app`, `/opt/blender`, snap, flatpak. `cli.mjs blender install` downloads the LTS into `.apollo/tools/` on Linux x64; on macOS and Windows it prints the install line (`brew install --cask blender`, `winget install BlenderFoundation.Blender`).
- **Headless Linux** needs: `libgl1 libglx-mesa0 libgl1-mesa-dri libegl1 libegl-mesa0 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6` (doctor prints this when Blender fails to start). No display server is needed.
- **Engine: Cycles on the CPU** with OpenImageDenoise (albedo + normal passes) and the **AgX** view transform. That runs on every machine; a GPU only makes it faster. **EEVEE also renders headless** (`-b`, through Mesa's software GL), but it is a raster engine: use it for quick layout drafts (`--engine EEVEE`), never for the hero.
- **Budgets** (adaptive sampling stops early when a frame converges; the time limit caps slow machines): draft 48 spp / 40 s, still 128–384 spp / 300–420 s, sequence frame 24–64 spp / 30–45 s, bake 64 spp. On a 4-core CPU a 1200×750 frame at 40 spp takes about 37 s, a 2400×1500 hero about 5 minutes.
- **ffmpeg** (optional) encodes webp/avif stills, webp frames and the all-intra mp4. Without it the PNGs are used as they are.
- **gltfpack** (optional, `npm i -g gltfpack`) repacks the GLB with meshopt (and KTX2 when its build has basisu). Without it the GLB ships with Draco geometry and WebP textures.

### Blender MCP

The `blender-mcp` add-on lets an agent drive a running Blender over a socket (default `localhost:9876`): read the scene, run bpy, grab viewport screenshots. `cli.mjs blender mcp` prints the set-up and whether it is listening; `blender doctor` reports it. Use it to look at a scene and tune it by hand in the person's own Blender; then **write the change back into the scene file**, because renders come from scene files so they can be rerun and resumed. The pipeline never needs MCP.

## Scene files

A scene is a Python file that builds the product with `scripts/blender/apollo_bpy` and names a lighting preset. The runner (`scripts/blender/run.py`) does render settings, presets, camera, exposure metering, frames, progress and the report; the scene only says what the object is and how it moves. Copy an example from `scripts/blender/examples/` (`folding_kayak.py`: a developable hull that unfolds from a flat sheet in a product studio; `ceramic_lamp.py`: a thrown stoneware lamp on an oak table, day turning to dusk).

```python
PRESET = 'product-studio'            # product-studio | tabletop-editorial | outdoor-hdri | abstract-hero
PRESET_OPTIONS = {'backdrop': '#8f8a82'}
METER = {'target': 0.75, 'percentile': 97}   # meter the subject's highlights, set exposure
still_t = 1.0                        # which moment of the animation the still shows
def build(ctx): ...                  # make the objects; return {'subject': [...], 'pivot': root}
def animate(ctx, t): ...             # t 0..1: unfold, assemble, light change
def shot(ctx, size, mode, t): ...    # camera per size ('desktop', 'phone') and moment
def realtime(ctx): ...               # what goes into the GLB
```

Commands (all resumable: rerun after an interruption and finished frames are skipped):
- `cli.mjs blender render scene.py --sizes desktop=2400x1500,phone=780x1560 --samples 128 --time-limit 300`: stills, then webp/avif/jpg at 1440 and 2400 wide (phone 780), recorded in `.design/assets.json` as `kind: "photo"`, `source: "blender"` (the phone crop gets its own role, `hero-phone`). `--role`, `--alt` and `--title` fill the entry.
- `cli.mjs blender sequence scene.py --frames 48 --sizes desktop=1200x750,phone=640x960 --samples 24`: frames, webp frames for a canvas scrub and an **all-intra mp4** (every frame a keyframe, so `video.currentTime` scrubbing is instant both ways), recorded as `kind: "sequence"` with `frames: { pattern, count, fps }`.
- `cli.mjs blender export scene.py --texture-size 1024`: the GLB, recorded as `kind: "model"` with `glb`.
- `cli.mjs blender check --still hero.png --glb model.glb --sequence web/desktop`: the 3D gate's numbers and the web budgets.

## Modelling

- **Real dimensions in metres.** A kayak is 3.66 m, a lamp base 30 cm. Lights, depth of field, bevels and texture scales all assume real scale; a 2-unit kayak looks like a toy.
- **Silhouette from a measured profile**: `geo.lathe` for turned objects (with uneven throwing rings and a 1 mm hand wobble, never a perfect solid of revolution), `geo.loft` for hulls and shells (sections along a spine), `geo.tube` for cords, harps and handles. Real objects are made a certain way; model how they are made (a hull folded from one sheet, panels hinged at creases).
- **Every edge bevelled** (1–4 mm on a product), thickness on every sheet (`geo.solidify`), and the seams, straps, screws, labels and print a real product carries. Print and decals are geometry or texture on the surface, shrinkwrapped or projected so they follow it.
- **Nothing floats and nothing is perfect**: objects touch the ground, cords sag and run out of frame, fabric has slubs, a hull oil-cans slightly between creases.

## Materials (`apollo_bpy.materials`)

Physically based and figured, never one flat colour with one roughness:
- Roughness always varies (smudges, wear, a noise breakup); a single roughness value reads as plastic.
- Micro-normal detail at the right scale: orange peel on glaze, weave on linen, corrugation or scuffs on polypropylene.
- Ambient-occlusion-driven dirt and tarnish in crevices; edge wear on paint.
- Subsurface scattering for wax, skin, ceramic glaze, soft plastics; translucency for shades and thin sheets.
- Photographed PBR sets from Poly Haven (oak, plaster, concrete) for sets and large surfaces (`assets.py`, cached, credited in `render.json`).
- Colours given as sRGB hex and converted to linear (`M.hexrgb`); a dark brand colour in linear by mistake turns muddy.
- Scans at their real size: UV is in metres, so a texture's scale is 1 / its tile size (Poly Haven lists dimensions; `white_oak_veneer` is 0.5 m, `rough_linen` 0.27 m). Turn the grain to run along the board, and pull a scan's saturation down (0.75–0.85): scans plus AgX read orange.
- **Glazes follow thickness, the way a kiln does.** `M.ash_glaze` computes one glaze-thickness field (ash settling on up-facing surfaces, runs that end in beads, pooling in throwing rings, a fat roll at the dipped edge) and drives colour, gloss, coat, speckle show-through and bump from it; one field keeps them consistent. Throwing rings are a spiral pushed per vertex (`examples/stoneware_vase.py`), with zones the rib smoothed almost flat; even stacked rings read as machined.
- **Lit shades and thin translucent sheets are one surface, not a solidified shell.** The Translucent BSDF passes light through one surface; a two-skinned shade blocks the bulb from its outer skin and renders dull with faceted bands. Let the light come out of the open top and bottom.

## Light and camera

- **Presets do the studio work.** `product-studio`: a seamless sweep, a large close key softbox (spread 55°) so light falls off across flat panels, a fill at 10–20%, light-linked rim strips (they light the product, not the set), a top, and a wash that hangs high and points down onto the sweep behind the subject (an area light near the floor slices the floor with a hard line where its plane meets it). `tabletop-editorial`: an oak table, a plaster wall, a low sun through a window-frame gobo landing behind the subject, a soft window and a warm bounce. `outdoor-hdri`: an HDRI with a shadow catcher. `abstract-hero`: dark void and coloured rims, sparingly.
- **Meter the subject**, don't guess exposure: `METER` renders a tiny preview, reads the subject's 97th-percentile luminance and sets exposure so highlights sit just under white.
- **A long lens** (70–100 mm) at a low elevation (8–20°) for heroes, f/4–8. Wide lenses distort products into toys.
- **Phone framing is its own shot**, not a crop of the desktop frame: a steeper angle or a diagonal that fits a long object in a portrait frame.
- **The light tells the story the copy promises.** "Dusk, lamp on" means the lamp is the key: drop the window to a dim cool fill about two stops under it, kill the sun patch, let the shade be the brightest thing in frame, and set the white balance (`view_settings.use_white_balance`, temperature about 4500 K, tint below the default 10 to take magenta out of a cool fill on a warm wall) so the lamp reads warm, not orange.
- A set should not die into a muddy black foreground; light the sweep so it stays mid-grey to the bottom edge, and give the world enough ambient for a tight contact shadow under the object.
- Sequences move the camera like a dolly operator (eased orbit and push-in), meter once so exposure never flickers, and keep the same light across frames.

## Web

- Stills: webp (or avif) at 1440 and 2400 wide for desktop, 780 for phone; under 600 KB each. Serve with `<picture>` and `srcset`; never the render PNG.
- Sequences: 48–72 frames, webp at the display width, under 8 MB on desktop and 4 MB on a phone (or the all-intra mp4). Preload the first frame as the poster; scrub on a canvas with `drawImage` from decoded `ImageBitmap`s, frame index from scroll progress, and draw only when the index changes. Under reduced motion show the still.
- GLB: Draco or meshopt, WebP or KTX2 textures, 1024 px (2048 at most), under 2.5 MB and 250k triangles. The export bakes albedo (each material's Base Color input through an emission pass, so metals keep their colour and mixed shaders bake the right lobe; with a share of baked ambient occlusion), roughness and normals from the Cycles materials, so the procedural look survives. During the bake only the flattened copies render (the source objects sit exactly on their copies and coincident faces turn AO into binary blotches; the set darkens it) and AO reaches 5% of the product's size. Detail finer than an atlas texel (linen slubs, sub-millimetre streaks) aliases into blotches: drop it from the colour in `realtime(ctx)` and keep it in the normal map or not at all. Extract the baked textures and look at them before judging the stage. Show it under an HDRI (`scene.environment`) with AgX or ACES tone mapping, a contact shadow and a poster frame from the still.

### Hand-back through the asset manifest

Renders go into the same manifest as every other asset (`.design/assets.json`, version 2; the format is in `assets.md`, "The manifest"), so a page fills a Blender still exactly like a photo:
- still: `{ id: "blender:<name>-desktop", kind: "photo", source: "blender", provider: "blender", role: "hero", raw: "assets/3d/<scene>/render/desktop.png", files: [{ width, height, webp, avif }], alt, width, height, title, creator }`;
- sequence: `{ kind: "sequence", frames: { pattern: "assets/3d/<scene>/sequence/web/desktop/%04d.webp", count, fps }, mp4 }`;
- model: `{ kind: "model", glb }`.
Paths are project-relative; the licence is not needed for `source: "blender"` (licenceClass `own`). Entries upsert by id and role, and a role belongs to one entry. Render facts (scene, Blender version, seconds, samples) sit under `render`; consumers ignore fields they do not know.

## The 3D gate

1. **Numbers** (`cli.mjs blender check`): sampling noise in smooth areas, fireflies, clipped highlights, crushed blacks; GLB size, triangles, compression and texture format; sequence size and frame count. Fails exit 1.
2. **The vision critic** (`agents/critic-3d.md`): a fresh-context critic scores the render alone, 1–7, against the rater's bar: realism, scale and proportion, material truth (no CG plastic), light, and finish. Under 5 at hero size: fix the named flaws and re-render, or fall back to the photograph. Score execution, not the idea: the rater rarely scores above 4 and punishes cheap, unrealistic CG.
