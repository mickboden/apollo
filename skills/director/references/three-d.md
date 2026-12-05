# Real-time 3D and sound

A 3D object on a page is either the best picture on it or a liability. In blind round 4 a page for a cast-bronze bell put a real-time 3D bell at its centre; neither the Apollo build nor the baseline made the bell look good (one read as plastic, the other as a grey blob), and the photographs on the same page were what the rater liked. A 3D hero that looks worse than a photo of the same object loses to the photo.

## Blender first for product heroes

Round 10's two folding-kayak pages showed the kayak as real-time three.js at hero size; the rater called both "unrealistic and cheap". When Blender is installed (`cli.mjs blender doctor`), **a hero product shot is a Blender still, a scroll story about the product is a scrubbed Blender sequence, and a GLB is used only when the visitor must handle the object** (turn it, configure it, take it apart); the GLB is exported from the same Blender scene with its look baked in. [blender.md](blender.md) has the runtime, the scene files, the presets, the web budgets and the 3D gate (`cli.mjs blender check` plus the `critic-3d` vision critic). Without Blender, the rest of this file applies: a real photograph is the hero, or real CC0 models in the three.js stage.

## Real materials first

Round 8's 3D shoe scored 2 ("the 3d model looks rather cheap"): a hand-built model in flat materials. Start from real files before modelling anything:
- **A real model.** `cli.mjs assets search "<object>" --kind model` lists CC0 Poly Haven models (and Khronos sample models whose licence is CC0) with polycount, size and the glTF plus its `urlMap`. Load with `GLTFLoader` through a `LoadingManager` whose `setURLModifier` applies the whole `urlMap`; check the `.gltf` node names for variants you don't want. A real scanned or studio-modelled object of the right kind (a boot, a chair, a camera) beats a hand-built one of the exact product.
- **A real HDRI.** `--kind hdri` (studio, interior, sky) at 1k for lighting, loaded with `HDRLoader` and `PMREMGenerator` as `scene.environment`. 1k is enough for reflections; a visible backdrop needs 2k or 4k.
- **Real PBR textures** when you must model the product yourself: `--kind texture` gives photographed diffuse, normal and roughness/ARM maps (leather, rubber, wood, fabric, metal). Model the silhouette from reference, then dress it in those maps; procedural noise alone reads as plastic.
- **No model of the right kind and no time to model it well:** a real photograph is the hero, and 3D (if any) is a small interaction ("Fallback" below).
- [libraries.md](libraries.md) has the pinned Three.js version and the wiring; [kit/starter.html](kit/starter.html) loads a real Poly Haven model under a real HDRI, with a poster frame, resize safety and scroll-driven turn. Credit model and HDRI in a comment, like a photo.

## Build it like a product shot

- **Start from reference photographs** of the real object: three or four angles, close-ups of the material, how it catches light. Keep them open while you build.
- **Silhouette first.** Model the profile from the reference (a lathe from the measured curve, not a stretched sphere). Wrong proportions can't be saved by materials.
- **Physically based materials.** `MeshPhysicalMaterial` (or the engine's PBR equivalent) with the right metalness and roughness: bronze is metal 1.0, roughness about 0.25–0.45, with variation. Use material maps (roughness, normal, and an ambient-occlusion or patina map), even small procedural ones; a flat roughness reads as plastic.
- **An HDR environment.** Metal shows what it reflects: load an equirectangular HDR (a studio or a soft interior, `RGBELoader` + `PMREMGenerator`) as the environment, plus one key light for the highlight. No environment means black or grey metal.
- **Tone mapping and colour:** ACES or AgX tone mapping, sRGB output, physically correct lights. Soft contact shadow under the object.
- **Detail where the eye lands:** edges with a small bevel, a lip, an inscription or a seam that catches light. Perfectly smooth CG reads as fake.

## Round 5: solid, not yet real

Blind round 5's star projector (a matte ceramic dome on a walnut base, switched on to throw the real sky over a chosen place) scored the round's top mark for 3D: "already in a good state", the stars "look good", the projector "solid but the model could look even better and more realistic". What carried it, keep doing:
- **The payoff is the subject, not the object.** Switching on filled the room with the real sky for the chosen place and night: a star field with depth, the Milky Way as soft dust, the moon in its real phase. The baseline's sky "looks awful".
- **The object stays small enough to be believable** and turns on drag; the sky does the spectacle.

What would have lifted the model from solid to real:
- **A lathe profile from a measured curve,** not primitives: the dome's shoulder, the gap where it meets the base and the base's foot are separate curves with real proportions.
- **A small bevel on every edge** (0.5–1.5% of the object's size) so edges catch a highlight; razor-sharp CG edges read as fake.
- **A seam that reveals construction:** the line where the dome sits on the base, a recessed ring, a switch, screw heads under the foot. Real products show how they are made.
- **Figured material, not a colour:** walnut grain running the right way round the lathe (a procedural or photographed wood map with its own roughness), ceramic with a faint orange-peel normal map and soft speckle, not one flat roughness.
- **Contact and light:** an ambient-occlusion ring where the dome meets the base, a soft contact shadow, and when it is on, the projector lighting itself from inside (a faint glow through the pinholes).

Two smaller misses on the same page that the other gates now catch:
- **Thin display type on a light ground.** The page set its headline, wordmark and product name in a high-contrast didone whose hairlines render under half a CSS pixel on the light ground ("the font doesn't really work in white mode, some strings are too thin"). `cli.mjs finish` fails it as `thin-strokes` ([finish.md](finish.md)); on a light ground pick a face with sturdier hairlines or set it larger.
- **State changes animate.** The rater wanted "an animation rather than just the jump" when the place is changed. Every change of state on the hero (place, date, on/off) gets a transition: the sky rotates to the new place, the star field cross-fades over 600–900 ms ([motion-standard.md](motion-standard.md), "Content that changes place animates").

## Judge it against a photo before the page

Render the object at hero size, at 1440 and 390, and put it next to a reference photograph of the real thing. Ask: would someone take it for a photo at a glance? If not, it isn't the hero yet. Do this **before** building the page around it.

**Fallback when it doesn't hold up:** the photograph (or a still, carefully lit render) becomes the hero, and the 3D shrinks to a small interaction where its realism matters less: turn the object in a detail panel, strike it, see the sound. Never ship a weak 3D object at hero size because it was the plan. `critic-bar` and `critic-slop` fail it as `three-d-below-bar` (slop-list.md). That rule is for an object that **looks bad** at hero size (plastic, a blob, wrong proportions), not for a decent object that is short of photo-real: round 5's projector was solid but not real yet, critic-bar failed it on this rule, and the rater scored it the best page of the round. Name that gap in the craft brief instead.

## Performance

- Cap the pixel ratio at 2, use one draw-heavy object, compress geometry and textures (Draco or meshopt, KTX2), and pause rendering when the canvas is off screen.
- Under reduced motion, show the object still at its best angle.
- Measure frames with `cli.mjs motion`; the smoothness rule in [motion-standard.md](motion-standard.md) applies.

### A smooth opening

The first two seconds are the first impression. Round 6's synth page was the round's best Apollo page and still lost points for being "a little laggy in the opening": a full-screen 2D canvas redrawn every frame with additive blending, multi-pass glow strokes and a trail fill at a device pixel ratio of 1.5, starting at full cost on the first frame. On a fast machine it ran at 60 fps; on a laptop it stuttered while the ring drew in.
- **Budget for the rater's laptop, not the sandbox.** `cli.mjs motion <url or file> --opening` loads the page three times with the CPU slowed 4× at DPR 2 and reports `opening-jank` (advisory since the round-3..8 prune: over 70 rated pages it fired on almost half, on 5 of the 12 the rater liked, and did not track the rater's scores; fix the stutter you can see) when the first two seconds after first paint have more than 150ms of main-thread blocking, a freeze over 120ms, or more than 15% of frames dropped. In round 6 it failed the synth page (about half the frames dropped; the no-skills synth dropped three quarters and blocked for half a second) and passed every other page, both arms. On the sandbox at full speed the synth ran at 60 fps: the lag only shows at laptop budget.
- **Start cheap, then ramp.** Open on a still poster frame (the object at its best angle, the ring drawn once) and fade the live canvas in over it once the page is idle (`requestIdleCallback` or after the first few frames). Ramp the expensive parts in over a second: trail length, glow passes, history depth.
- **Cut the per-frame cost.** Render a full-screen canvas at DPR 1–1.25 during the opening, or draw the glow once into an offscreen canvas and reuse it; one blurred pass instead of three stacked strokes; no `shadowBlur` on full-screen paths; a dirty rectangle around the object instead of a full-screen trail fill.
- **Move set-up out of the way.** Compile shaders, build geometry and decode textures behind the poster frame; build audio graphs and reverb impulses on the first gesture, never during the opening.

## Sound

Sound is part of the interaction or it isn't there.

- **Good samples or careful synthesis.** A recorded strike of a real bell (licensed, credited), or modal synthesis with the object's real partials (a bell has a hum, a prime, a tierce a minor third up, slow decay). A single sine with an envelope sounds like a test tone.
- **Tied to the interaction:** the sound answers a gesture (a strike, a drag, a release) and its loudness and pitch follow it (harder strike, louder; bigger bell, lower).
- **Design the voice, not the waveform.** Round 6's synth had the right controls and "worse sounds" than the no-skills page: four raw oscillators (sine, triangle, saw, square) through one low-pass filter that snapped open to 6–7 kHz with a resonant peak, dry. The page that sounded better capped its filter lower, used gentle resonance and fed a filtered delay. For any instrument voice:
  - **Filter it.** Saw and square are raw material, not a sound: low-pass them, cutoff around 1.5–4 kHz for sustained voices (higher only for a short attack transient), resonance (Q) at 1 or below unless the resonance is the point.
  - **Envelope everything.** Amplitude (attack 5–30ms so it doesn't click, a decay to a lower sustain, a release of a few hundred milliseconds) and the filter (opens on the attack, closes as the note sustains). A static tone sounds like a test signal.
  - **Thicken by detuning, not by stacking raw shapes.** Two or three slightly detuned copies of one shape (±5–12 cents) with a slow drift read as an instrument; four different shapes summed read as a buzz.
  - **Give it some space.** A short convolution reverb or a filtered feedback delay (low-passed around 2–3 kHz, 15–25% wet, feedback under 0.5) puts it in a room. Dry synth voices sound cheap.
  - **Leave headroom.** Voices sum: scale each by the number playing, put a gentle compressor or limiter on the master, and keep peaks well below full scale. Check a full chord, not one note.
- **Never on by default.** Start muted with a clear control; play only after a user gesture. Level well below full scale.
- **Show it.** The round-4 writing site the rater scored 4 ("exciting, artsy, minimal") drew the clip's sound as a fine line along the photograph and turned it red as it played: sound you can see, quiet around the content.
