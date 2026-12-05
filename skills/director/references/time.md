# Time: budgets per lane, the time check, and what was cut

Round 9 measured it: Apollo took about **69 active minutes a page**, the same model without Apollo about 25. The extra time bought little. Four of five pages were judged 3 at the first full build and were still 3 after 12 more judge loops (one page went from 2 to 3). The rater gave the Apollo pages 2, 2, 2, 2 and 4. Where the minutes went, as a mean per page:

| Phase | Minutes | What happened |
|---|---|---|
| Loading the skill and references | ~6 | one run read for 21 minutes |
| Direction, asset search, fonts | ~7 | one run searched for 18 minutes; photo sites blocked bots; font CSS fixed by hand |
| Best-of-3 first screens with proofs, pick judge | ~14 | the pick judge took 6–19 minutes; option a won 4 of 5, with 2 ties at the top |
| Full page build | ~10 | |
| Gates, first pass | ~8 | run one after another, false alarms re-run by hand |
| Polish loops | ~31 | 18–46 minutes a page; the judge's score moved once in 12 loops |
| Final gates, overrides, hand-over | ~3 | |

The build itself, the part the rater sees, was about a sixth of the time. So the budget below protects the build and cuts the loops.

## Budgets (unattended, minutes from start)

| Lane | Plan (each step done by minute) | Budget |
|---|---|---|
| New, closed brief | load 2 · direction 7 · signature move 19 · build 28 · gates 32 · polish 36 · hand-over 40 | **40** |
| New, open brief | load 2 · direction 6 · three first screens 10 · signature move 20 · build 28 · gates 33 · polish 38 · hand-over 42 | **42** |
| New, landing or editorial page (`--type`) | load 2 · direction + skeleton 8 · move 20 · build (adapt the skeleton) 32 · gates 38 · stretches judged 46 · rebuild from stock 58 · hand-over 60 | **60** |
| Refine | load 3 · direction 6 · build 16 · gates 21 · polish 26 · hand-over 30 | **30** |
| Explore | load 2 · direction 6 · first screens 20 · hand-over 25 | 25 |
| Fix | load 1 · diagnose 4 · build 9 · gates 12 · hand-over 15 | 15 |
| Replicate | load 1 · capture 5 · build 20 · gates 27 · hand-over 30 | 30 |
| Review | load 1 · gates 8 · hand-over 10 | 10 |
| Tweak | build 3 · hand-over 5 | 5 |

**Landing and editorial pages** (owner direction, 2026-12-05) get 60 minutes: starting from a rated skeleton saves the assembly, and the time goes where it buys quality: a stretch judge at three sizes and up to two rebuild loops from stock until every stretch is 5. Report the real minutes (`progress show`), over budget included; never cut the stretch judge to save time.

**Composition first** ([compose.md](compose.md)) fits inside these steps: picking 2–4 patterns and planning the page belong to the direction step (`progress add --phase patterns`, about 3 minutes); adapting them and building the joining sections is the build. Starting from patterns that already run should shorten the build and the polish, not add a phase.

**The signature move** ([lanes/new.md](lanes/new.md) §4b) has a 12-minute box inside the plan (`progress add --phase move`): the move built alone as a demo and judged alone to 5, before the page. It replaced the closed brief's first-screen proof and raised New from 36/40 to 40/42 (compose proof, 2026-12-05: both pages scored 3 in 28–29 minutes because the page's own move was built in passing). The move starts from a library pattern rated 5 or kept at 4 (`patterns pick --move`), and **whenever it needs real work a parallel move builder starts it at minute 2**, alongside the direction and the imagery, so the box runs inside the direction step rather than after it (proof v2: the product move overran its box from minute 23 to 28 because it started after direction). The joins pass runs with the self-judge, inside the gates step.

A brief is **closed** when the request names its core move, scene or look ("the watch comes apart on scroll", "a risograph poster"): one direction is built. It is **open** when it names none of them: best of 3 first screens. Every round-9 brief was closed. A person who asks for "thorough" or sets a budget (`--budget`) stretches the plan in proportion.

## The time check

1. `cli.mjs progress start --lane <lane> --request "<one line>" [--open]` sets the budget from the table.
2. After every phase, `cli.mjs progress add --phase <phase>` prints the time line, and `cli.mjs progress time` shows it on its own: **on-track**, **behind** (more than 2 minutes past the minute the step was due) or **over** (past the budget), with what to cut.
3. When behind, cut from the later steps in this order, and say what was cut in the hand-over:
   1. advisory passes (scenes, signature, the opening jank check on a busy machine);
   2. re-check only the gates the last change touched;
   3. no polish loop: hand over the judged build with its three flaws;
   4. no re-judge: restore the last judged snapshot (`polish restore`) and list the unfixed flaws.
4. Never cut: the hard gates (flow, mount, scroll, imagery, render basics), the first self-judge, and the honest score and flaws in the hand-over. Twice the estimate still means stop and ask (SKILL.md §4).

## What changed, and why

- **Best of 3 only for an open brief, and lighter.** Three first screens only (no proofs), built in parallel, and a fast pick judge on the 1440 and 390 opening frames. A closed brief builds its one direction, with its first screen and the core-motion proof first, then the page. Saves about 8–10 minutes a page; round 9 could not show the three-way pick paid for itself.
- **One polish loop by default, and a flat score stops it.** `polish record` reports `flat-score` when a loop leaves the judge's score where it was (under 5): hand over the best snapshot with its three flaws. A second loop only when the first raised the score and `progress time` is on track. Saves about 20 minutes a page. `progress verify` agrees: after a flat-score stop, the target met or the budget spent, a self-judge at 3 or less (and a failed bar) is a `NOTE` for the hand-over, not a failure. New and Refine no longer require a bar result (the self-judge stands in; record `bar=skipped` or nothing). When the judge sees a copy, record `polish record --file <copy> --page out/index.html` so `polish restore` writes to the page.
- **Gates in parallel.** `cli.mjs gates <page> --lane new --type <type> --record` runs the lane's CLI gates three at a time, then the timing-sensitive ones (mount `--motion`, the opening) alone after them, writes logs to `.design/gates/` and records each result in progress. On a round-9 page: 65 s against about 139 s one after another, with no hand-typed command lines to get wrong.
- **The self-judge runs alongside the last gates,** and its brief passes the mount and scroll results of the same build so the judge does not run them again.
- **Critics:** the full panel only for "thorough". Otherwise New gets one combined critic, run at the same time as the self-judge; skip any critic whose verdict did not change the page in the last round.
- **Assets and fonts.** Searches, size probes and font files are cached on disk for 7 days (`APOLLO_CACHE_DIR`, `APOLLO_NO_CACHE=1` to turn it off; `assets search --no-cache`). `cli.mjs assets font "<Family>" --source fontshare|google [--weights 400,700] [--italic] --out fonts` downloads a family and writes a local CSS file and the link tag, so the page works under file:// and offline. Cap the photo search at about 5 minutes, then use the best found.
- **Read less.** Load the lane file and only the references the brief needs (imagery for a photo page, three-d for a 3D page), not every reference.

**Expected:** about 40 minutes for a closed New page and 42 for an open one (36/40 before the signature-move box); at round 9's mix (all closed) about 40 against 69. Refine about 30, Fix about 15. Round 10 measures it from `progress show` and `polish show`.
