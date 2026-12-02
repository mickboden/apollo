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

## Run

Run on 2026-12-02: Apollo from `langdock/apollo-blind-round-6_2e6016fe` @ ea31688 (round-6 fixes plus the round-5 rater tooling, critic-bar on 1–7 with a pass only at 6 or 7) against a baseline with no Apollo and no design skills, same prompts, one Langdock sub-agent per arm, about six or seven running at a time on one shared host, 75-minute budget per arm. `run/` holds run.json, per-arm timings and the Apollo arms' critic-bar verdicts and gate results. The arm outputs are not committed. The blind rater was built with `node evals/rater.mjs build <runRoot> --round round6 --scale 7` (live pages, Desktop 1440, Laptop 1024, Phone 390, a Before view for r6-07). After the owner rated, the A/B key (`run/sheets-key.json`), the scored result (`run/rater-result.json`, from `node evals/rater.mjs score <runRoot> --label round6-fixes`, appended to the ledger with `scale: 7`) and `cli.mjs variety` on the seven Apollo outputs (`run/variety.json`) were committed.

Deviations: runtime restarts killed arms and critics repeatedly (Apollo arms resumed 2–6 times each, baselines 0–4 times); two Apollo arms (r6-02, r6-06) lost their agent and were respawned to resume, never redo; Apollo arms did builder work in-thread and spawned only critics, ran no board or concept mock-ups (unattended), several used one combined critic instead of the full panel and ran the panel in parallel with critic-bar; r6-04 ran over the 75-minute budget (about 78 minutes, estimated); r6-03 ran four craft loops, past the usual cap; r6-01's cinematic motion dial was not accepted by the CLI and fell back to calm; the sandbox clock was unreliable across restarts, so minutes are the arms' own estimates.

### Apollo gate status (final build, critic-bar 1–7)

| Case | Bar (rounds → final) | progress verify | Remaining gap (critic-bar) |
|---|---|---|---|
| r6-01-scroll-landing | 4 → 5 → 5, fail 5 (r3) | exit 1 on the bar, no override; small fixes landed after r3 | the cabin, the thing sold, shows only as a dim bunk photo and a spec table |
| r6-02-phone-task | 4 → 5 → 5 → 5, fail 5 (r4) | exit 1 on the bar | the washer portholes on Home are timid |
| r6-03-dense-screen | 5 in all five rounds, fail 5 | exit 0, bar overridden at the loop cap (four craft loops) | the "needs a boat" dispatch panel reads backwards |
| r6-04-expressive-3d | 3 → 5, fail 5 (r2) | exit 1 on the bar; one combined critic | the synth reads as a flat vector mock-up |
| r6-05-handmade-product | 4 in all three rounds, fail 4 | exit 0, bar and density overridden; slop and tone critics not re-checked | the notebook never looks like a real made object |
| r6-06-portfolio | 4 → 4 → 5 → 5, fail 5 (r4) | exit 1 on the bar | the stock photos do not read as one studio's places |
| r6-07-refine-sloppy | 4 → 5 → 5, fail 5 (r3) | exit 0, bar and flow 1440 overridden; change 87%; motion dial expressive | the lower half is forgettable |

No Apollo arm passed critic-bar (6 or 7) in round 6.

### Result (rated blind, 1–7 scale)

Apollo won 6, lost 1 (r6-01), tied 0. Both weak 2/7 (r6-01, r6-05). Shippable 0/7. The owner left the no-Apollo score on r6-07 blank (note: "b is just pure slop"), so it counts as missing. Mean score Apollo 3.29 over 7 cases and 3.33 over the 6 fully rated cases; no Apollo 2.50 over those 6. On 0–1, `(s − 1) / (scale − 1)`: Apollo 0.38 (0.39 without r6-07), no Apollo 0.25. Apollo per case: 2, 4, 4, 5, 2, 3, 3; no Apollo: 2, 2, 3, 4, 2, 2, –. No winner was scored below its loser. critic-bar was kind: exact on 1/7 (r6-04), within one point on 3/7, a mean of 4.86 against the owner's 3.29, and 3 points too high on r6-01, which Apollo lost. All seven fail verdicts were right: nothing shipped.

Variety on the seven Apollo outputs: pass, no findings. Grounds 4 light, 3 dark (r6-01, r6-03, r6-04, the three briefs that implied dark or left the style open); 0 two-tone headlines; 7 different display faces (Gloock, Rubik, Atkinson Hyperlegible Next, Anybody, IM Fell English, Source Serif 4, Archivo); accents orange 3 (r6-01, r6-05, r6-07), blue 2, red 2.
