# Round 5 cases

Seven hand-written cases (made with a small script, not the generator, because the generator cannot be told which artifact type to draw). Like round 4, round 5 mixes expressive work (a scroll-led landing, a real-time 3D product, a painted poster, an editorial long read) with product UI (a phone task flow, a dense dashboard) and one Refine of a cheap-looking start page. Each prompt.md is a casual request plus the unattended preamble, the facts and the output rules; each case.json carries the `rater` field (brand, kind, optional defaultDevice) that `evals/rater.mjs build` uses.

| Case | Brief |
|---|---|
| r5-01-scroll-landing | [New] scroll-led landing · Sunnyrind (cold-pressed Sicilian citrus juice) · the scroll tells tree to bottle · sunny and fresh |
| r5-02-3d-object | [New] 3D product page · Nocta (home star projector) · turn it in 3D, switch it on to see what it projects |
| r5-03-painted-poster | [New] event page as a poster, painted · Muddle Hill Picture Book Fair · fell out of a picture book, wonky, times and directions at a glance |
| r5-04-phone-task | [New] phone app, main task end to end · Wavelet (children's swim school) · book a catch-up lesson on a phone (rater opens on Phone) |
| r5-05-dense-screen | [New] data-dense product screen · Ventry (classroom air) · 6 schools, ~180 rooms, spot high-CO2 rooms and act |
| r5-06-editorial | [New] editorial long read · Tidewright magazine · "The last net menders of Brixholm", calm |
| r5-07-refine-cheap | [Refine] "it looks cheap, make it properly designed" · Wagtail Grooming Parlour · start page in `fixtures/site/` (rater has a Before view) |

Recorded in `history.json` with `"seed": "round-5-hand"`.

## Run

Run on 2026-12-01: Apollo from `langdock/apollo-round5-fixes` @ 3c2909f against a baseline with no Apollo and no design skills, same prompts, one Langdock sub-agent per arm, all 14 in parallel on one shared host. `run/` holds run.json, per-arm timings, the Apollo arms' critic-bar verdicts and gate results, and `cli.mjs variety` on the seven Apollo outputs. The arm outputs are not committed. The blind rater was built with `node evals/rater.mjs build <runRoot> --round round5`. After the owner rated, the A/B key (`run/sheets-key.json`) and the scored result (`run/rater-result.json`, from `node evals/rater.mjs score <runRoot> --label round5-fixes`) were committed.

Deviations: runtime restarts roughly every 10–30 minutes killed arms and critics repeatedly; Apollo arms did builder work in-thread and spawned only critics; two Apollo arms (several times each) and one baseline arm were respawned to resume (never redo); the sandbox clock was unreliable across restarts, so minutes are the arms' own estimates; motion measurements were noisy under load and were re-run once where they failed; image hosts blocked automated lookups, so some arms on both sides used fewer or no photographs.

### Result (rated blind, 1–5 scale, the last round on it)

Apollo won 6, lost 0, tied 1 (r5-04). Both weak 2/7 (r5-01, r5-04). Shippable 0/7. Mean score Apollo 3.14, no Apollo 2.14; on 0–1, `(s − 1) / (scale − 1)`, 0.54 and 0.29. No winner was scored below its loser. Apollo per case: 2, 4, 3, 2, 4, 4, 3; no Apollo: 2, 2, 2, 2, 2, 3, 2. critic-bar's final scores were exact on 4/7 and within one point on 7/7, but its two passes (r5-05, r5-06 at 4) did not ship; from round 6 the rater and critic-bar score 1–7 and pass only at 6 or 7.

### Apollo gate status (final build)

| Case | Bar (first → final) | progress verify | Other gates |
|---|---|---|---|
| r5-01-scroll-landing | fail 3 → fail 3 (r4) | exit 0 with overrides (bar at loop cap, slop critic, motion frames) | all pass |
| r5-02-3d-object | fail 3 → fail 3 (r3, `three-d-below-bar`) | exit 1 on the bar; bar not re-run after a last phone-margin CSS fix | all pass |
| r5-03-painted-poster | fail 3 → fail 3 (r4) | exit 0, bar fail recorded as loop-cap override | all pass (render, motion with overrides) |
| r5-04-phone-task | fail 3 → fail 3 (r3) | exit 0, bar loop-cap override | all pass |
| r5-05-dense-screen | fail 3 → pass 4 (r6) | exit 0 | all pass (render override; scroll not needed) |
| r5-06-editorial | fail 3 → pass 4 (r5, one craft loop over the cap) | exit 0 | all pass |
| r5-07-refine-cheap | fail 3 → fail 3 (r4) | exit 0, bar loop-cap override | all pass incl. change `--weak --structure` |

Variety on the seven Apollo outputs: fail. Grounds 7 light, 0 mid, 0 dark; 0 two-tone headlines; 7 different display faces; accents red 4, purple 1, none 2. Six of the seven briefs ask for a light page.
