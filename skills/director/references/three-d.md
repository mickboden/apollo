# Real-time 3D and sound

A 3D object on a page is either the best picture on it or a liability. In blind round 4 a page for a cast-bronze bell put a real-time 3D bell at its centre; neither the Apollo build nor the baseline made the bell look good (one read as plastic, the other as a grey blob), and the photographs on the same page were what the rater liked. A 3D hero that looks worse than a photo of the same object loses to the photo.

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

## Sound

Sound is part of the interaction or it isn't there.

- **Good samples or careful synthesis.** A recorded strike of a real bell (licensed, credited), or modal synthesis with the object's real partials (a bell has a hum, a prime, a tierce a minor third up, slow decay). A single sine with an envelope sounds like a test tone.
- **Tied to the interaction:** the sound answers a gesture (a strike, a drag, a release) and its loudness and pitch follow it (harder strike, louder; bigger bell, lower).
- **Never on by default.** Start muted with a clear control; play only after a user gesture. Level well below full scale.
- **Show it.** The round-4 writing site the rater scored 4 ("exciting, artsy, minimal") drew the clip's sound as a fine line along the photograph and turned it red as it played: sound you can see, quiet around the content.
