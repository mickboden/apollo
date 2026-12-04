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

## Run

Run on 2026-12-02: Apollo from `langdock/apollo-blind-round-7` @ 8b400cf (the round-7 method plus a required `data-signature` mark in the build contract), installed from a snapshot of the plugin tree, against a baseline with no Apollo and no design skills. Same prompts, one Langdock sub-agent per arm, about six to eight running at a time on one shared host, 75-minute budget per arm. `run/` holds run.json, per-arm timings and deviations, and the Apollo arms' critic-bar verdicts (1–7) and gate results. The arm outputs are not committed. The blind rater was built with `node evals/rater.mjs build <runRoot> --round round7 --scale 7`: live pages, Desktop 1440, Laptop 1024, Phone 390, and a Before view for r7-06. Every page was checked in Chrome at all three sizes, scrolled through, standalone and inside the rater. The A/B key, the scores and `cli.mjs variety` on the Apollo outputs are held until the owner has rated.

Deviations:
- Runtime restarts during the run. Apollo arms resumed 0–3 times, baselines 0–2 times. The r7-01 Apollo arm lost its agent after craft loop 2; a fresh agent resumed, never redid, and applied the motion critic's performance fixes.
- Apollo arms did builder work in-thread and spawned only critics. They ran no board or concept mock-ups because the run was unattended. Several used lean or combined critic panels; r7-05 skipped the panel.
- r7-05 first handed over at critic-bar 3 with fixes no critic had checked. The coordinator sent it back for one more craft loop and a critic-bar re-run.
- r7-07 ran over budget (about 82 minutes).
- In r7-01 and r7-04 the last build was not re-judged by critic-bar after small post-loop fixes.
- Photo sites blocked scripted access, so some arms looked up Unsplash credits in the workspace browser or found photo IDs through web search.
- The sandbox clock was unreliable across restarts, so minutes are estimates.

### Apollo gate status (final build, critic-bar 1–7)

| Case | Bar (rounds → final) | progress verify | Remaining gap (critic-bar) |
|---|---|---|---|
| r7-01-scroll-story | 3 → 5, fail 5 (r2) | exit 1 on repeat-gap; bar, render, scenes, style and imagery overridden in writing | the night half can read as a particle effect on dark rather than light in the water (loop-2 build not re-judged) |
| r7-02-phone-app | 3 → 4, fail 4 (r2) | exit 1 on the bar and repeat-gap | the signature tool drawings are small, blunt one-colour stamps; secondary screens generic |
| r7-03-product-page | 4 in all five rounds, fail 4 | exit 1 on the bar and repeat-gap | the product reads as a drawing, not a real object; closing run is template |
| r7-04-expressive-motion | 5 → 5, fail 5 (r2) | exit 1 on the bar; scroll overridden | the signature shrinks in the last third, weakest at the ticket desk |
| r7-05-handmade-brand | 3 → 4, fail 4 (r2) | exit 1 on the bar; style and motion opening overridden | the painted surface reads as a digital filter; below it the page falls back to template |
| r7-06-refine-cheap | 4 → 5 → 4, fail 4 (r3) | exit 1 on repeat-gap; bar overridden at the loop cap; change 92% | the signature reads as a stock image mask; its echo repeats rather than climaxes |
| r7-07-product-ui | 4 → 5, fail 5 (r2) | exit 1 on the bar and repeat-gap | the key controls sit beside the main instrument instead of being part of it |

No Apollo arm passed critic-bar (6 or 7) in round 7.

### Result (rated blind, 1–7 scale, in the pre-filled self-eval rater)

Apollo won 5, lost 1 (r7-04), tied 1 (r7-02). Both weak 2/7 (r7-03, r7-06). Shippable 0/7. Mean score Apollo 2.43, no Apollo 2.43; on 0–1 both 0.24. Apollo per case: 3, 2, 2, 1, 3, 2, 4; no Apollo: 2, 3, 2, 3, 2, 2, 3. The rater never scored above 4. Both weak was ticked exactly where both sides were 2 or lower.

critic-bar was kinder than in round 6: final scores 5, 4, 4, 5, 4, 4, 5 (mean 4.43) against the rater's 2.43, two points too kind on average, never too strict.

The blind judge (`agents/judge.md`, calibrated on rounds 3–6) pre-filled the rater: winner 4/7, both weak 6/7, score MAE 0.86, bias +0.71 (too kind on 11 of 14 sides), chip overlap 1.0 (the rater kept all seven judge chips and added none). Every note was edited. Recorded in `evals/ledger/judge.jsonl`; the rater's corrections are `evals/judge-calibration/round-7.json`.

**Rater bug found by this round (fixed):** the rater loaded the hidden side of each case in a 0×0 frame. The Apollo r7-04 page (a WebGL flock) initialised at 0×0 and never recovered when shown, so the rater saw an empty sky ("cant see any animation, b is broken", score 1). The no-Apollo r7-01 page also showed a black stage instead of its sunset scene until Replay. Both pages work standalone, which is how the judge saw them. The rater now loads each side the first time it is shown, at its real size (test in `test/judge.test.mjs`). The scores stand as rated: they are what the rater saw, and the Apollo page's failure to recover from a resize is a real robustness bug.

Variety on the seven Apollo outputs: no house look. Grounds 4 light, 2 mid, 1 dark; 0 two-tone headlines; accents 2 green, 1 yellow, 1 orange, 1 blue, 1 red.
