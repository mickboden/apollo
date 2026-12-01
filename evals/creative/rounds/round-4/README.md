# Round 4 cases

Seven hand-written cases in the generator's v2 format (real photographs allowed; one pinned CDN library from jsdelivr or unpkg allowed). They were hand-written because the generator cannot be told which artifact type to draw, and round 4 deliberately mixes expressive work (scroll motion, real-time 3D, a gig poster, a writing site) with product UI (a phone task flow, a dense ops screen) and one Refine of a sloppy start page.

| Case | Brief |
|---|---|
| r4-01-motion-landing | [New] landing page, motion-led · Kessa Aero (airborne wind energy) · for harbour authorities and coastal councils looking for local renewable power · calm and powerful |
| r4-02-webgl-object | [New] real-time 3d product page · Arvo Bell Foundry (bell foundry) · for architects, churches and private collectors commissioning a bell · heavy, exact and warm |
| r4-03-poster | [New] event page that works like a poster · SINTER (noise music) · for young noise and electronic music fans and the local art crowd · raw, loud and a little dangerous |
| r4-04-phone-task | [New] phone app, main task end to end · Morrin (tool library) · for renters and first-time homeowners doing small jobs · friendly and practical |
| r4-05-dense-ops | [New] data-dense operations screen · Quarrow (cold chain logistics) · for shift dispatchers who watch this screen all day · calm, clear and serious |
| r4-06-writing-site | [New] personal site and journal · Oren Vaal (field recording) · for film sound editors, museum curators and people who like reading about sound · quiet, exact and curious |
| r4-07-refine-sloppy | [Refine] refine: make this site look less sloppy · Harlow & Finch Cycle Works (bike repair) · for commuters and weekend riders in the neighbourhood · friendly and dependable |

Recorded in `history.json` with `"seed": "round-4-hand"` and `"handWritten": true`, so later seeds avoid their brands and artifact+domain pairs; no numeric seed regenerates them. Each case.json carries a `rater` field (brand, kind, and an optional defaultDevice) that `evals/rater.mjs build` uses for the blind rater.

## Run

Run on 2026-12-01: Apollo from `langdock/round4-fixes` @ 9eb3622 against a baseline with no Apollo and no design skills, same prompts, one Langdock sub-agent per arm, all 14 in parallel. `run/` holds run.json, per-arm timings and the Apollo arms' critic-bar verdicts and gate results. The arm outputs are not committed. The A/B key (`run/sheets-key.json`) and the scored result (`run/rater-result.json`, also appended to `evals/ledger/creative.jsonl`) were added after the owner rated; see `results.md`. The blind rater was built with `node evals/rater.mjs build <runRoot> --round round4`.
