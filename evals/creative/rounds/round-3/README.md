# Round 3 cases

Seven cases, all under generator v2 (real photographs allowed; Refine and Fix start from a designed page).

| Case | Source |
|---|---|
| s3-02-dense-dashboard, s3-03-app-home, s3-05-mobile-screen | `generate.mjs --seed 3` (v2). The seed's other two cases (s3-01, s3-04) were drawn and recorded in `history.json` but not run. |
| s2-01-portfolio, s2-05-email | Round-2 reruns: `generate.mjs --seed 2 --generator 2`, generated against a copy of the history so seed 2 stays recorded as v1. Same prompts as round 2 apart from the image rule. |
| h3-01-landing, h3-02-event-poster | Hand-written in the generator's format, because the generator cannot be told which artifact type to draw. They test a motion-led studio site and an expressive event poster. Recorded in `history.json` with `"seed": "round-3-hand"` and `"handWritten": true`, so later seeds avoid their brands and pairs; no numeric seed regenerates them. |
