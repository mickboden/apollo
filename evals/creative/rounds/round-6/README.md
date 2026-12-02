# Round 6 cases

Seven hand-written cases (made with a small script, not the generator, so each artifact type and style could be chosen). Round 5 came back 7/7 light because six of its seven briefs asked for a light page, so round 6 spreads the styles on purpose and lets each brief imply its style instead of naming colours: two briefs point to dark or mid grounds (a night train, a dim control room), one is bold and motion- or 3D-led, one asks for a hand-made feel, and three are likely light. Each prompt.md is a casual request in the owner's voice plus the unattended preamble, the facts and the output rules; each case.json carries the `rater` field (brand, kind, optional defaultDevice) that `evals/rater.mjs build` uses and an `intendedStyle` note for the variety check.

| Case | Brief | Intended style |
|---|---|---|
| r6-01-scroll-landing | [New] scroll landing, first screen must grab · Owlstead (night train Amsterdam to Barcelona) · land from an ad on a phone, pick a date and book a cabin | night to dawn: dark or mid, cinematic |
| r6-02-phone-task | [New] phone app, main task end to end · Spinlot (shared laundry rooms) · book a washer and see the time left; clear to a first-timer (rater opens on Phone) | light, everyday utility |
| r6-03-dense-screen | [New] dense operations screen · Northvane (offshore wind, 64 turbines) · spot down or hot turbines and send a boat inside the weather window, all night in a dim room | dark or mid, quiet |
| r6-04-expressive-3d | [New] expressive launch page · Halvard Strata (hardware synth) · "woah", the sound made visible, big motion or 3D, still says what it is and takes pre-orders | bold, motion- or 3D-led, open |
| r6-05-handmade-product | [New] product page · Fennick Bindery Fieldbook (hand-bound notebook) · feel made by hand, not a tech shop; pick cover and paper, add to basket | hand-made or painted, tactile |
| r6-06-portfolio | [New] portfolio · Studio Halm (landscape architecture) · six projects, calm and confident, stands out without shouting | calm, light |
| r6-07-refine-sloppy | [Refine] "it looks sloppy and kind of cheap, make it look less sloppy" · Copperspoke Cycles (bike repair) · start page in `fixtures/site/` (rater has a Before view) | trustworthy shop, open, likely light |

Recorded in `history.json` with `"seed": "round-6-hand"`. No brand from earlier rounds is reused.
