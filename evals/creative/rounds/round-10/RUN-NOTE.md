# Round 10 run note

Round 10 ran Apollo at commit `0a18b12` (composition first from the pattern library, time budgets, one polish loop, best of 3 on open briefs, parallel gates). The Apollo arms ran from a frozen snapshot of that commit, and both arms' pages were frozen before the round-10 fixes that came after it (progress/bar-gate rules, render false alarms, judge bias threshold and spot checks, `--out`, Wikimedia palette sampling, 429 backoff, reduced scroll scrub on WebGL pages, judge-look drag). Compare round 10 scores against that commit, not a later one.

The blind judge first ran in one order (the key's A/B). After the reveal every case was judged a second time with A and B swapped (`<case>.swap`), to measure position bias; that second pass is the first use of the two-order merge (`evals/lib/judge.mjs` `mergeOrders`). The swap judges were blind to the key; one swap judge read the round's calibration file and was discarded and re-run.
