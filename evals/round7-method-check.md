# Round 7 method check: the new checks run on the round-6 pages

Each new check was run on the round-6 pages before round 7, to confirm two things: it catches what the rater marked down, and it does not fail pages the rater liked. Pages are the round-6 outputs (Apollo arm, baseline arm, and the start page of the Refine case).

## palette (`palette`)

| Page | Result |
|---|---|
| r6-01 Apollo | FAIL default-palette (#0D1123 / #F2A65A, dark with amber) |
| r6-01 baseline | pass |
| r6-02 Apollo | FAIL default-palette (#F5F6F8 / #1F5BFF, white with electric blue) |
| r6-02 baseline | FAIL default-palette (white with blue) |
| r6-03 both arms | pass |
| r6-04 both arms | pass |
| r6-05 Apollo | FAIL default-palette (#F8F4EE / #5F6B3A, cream with olive) |
| r6-05 baseline | pass |
| r6-06 both arms | pass |
| r6-07 Apollo | FAIL default-palette (#FEFEFE / #C4531B, white with orange) |
| r6-07 baseline | FAIL default-palette (cream with terracotta) |
| r6-07 before | FAIL (#FF7A00) |

Thresholds: GUESS {groundDE 12, accentHue 22, accentMinS 0.2}. Sampling merges colour clusters within ΔE 8 and drops clusters under 2% of the page.

## scenes (`scenes`, only showcase and scroll-story pages)

| Page | Result |
|---|---|
| r6-01 Apollo | FAIL no-signature-motion, and hard-cut-scenes (8 hard cuts) |
| r6-01 baseline | signature motion present (#far parallax); FAIL hard-cut-scenes (12 hard cuts) |
| r6-04 both arms | pass (real-time canvas, 0 cuts) |

Outside scope, for the record: on r6-05, r6-06 and r6-07 both arms fail both rules, and r6-02 and r6-03 fail no-signature-motion. None of these is a story page, so the check does not apply.

Thresholds: SCENES {seamJump 90, seamCols 0.85, band 6, chrome 0.5, sigArea 0.1, sigSpan 0.3, sigStops 3, canvasArea 0.2, hardCuts 2}.

## imagery (`imagery`)

| Page | Result |
|---|---|
| r6-01 Apollo | FAIL dim-photo, low-detail-photo (detail 1.21, 0.45, 1.49), past-native (1.08–1.22×), mixed-grade (b* −6.5 to 22.9) |
| r6-05 Apollo | pass (product photo detail 2.12, close to the limit) |
| r6-06 Apollo | FAIL past-native (1.17×), mixed-grade (b* −2.8 to 26.1) |
| r6-06 baseline | FAIL dim-photo, past-native, mixed-grade |
| r6-07 Apollo | pass (the photos the rater praised) |
| r6-07 baseline | FAIL dim-photo |

Pages with no photos: r6-02, r6-03, r6-04, r6-01 baseline, r6-05 baseline, r6-07 before.

Thresholds: IMAGERY {minArea 0.03, max 12, dimL 38, flatL 20, darkL 26, detail 2.0, bigArea 0.2, native 1.05, gradeB 18, gradeC 22, gradeMin 3}.
- A photo is dim when L* < 26, or when L* < 38 with an L* spread under 20.
- Detail is the 80th-percentile tile of mean |Laplacian|, over an 8×6 grid of tiles.
- finish `image-upscaled` now fails above 1.05× native width (it used to be 1.6×).

## signature (`signature`)

| Page | Selector | Result |
|---|---|---|
| r6-02 Apollo | `.door` at 390 | FAIL timid-signature (1%: six 64 px portholes) |
| r6-04 Apollo | `canvas#stage` | pass (100%) |
| r6-03 Apollo | `#plan` | pass (27%) |
| r6-03 Apollo | `.boat` rows alone | 2%, FAIL; the plan is the signature to mark |
| r6-07 Apollo | `.ring` (pen ring) | pass (14%) |
| r6-01 Apollo | `.clock` | FAIL: not on the first screen (0 instances visible at the top) |

r6-02 baseline has no porthole element, so the check was not run there.

Threshold: the largest instance must cover at least 10% of the first screen (measured as the element's box). With no `data-signature` mark and no `--sel`, the command exits 2 (not run).

## opening (`motion --opening`)

| Page | Result |
|---|---|
| r6-04 Apollo | FAIL opening-jank (52 of 120 frames, 54% dropped) |
| r6-04 baseline | FAIL opening-jank (73% dropped, 497 ms blocking) |
| every other page, both arms | pass (r6-01 baseline 13% dropped, a near-miss) |

At full sandbox speed with no throttle, r6-04 Apollo ran 120 of 120 frames. The lag only shows at a laptop budget.

Thresholds: OPENING {windowMs 2000, blockingMs 150, freezeMs 120, dropShare 0.15, cpu 4×, dpr 2}. A frame gap over 1.5 frames counts the missing frames. The result is the median of 3 runs.

## repeat-gap (`progress verify`)

| Case | Loop scores | Result |
|---|---|---|
| r6-05 Apollo | 4, 4, 4 | repeat-gap (the next loop must change method) |
| r6-04 Apollo | 3, 5 | none |

Thresholds: REPEAT {gapOverlap 0.4, passScore 6}. A `--method` note needs at least 6 words.

## Against the goals

- **Must fail:**
  - r6-01 Apollo fails palette, scenes, imagery and signature.
  - r6-05 Apollo fails palette and repeat-gap.
  - r6-07 Apollo fails palette.
  - All met.
- **Must not fail wrongly:**
  - r6-04 passes everything except opening, which is the jank the rater named.
  - r6-03 passes everything.
  - r6-02 fails palette (white with blue, which matches the rater's "Typical AI look" chip) and signature (timid portholes). Both match the rater's call for something "that sets it apart".
- **critic-bar:** in round 6 it noted the dim cabin photo on r6-01, the timid portholes on r6-02 and the mixed stock photos on r6-06, but still scored those pages 5. The new caps in step 0b make those findings binding.
