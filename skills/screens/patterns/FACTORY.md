# Pattern factory

How the library grows: in batches, from the gaps in the coverage map, each pattern built to one spec by one builder,
gated by machine checks, scored by the pattern-anchor judge and **admitted automatically**: the rater no longer gates
the library (too many patterns to know them all). The rater spot-checks about five per batch; those scores recalibrate
the judge, demote what the rater disagrees with and tighten the thresholds when the judge runs kind. The library feeds
taste, not a catalogue: every pattern carries a "Why it works" principle, collected into `principles.md`, which Apollo
reads on every New and Refine job and invents from when no pattern fits.

## The loop

1. **Pick slots.** `node scripts/cli.mjs patterns coverage` lists the taxonomy (`taxonomy.json`, rendered to
   `TAXONOMY.md`) and its gaps. A batch takes the gaps that held pages down first (the stretches below the hero,
   product UI, the subject's own signature move, real imagery), and mixes light, mid and dark and more than one
   character so the library never gets a house look.
2. **Spec.** One `SPEC.md` per pattern (template: `scripts/lib/factory-template/SPEC.md`): the gap, the move in one
   sentence, the demo subject and its real material (CC0 photos, Poly Haven or Khronos models), two or more contrasting
   presets, the moves borrowed (public work, written ourselves), the core interaction, motion and why, phone, hidden
   mount, budget, and the AI-look traps to avoid.
3. **Scaffold.** `patterns new <name> --family <f> --slot <s> --presets a:light,b:dark --dir <staging>` writes the demo
   (with the preset and theme head script), `pattern.css` (tokens on the root, one block per preset), `pattern.js`
   (`window.init<Name>(opts) → { destroy() }`, mount-safe), the README skeleton and `pattern.json` (family, slots,
   presets, contract skeleton). Patterns are built in staging, outside the library, so the library stays green.
4. **Build** to the checklist below. Copy the best version into the staging folder early and after every improvement.
5. **Verify.** `patterns verify <name> --dir <staging>`: the library's validate, the factory checklist, then per
   preset in Chrome: mount (loaded hidden in a 0×0 frame, then shown; opened at phone size and resized), the opening,
   and the scroll scrub. All green before the judge.
6. **Judge.** `patterns judge <name> --dir <staging> --out <dir>` writes a brief in the judge's isolated-demo mode
   (agents/judge.md, hard rule 6: "fine tuning needed" is 5) and contact sheets per preset at 1440/1024/390. A fresh
   judge agent that has not seen the build reads it and writes `judge-solo.json`; `patterns judge <name> --record
   <file> --batch <id>` stores it. Judge error on patterns is about 0.5 against the rater, so 4 is the keep line.
7. **Admit.** `patterns admit <name> --record <judge-solo.json> --batch <id> --dir <staging>` records the judge and
   decides, in order: the verify gates (`artifacts/pattern-factory/gates/<name>/gates.json`) → the **generic check**
   (any AI-look or template signal the judge lists in `aiLook` drops it) → the **surprise criterion** (a 5 needs a named
   memorable, non-default decision in `surprise`; without one it is a 4) → the **novelty check** (`patterns novelty`:
   structure, motion and look all too close to a library pattern merges it into that pattern's `variants/` instead of
   adding a new one) → the thresholds in `admit.json` (kept at 5+, candidate at 4, dropped below with the reason in
   the ledger). Admitted patterns are copied into the library (builder files stay behind) and the README index,
   `TAXONOMY.md` and `principles.md` are regenerated. Commit and push admitted patterns early, batch by batch.
   (`patterns judge --record` and `patterns promote` do the two halves by hand.)
8. **Gallery.** `patterns gallery --batch-file <batch.json> --out evals/out/pattern-gallery-batch<N>.html`: every
   pattern live, a toggle per preset, Desktop 1440 / Laptop 1024 / Phone 390, the judge's score pre-filled in blue
   (Y confirms), a 1–7 score, keep or drop and a comment, and a text export (`node evals/pattern-gallery.mjs read`).
   Optional for the rater. `patterns spot <batch.json>` marks ~5 random patterns (seeded by the batch id; one dropped
   one when there is one) as spot checks; the gallery shows them first.
9. **Calibrate.** `patterns calibrate --ratings <export.md> --batch-file <batch.json> --apply`: only confirmed scores
   on spot checks count (a score still on the blue judge pre-fill is not the rater's). It writes the rater's scores into
   `pattern.json` (rater 5+ kept, 4 candidate, below 4 leaves the library), adds them to
   `evals/judge-calibration/patterns-spot-batch<N>.json` (read by every later judge brief), and when judge − rater over
   the last three batches is above 0.5 raises the thresholds in `admit.json` (kept 6, candidate 5 at an offset of
   0.5–1.5).
10. **Rates.** `patterns batch <batch.json> --rates`: stages, scores, admission (kept, candidate, variant, dropped and
   why), admitted per hour, minutes per admitted pattern, the judge distribution.
11. **Scout.** `patterns scout` ranks the queue (`scout-queue.json`) by coverage gaps: moves from the rater's reference
   list, public galleries (CC0/MIT material only), and signature moves from real jobs (`patterns scout --from-job
   <judge-solo.json> --page <page>` offers a move the self-judge scored 5 alone). The next batch's specs come from the
   top of the queue.

## Why it works (required)

Every README has a `## Why it works` section: **Principle:** (one transferable sentence a designer could apply without
this pattern, e.g. "one material carries the page" or "type moves only in response to the subject's physics"),
**Surprise:** (the one non-default decision) and **Generic version it avoids:**. `patterns principles --write`
collects them into `principles.md`.

## Build checklist

Everything the library already requires (`patterns validate`) plus the factory's own:

- **Contract:** root class with a unique prefix, slots with limits, `--p-*` tokens on the root (never `:root`), at
  least three per-brand changes, motion (allowed, reduced, owns), budget (assets KB, longest task, dropped frames at
  4× CPU, WebGL), globals (CSS outside the root, the scroll owner, window/document listeners) and layout (first
  screen, pin length, signature, z range, product UI).
- **Presets:** at least two contrasting style presets, each a block of tokens under
  `html[data-preset="<id>"] .<root>`: type pair, palette (from the demo's own photo or material), radius, density and
  motion character, not only colour. Each names its theme and the brief it serves. `?preset=` switches the demo.
- **Light and dark** where it makes sense, through `html[data-theme]` over the root.
- **`destroy()`:** the init function returns it, and it removes every listener (one AbortController), observer,
  timer and frame loop.
- **Phone 390** designed, not shrunk: thumb reach, touch input instead of hover, no text under 12 px.
- **60 fps at 4× CPU throttle:** transform and opacity only in loops, no layout reads in scroll handlers, frame
  loops only while visible (IntersectionObserver) and never in a hidden tab, no long task over 50 ms.
- **Mounted hidden, then shown:** nothing measured at 0×0; a ResizeObserver re-measures; canvases follow their box
  (× devicePixelRatio, capped at 2); the opening starts on first visibility, not on load.
- **Reduced motion:** the final state, readable, with the interaction still working.
- **Real material:** CC0 or public-domain photos (Openverse, Wikimedia Commons, museum open access), Poly Haven or
  Khronos models; `cli.mjs assets search`. Credited in the README. Assets ≤ 450 KB (WebP).
- **Never the AI look** (`skills/director/references/ai-patterns.md`): no purple gradients, glass cards, icon-in-a-
  rounded-square feature grids, three pricing cards with a glowing middle, emoji, filler copy. Copy is short, specific
  and fictional.
- **Credits:** MIT or CC0 code only, credited; never copy code or assets without a licence.
