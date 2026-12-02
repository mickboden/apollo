# Round 7 cases

Seven hand-written cases with new invented brands (none from earlier rounds; recorded in `history.json` with `"seed": "round-7-hand"`). Same preamble and output rules as round 6. The briefs imply their style and never name colours: two point to dark or mid grounds (a night paddle on a glowing lagoon, a dim radio studio), four are likely light, one is bold and motion- or 3D-led (open ground), and one asks for a hand-painted feel. The mix covers what the round-7 method changes target: a cinematic scroll story (scenes and signature motion), a phone task that also needs character (first screen and signature), a physical product sold on its photos (imagery), an expressive motion piece (opening smoothness), a painted brand page (hand-made toolkit), a "less cheap, less sloppy" Refine (palette, change) and a product-UI screen.

Each prompt.md is a casual request in the owner's voice plus the unattended preamble, the facts and the output rules; each case.json carries the `rater` field (brand, kind, optional defaultDevice) for `evals/rater.mjs build` and an `intendedStyle` note for the variety check.

| Case | Brief | Intended style |
|---|---|---|
| r7-01-scroll-story | [New] cinematic scroll story · Brinelight (night kayak trips on a bioluminescent lagoon) · the evening told as you scroll, sunset to glowing water; pick a night and book seats, mostly on a phone | dusk into night: dark or mid, cinematic |
| r7-02-phone-app | [New] phone app, main task end to end · Tinkershed (neighbourhood tool library) · purpose and next tap clear in seconds, with character; borrow a tool to a locker code (rater opens on Phone) | light, everyday utility with character |
| r7-03-product-page | [New] product page for a physical product · Harbel Rolltop (waxed-cotton backpack) · the bag has to look great; pick colour and size, add to cart | light, product-led, outdoors |
| r7-04-expressive-motion | [New] expressive piece, motion / 3D led · Skein (touring show about starling murmurations) · people should stare; still gives tour dates and tickets | bold and expressive, motion- or 3D-led, style open |
| r7-05-handmade-brand | [New] hand-made / painted brand page · Gullsby's (seafront ice cream parlour with a hand-painted flavour board) · today's flavours, hours, order a tub | hand-made or painted, warm, light |
| r7-06-refine-cheap | [Refine] "looks cheap and a bit of a mess, make it less cheap and less sloppy" · Pebbleford Vets (family vet practice) · start page in `fixtures/site/` (rater has a Before view) | trustworthy local practice; style open, likely light |
| r7-07-product-ui | [New] product-UI screen · Quillon (on-air desk for a small radio station) · what's playing, time to the mic, what's next, callers, at a glance in a dim studio | dark or mid, quiet, exact |
