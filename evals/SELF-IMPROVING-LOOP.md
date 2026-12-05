# The self-improving loop: blind judge, rater, calibration

Every blind round costs the rater an hour or more of looking at fourteen pages. The loop below lets a blind judge do the first pass and the rater only confirm or correct it, and it measures, every round, whether the judge is close enough that some rounds could skip the rater.

## The cycle

1. **Run the round** as usual (`run-blind.mjs`, `collect.mjs`). Nothing changes for the arms.
2. **Make blind copies for the judge.** `rater.mjs build` already strips markers only one arm writes (`data-signature`, see `MARKER_ATTRS` in `lib/rater.mjs`); the judge gets `brief.md`, `A.html`, `B.html` and, on a Refine or Fix, `before.html` per case. Concept-describing run notes (critic-bar verdicts, gate tables, timings) stay out of the repository until the rater has rated.
3. **Judge each case blind**, one judge per case, in parallel ([agents/judge.md](../agents/judge.md)). Spawn each with no parent context (the judge must never learn the sides) and give it the calibration files: every `evals/judge-calibration/round-N.json` so far. The judge uses each page at 1440, 1024 and 390 with `evals/judge-look.mjs` (the opening as frames, the full scroll, the core task clicked through with `--do`), plus `cli.mjs motion --opening` and `cli.mjs scroll`, and writes `<case>/judge.json`: winner, both weak, per side a 1–7 score, chips from the rater's list and would-ship, and a short note in the rater's voice.
4. **Build the pre-filled rater:** `node evals/rater.mjs build <runRoot> --round roundN-selfeval --prefill <judgeDir>`. Every judge value shows in **blue**. The rater clicks a blue value to keep it, or uses Approve side, Approve case (key Y); any change makes the field the rater's (**black**). A blue chip clicked is removed; kept chips and chips the rater adds are black. Each case shows "n/9 confirmed"; export warns while anything is still blue.
5. **Score:** `node evals/rater.mjs score <runRoot> --paste <export>`. The owner lines of the export carry only confirmed values, so an untouched blue value is never counted as a rating. On top of the usual tally, score measures the judge against the rater on every confirmed field and appends it to `evals/ledger/judge.jsonl`:
   - **winner agreement** (share of cases with the same pick; a tie only matches a tie),
   - **score MAE** per side and overall, and **signed bias** (judge minus rater; positive = too kind),
   - **both-weak agreement**,
   - **chip overlap** (Jaccard over the sides where either picked a chip, plus shared / judge / rater counts),
   - how many fields were approved, edited or left untouched.
6. **Calibrate.** score writes the round's confirmed values and the judge's values side by side to `evals/judge-calibration/round-N.json`, with the fields the rater edited. The next round's judges read every calibration file, and critic-bar reads them too (its step 0). A round rated without pre-fill is measured with `rater.mjs agree <judgeDir> --paste <export>` and its export becomes a calibration file the same way.
7. **Tighten when the judge drifts.** If the mean signed bias is more than +0.75 (too kind) or the judge misses the winner on more than two cases of seven, add the misses to `agents/judge.md` as named examples ("you scored X 4, the rater 2: …") before the next round, as was done for critic-bar.

## When a round may skip the rater

**Judge-only rounds are allowed when, in each of the last two rounds the rater rated, the judge agreed on the winner in at least 85% of cases (6 of 7), its score MAE was at most 0.75 on the 1–7 scale and its signed bias at most +0.5** (`THRESHOLD` and `judgeOnlyAllowed()` in `lib/judge.mjs`; a judge that is close on average but systematically kind would pass weak work). Both-weak agreement is reported.

Even then:
- **Ship calls are never judge-only.** A page the judge would ship (6 or 7) goes to the rater before it is called shippable.
- **Spot-checks:** in a judge-only round the rater still rates two cases chosen at random after the judge has finished (blind, without pre-fill; `pickSpotCases()`). If either winner differs or a score is off by 2 or more (`spotCheck()`), the round counts as rated by the rater only, and the next round needs the rater in full: record the round with `spot: { ok }` and `judgeOnlyAllowed()` refuses the next one.
- **Every third round is rated in full** by the rater regardless, so the calibration keeps up with the rater's taste: `judgeOnlyAllowed()` refuses a third judge-only round in a row.
- A judge-only round is recorded with `source: judge` in the ledger and its means are never mixed with rater-rated rounds.

## Files

| File | What |
|---|---|
| `agents/judge.md` | The blind judge |
| `evals/judge-look.mjs` | Contact sheets: opening, scroll, controls, task steps at 1440, 1024 and 390 |
| `evals/lib/judge.mjs` | Pre-fill values, the pre-filled export, agreement, the judge-only threshold, calibration examples |
| `evals/rater.mjs` | `build --prefill`, `score` (pre-filled exports), `agree` (a plain export against a judge run) |
| `evals/judge-calibration/round-N.json` | The rater's ratings (rounds 3–6) and, from round 7, the rater's confirmations and corrections of the judge |
| `evals/ledger/judge.jsonl` | Judge vs rater, one line per round |

## Where the judge stands

**Round-6 validation** (judge calibrated on rounds 3–5 only, against the rater's round-6 ratings; `evals/ledger/judge.jsonl`, label `validation`): winner 3 of 7 (43%), both weak 5 of 7, score MAE 0.77 (A 0.57, B 1.0), bias +0.31, chip overlap 0.06 (the judge picked 25 chips, the rater 3). Not too kind, but far from the winner threshold: the judge under-calls both weak, rewards a charming concept over a finished page, and over-uses chips. Those misses are now named in `agents/judge.md` and the round-6 ratings are a calibration file. Judge-only rounds are not allowed until two rated rounds in a row clear the threshold.

**Round 7** (first pre-filled round, judge calibrated on rounds 3–6; label `round7`): winner 4 of 7 (57%), both weak 6 of 7, score MAE 0.86 (A 0.71, B 1.0), bias +0.71, chip overlap 1.0 (the rater kept all seven judge chips and added none). Too kind on 11 of 14 sides. The rater confirmed every field and edited every note. Neither round clears the threshold. Next: re-anchor the judge on the rater's rounds 6–7 before round 8.

**Round-8 re-anchor** (before round 8; leave-one-round-out reruns of rounds 6 and 7: the round-6 rerun calibrated on rounds 3, 4, 5 and 7, the round-7 rerun on rounds 3–6). The judge got a scale anchored on the rater's rounds 6–7 (mean 2.6; 4 is rare), hard rules (then: start at 3, six cap flaws, broken motion 1–2, both weak exactly when both sides are 2 or less, a named neighbour for 5) and the `cli.mjs mount` check. The calibration files were held out, but the rules were written from the rater's round-6 and round-7 notes, so these numbers are partly in-sample.
- First strict version (label `strict-loro`): round 6 winner 4/7, both weak 5/7, MAE 0.69, bias −0.54; round 7 winner 4/7, both weak 1/7, MAE 0.57, bias −0.43. Over-corrected: two small flaws made almost every page a 2.
- Softened once (label `strict-loro-v3`; one or two cap flaws cap at 3, three or a whole-page AI look at 2, a working page with a real idea is at least 3, a 4 allowed with one minor flaw). It reused the first rerun's screenshots. Round 6 winner 4/7, both weak 5/7, MAE 0.54, bias −0.08; round 7 winner 6/7, both weak 5/7, MAE 0.29, bias +0.14. That clears the MAE and bias targets (≤ 0.7, ≤ +0.3) in both rounds and the winner threshold in round 7 only, so judge-only rounds stay off until round 8 is rated with the pre-fill.
- critic-bar now uses the same scale and rules, lists flaws first, and its score is void when it is more than one point above the blind judge's solo score on the same build (round 7: critic-bar 4.43 vs the rater's 2.43 on Apollo's pages).

**Round 8** (first round judged with the re-anchored judge and its pre-fill; label `prefill`): winner 5 of 7 (71%), both weak 7 of 7, score MAE 0.50, bias +0.07. MAE and bias clear the threshold; the winner rate does not.

**Round 9** (label `prefill`, 5 cases): winner 3 of 5 (60%), both weak 4 of 5, score MAE 0.50, bias +0.10. MAE and bias clear again; the winner rate is below 85% in both round 8 and round 9, so judge-only rounds stay off.

**The judge now** (agents/judge.md, from round 9 on): **no starting score**. It looks at everything first (three sizes, opening frames, scroll, the core task walked, `cli.mjs mount`), lists every flaw and marks it heavy (first screen, core task or move, central material, or whole-page AI look: a point each) or light (only when they pile up), names the weakest stretch (a page scores at most one above it), then picks the anchor the execution matches. It is calibrated on the rater's rounds 6–9 (whole pages: mean 2.6) and on the rater's pattern-gallery scores (isolated demos: mean 4.5, `judge-calibration/patterns-2026-12-04.json`): the old judge gave every pattern 3, about 1.6 too harsh there, so demos are judged on the overall impression (a move that runs well on real material is 5). Round 10 below.

**Round 10** (label `prefill`, 5 cases, judged in the key's order only): winner 2 of 5 (40%), both weak 4 of 5, score MAE 0.30 (A 0.6, B 0), bias +0.30. Every miss was +1 on side A, and in rounds 7–10 the judge picked A 18 of 24 times and never called a tie (the rater: A 12, B 7, tie 5). Each case was then judged again with A and B swapped and the two orders merged (`mergeOrders`: the winner stands only when both orders agree, else tie; each score is the floor of their mean; label `two-order`): winner 2 of 5, both weak 4 of 5, MAE 0.30, bias +0.10 (the floor cost 03 a point the rater gave; rounding half up would give MAE 0.20, bias +0.20 here, but this judge runs kind, so the floor stays until more rounds say otherwise). The position bias went (one A-side +1 became a tie), but two misses survived both orders: on 02 and 05 the judge genuinely preferred the more ambitious concept (the page that "actually unfolds", "reads like a chart") where the rater preferred the cleaner, more realistic execution. That concept-over-execution lean is the judge's remaining error. From round 11 every judged case is judged in both orders (`evals/judge-folders.mjs`).

**Round 10 re-scored with the cheap-core cap** (label `cap-heldout`, both orders, a held-out judge prompt without the round-10 examples): winner 2 of 5, both weak **5 of 5**, MAE **0.40** (A 0.6, B 0.2), bias **0.00**. The cap fired on four sides: three were sides the rater gave 2 (01 cartoon fruit icons, 02 the box-and-tube backpack, 03 clipart kites), now exact; the fourth was a false fire: on 04 the judge capped real photos given one sepia grade as "recoloured" and the rater gave that page 3 and the win. The cap fixed the kind lean on cheap pages (bias +0.10 to 0) and both weak, but the winner count did not move: 02 is a rater tie the judge still calls, 05 has no cheap material and is still the idea-over-execution miss. The rule was written from 02 and 05, so this is partly in-sample. Decided after that: real, licensed photos with one consistent grade stay out of the cap; only faked or stand-in photos and a recolour that comes out muddy or unnatural count. Equal merged scores are a tie, except a capped page against an uncapped one, where the uncapped page wins; round-down stays.

**Round 10 re-scored with the narrowed cap** (label `cap-narrow-heldout`, fresh judges, both orders, held-out prompt): winner 2 of 5 (unchanged), both weak 5 of 5, MAE **0.30** (A 0.4, B 0.2; was 0.40), bias **−0.10** (was 0.00). 01 and 03 stay right. 02 is now A by the uncapped-at-equal rule (2/2, the backpack-and-tube page capped); the rater called it a tie. 04 still goes to the baseline: one order capped the Apollo page again, now as an off-subject warehouse photo for the vault and a muddy olive tint on the sunflower, and the uncapped order also scored it 2 for faded photos against the rater's 3. 05 has no cheap material and is still the idea-over-execution miss (judge 4/3 for the chart-like board, the rater picked the cleaner one). The narrowing and the tie rule were written from these cases, so the result is partly in-sample; the remaining misses are judgement on photos and on idea against execution, not the cap mechanics. Decided: the rules stay as they are and 04 is logged as a judgement miss (the judge read graded real photos as faded and off-subject); no rule is written from that one case.

