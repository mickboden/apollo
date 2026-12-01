# Real-time 3D and sound

A 3D object on a page is either the best picture on it or a liability. In blind round 4 a page for a cast-bronze bell put a real-time 3D bell at its centre; neither the Apollo build nor the baseline made the bell look good (one read as plastic, the other as a grey blob), and the photographs on the same page were what the rater liked. A 3D hero that looks worse than a photo of the same object loses to the photo.

## Build it like a product shot

- **Start from reference photographs** of the real object: three or four angles, close-ups of the material, how it catches light. Keep them open while you build.
- **Silhouette first.** Model the profile from the reference (a lathe from the measured curve, not a stretched sphere). Wrong proportions can't be saved by materials.
- **Physically based materials.** `MeshPhysicalMaterial` (or the engine's PBR equivalent) with the right metalness and roughness: bronze is metal 1.0, roughness about 0.25–0.45, with variation. Use material maps (roughness, normal, and an ambient-occlusion or patina map), even small procedural ones; a flat roughness reads as plastic.
- **An HDR environment.** Metal shows what it reflects: load an equirectangular HDR (a studio or a soft interior, `RGBELoader` + `PMREMGenerator`) as the environment, plus one key light for the highlight. No environment means black or grey metal.
- **Tone mapping and colour:** ACES or AgX tone mapping, sRGB output, physically correct lights. Soft contact shadow under the object.
- **Detail where the eye lands:** edges with a small bevel, a lip, an inscription or a seam that catches light. Perfectly smooth CG reads as fake.

## Judge it against a photo before the page

Render the object at hero size, at 1440 and 390, and put it next to a reference photograph of the real thing. Ask: would someone take it for a photo at a glance? If not, it isn't the hero yet. Do this **before** building the page around it.

**Fallback when it doesn't hold up:** the photograph (or a still, carefully lit render) becomes the hero, and the 3D shrinks to a small interaction where its realism matters less: turn the object in a detail panel, strike it, see the sound. Never ship a weak 3D object at hero size because it was the plan. `critic-bar` and `critic-slop` fail it as `three-d-below-bar` (slop-list.md).

## Performance

- Cap the pixel ratio at 2, use one draw-heavy object, compress geometry and textures (Draco or meshopt, KTX2), and pause rendering when the canvas is off screen.
- Under reduced motion, show the object still at its best angle.
- Measure frames with `cli.mjs motion`; the smoothness rule in [motion-standard.md](motion-standard.md) applies.

## Sound

Sound is part of the interaction or it isn't there.

- **Good samples or careful synthesis.** A recorded strike of a real bell (licensed, credited), or modal synthesis with the object's real partials (a bell has a hum, a prime, a tierce a minor third up, slow decay). A single sine with an envelope sounds like a test tone.
- **Tied to the interaction:** the sound answers a gesture (a strike, a drag, a release) and its loudness and pitch follow it (harder strike, louder; bigger bell, lower).
- **Never on by default.** Start muted with a clear control; play only after a user gesture. Level well below full scale.
- **Show it.** The round-4 writing site the rater scored 4 ("exciting, artsy, minimal") drew the clip's sound as a fine line along the photograph and turned it red as it played: sound you can see, quiet around the content.
