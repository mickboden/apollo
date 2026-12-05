# Hand-made

For briefs that say made by hand, painted, drawn, crafted, tactile, hand-bound, letterpress or naive. Hand-made work has a tone spec in the Direction (style.md, "Tone spec"). This file is the toolkit for building it, and the rule for when a loop stops working.

Round 6's notebook brief asked for something that would "feel made by hand, not a tech shop". The build was a cream page, olive cloth, the stock "old book" face IM Fell English, and a notebook drawn as clean CSS shapes with an even outline. critic-bar scored it 4, 4, 4 over three loops with the same gap each time: "the notebook never looks like a real made object". The rater: "both don't look self-built and high quality … looks like one prompt". Round 5's painted poster, built with real paint filters and textures, "looks actually drawn".

## Painted means painted (round 7)

Round 7's ice-cream shop: the page whose painted board "paints itself on" was the real idea and won; the other "looks like cartoon clipart, not painted". Flat vector shapes with a texture overlay are clipart. Painted work shows the brush: uneven edges, pigment that pools and drags, layered strokes, paper or board showing through, a limited pigment family, at the level of the painted finance screen in the rater's references. If the painting can't reach that level in the time, paint less (one board, one scene) and paint it well, and use real photographs for everything else, graded to the painting's palette. Photos next to a painted world must look as good as the painting, or they make the page look cheap ("the pictures in a look cheap and sloppy").

## The toolkit

Use at least three of these on any hand-made page. Each comes with the way it fails.

1. **Irregular drawn strokes.** A pen line is a filled shape: it starts and ends thin, swells with pressure, wanders slowly off-true and overshoots its corners. `cli.mjs handmade stroke "x,y x,y …" --width 4` returns one as an SVG path. Draw rules, underlines, arrows, borders and the product outline this way. *Fails as:* an SVG `stroke-width` with round caps (even, mechanical), or random jitter at every point (shaky, not drawn).
2. **Real material textures.** Use photographs of the actual material: the bookcloth weave, the paper's tooth, the board edge, the thread. Find them with `cli.mjs assets search` (Commons, Openverse; Unsplash or Pexels only with an API key), cropped tight, used at or under their native size, and laid in with `mix-blend-mode: multiply` over the colour. The product itself is a photographed object or a painted one, never a CSS drawing. *Fails as:* CSS noise alone (it reads as grain on a screen, not as material), or a flat vector of the product.
3. **Painted surfaces** (the round-5 approach). `cli.mjs handmade filters --ink "<the palette's dark pigment>"` prints four SVG filters. `paint` displaces edges with low- and high-frequency turbulence, drags darker pigment in streaks and pools it at the rim. `crayon` adds grain holes, `rough` gives an inked edge and `stamp` a printed impression. Apply `filter="url(#paint)"` to blocks of colour, shapes and illustrations, never to body text or controls. The painted references in the top tier (bar/top.md, "Painted world") show the level: visible brushwork, hatching and a single pigment family. *Fails as:* the same filter on everything (one brush everywhere is still a filter), or paint on the working UI.
4. **Hand lettering instead of a stock face.** Draw the display line: a few words, lettered with the same tool as the strokes (`handmade stroke` per letter stroke, or a scanned or traced hand), set as SVG with a text alternative. Body and UI text stay in a plain, well-made text face. *Fails as:* IM Fell, Cormorant Garamond, EB Garamond, Playfair, Cinzel, Caveat, Patrick Hand and the other fonts that mean "old book" or "handwriting" to a model. `cli.mjs direction` fails `direction-stock-period-face` on these in a hand-made Direction unless the brand already uses them.
5. **Imperfect layout.** Pieces sit like things placed by hand: rotated 0.5–2°, overlapping a column edge, a strip of tape or a pin, margins that differ a little inside a strict grid. Stop at the working UI: prices, options, the basket button and forms stay true, level and aligned. *Fails as:* every card rotated the same way (a pattern, not a hand), or a wobbly checkout.

The palette comes from the material photograph (style.md, "Palette from a source"; `cli.mjs palette sample <photo>`), not from "cream and olive".

## When the gap repeats

**When critic-bar returns the same gap twice, the next loop changes method, not polish.** A repeat is the same gap kind, the same failing score or the same words twice. Record each verdict with `cli.mjs progress bar --score <n> --gap "<gap>" --kind <kind>`. After a repeat, the next verdict must carry `--method "<what changed in method>"`, or `progress verify` fails `repeat-gap`. Polishing the same drawing for a third loop is what round 6's notebook did.

A method change replaces the medium or the source of the thing that keeps failing:

| Gap that repeats | Polish (not enough) | Method change |
|---|---|---|
| the product never looks made | a better CSS outline, more shading | a photographed product, or a painted one built with the paint filter and real texture photographs |
| looks drawn by a vector tool | thicker lines, rounder caps | pressure strokes (`handmade stroke`) for every line, plus one lettered display line |
| looks like one prompt | a different hue | resample the palette from a photograph of the material and rebuild the type from the subject's world |
| the photographs read as stock | stronger grading | another source set shot in one light, or drawn or painted pictures instead of photographs |
| the signature is timid | a bigger margin around it | make it the hero at full scale and cut what competes with it |
