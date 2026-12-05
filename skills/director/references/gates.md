# Gates

Nothing reaches the person until it has passed the gates. Gates run on the **rendered** result, not on intentions. `cli.mjs <command>` means `node <plugin root>/scripts/cli.mjs <command>`; the Director's SKILL.md gives the root.

## Order

0. **Passes** (New, Refine, Explore; Fix on a page below the bar; never Tweak). Three kinds. The round-3..8 prune kept as **hard** only what the rater punishes every time (broken, blank or half-running pages, a core task that can't be walked, cut or cheap photos) and made advisory what fired on pages the rater liked.

   **Hard: block the hand-over.**
   - **Flow** (any build with a core task; [core-task.md](core-task.md)): `cli.mjs flow <url or file> --steps .design/flow.json --app --width 390` walks the core task tap by tap on a phone and writes `flow.json` plus a screenshot per step. Never overridden.
   - **Mount** (every New, Refine and Fix build; [motion-standard.md](motion-standard.md), "Works everywhere or not at all"): `cli.mjs mount <url or file> --out .apollo/mount` loads the page in a 0×0 frame and shows it, and opens it at the phone size and resizes it. Fails `hidden-mount-blank`, `hidden-mount-frozen` and `canvas-not-resized`; with `--motion` (showcase, story, 3D and motion pages) also `no-early-motion`, a first screen that doesn't move within 2 s. Round 7's WebGL page came up blank in the rater's hidden frame and scored 1.
   - **Scroll** (anything that moves, reveals or pins on scroll): `cli.mjs scroll <url or file>` scrubs the whole scroll range at 1440, 1024 and 390 and writes a contact sheet per size. Fails blank frames (`empty-frame`), reveals that never fire (`hidden-content`), animated layers that run through text, hang across seams, get cut or collapse (`layer-off`), and motion that works in some sections only (`half-working`). A WebGL page gets 10 samples at desktop and phone and runs alone in `gates` (`--full` for the whole scrub; `--fast` for 8 on any page). **Open the contact sheets**: where the moving element can't be legible and placed, cut it from that section; never leave it half there.
   - **Render basics** (step 3 below): horizontal scroll, text overflowing its box, overlapping text, contrast below the minimum.
   - **Imagery** (any page with photographs; [imagery.md](imagery.md)): `cli.mjs imagery <url or file>` fails `cut-subject` (at 1440, 1024 and 390), `weak-product-photo` (mark the product photo `data-product`), `low-detail-photo`, `past-native`, `recolored-variant` (one picture recoloured per variant: secure a real picture per variant or change the direction; never overridden for product variants) and `mixed-grade`. Replace or regrade, or override in writing.
   - **Patterns** (any build that composes the pattern library; [compose.md](compose.md)): `cli.mjs patterns gate <html file or folder> --type <type>` fails `pattern-unadapted` when a pattern ships with its demo look (the demo's copy, its assets by name or bytes, or its type together with its palette; a `pattern-demo-trace` note when only a font or a colour remains), and runs the page compose check on the `data-pattern` markers: `too-many-patterns` (over 4), `first-screen-owners`, `motion-budget` (over two signature motions), `pin-budget` (over two sections holding the scroll, or over 600vh held beyond one screen per beat, measured at 1440), `pin-slow` (over 260vh per beat), `product-ui-pattern`, library conflicts, `duplicate-id`, `library-twice`, `library-versions`, `import-maps`, `two-lenis`. (`cli.mjs patterns check` runs the first half alone.) Adapt or recompose, or override in writing; a duplicate id, a library loaded twice and two Lenis are never overridden.
   - **First screen of a phone app** (below) and `minimal-diff` from `change --weak` on a Fix or a lifted Refine (never overridden).

   **Check: fix it, or override it in writing.**
   - **First screen** ([first-screen.md](first-screen.md)): `cli.mjs first-screen <url or file> --type <type>` judges the opening alone, at 1440 and 390, before the rest is polished. Sites, posters and editorial fail `dated-slide` (three of: split halves, word-stacked headline, body paragraph, button pair). Apps and data screens (`--type app --task "<core task>"`) fail `purpose-unnamed`, `cryptic-first-screen`, `no-first-action` and `competing-actions` (hard on phone apps).
   - **Density**: `cli.mjs density <url or file> --type <type>` checks fold and page budgets per type, type sizes and families, colour as signal on data screens, ambient motion, measure and leading, and helper sentences on data, app and settings screens (`verbose-copy` at 5 in the first screen or 8 on the page; [copy.md](copy.md)). Overload is the rater's complaint on data screens; on showcase pages the budget is a ceiling, not a target.
   - **Finish** ([finish.md](finish.md)): `cli.mjs finish <url or file>` at 1440 and 390: `radius-mix`, `shadow-mix`, `section-rhythm`, `near-miss-edges`, `type-steps`, stretched or blown-up images, `no-states`, `thin-strokes`. Then the by-eye pass: measure, leading, rag, two or three micro-animations. Near-miss edges and overload tracked the rater's scores most closely of all the rules.
   - **Change** on a Refine: `cli.mjs change <before url> <after url> --structure` fails `reskin` when the after keeps 60% or more of the before's middle sections in the same order, and `reskin-cards` when the old card sections survive. On a weak start page also `change --weak` (`minimal-diff` under 35% changed: hard).
   - **Style** (New, Refine, Explore; [style.md](style.md)): `cli.mjs direction --project <project>` before building, then `cli.mjs style <url or file> --project <project>` on the build (ground, type, an unchosen two-tone headline), and `cli.mjs palette <url or file> --project <project>` (`default-palette`).

   **Advisory: notes, judged by eye, never a reason to strip a page plain.**
   - **Scenes** (`cli.mjs scenes`): `no-signature-motion` and `hard-cut-scenes` are notes. In rounds 4–8 `no-signature-motion` fired on half of the 70 rated pages and on 7 of the 12 the rater liked. A story still wants one idea that carries through it; the rater judges it by eye.
   - **Signature** (`cli.mjs signature <url> --sel <selector>`): `timid-signature` when the ownable move covers under a tenth of the first screen. Optional; no mark is required.
   - **Opening** (`cli.mjs motion <url or file> --opening`): `opening-jank` on a CPU 4× slower, DPR 2. Fix a stutter you can see; the hard part (the page comes up and moves) is mount's.
   - `dim-photo` (a dark ground on purpose is fine), lint warnings (`ambient-loop`, `timid-signature`), `predictable-palette`, the quiet pass ([restraint.md](restraint.md)) on showcase and story pages.
1. **Self-review** (the building specialist): put a screenshot next to the profile's top reference. Would it hold up? Fix before continuing.
2. **Lint**: `cli.mjs lint <changed files or folders> --project <project>`
3. **Render**: `cli.mjs render <url or html file> --out .apollo/render/<round>`
   - Widths 390, 768, 1440; light and dark; plus 1440 at 200% zoom.
   - Finds horizontal scroll, text overflowing its box, overlapping text and targets under 24px.
   - Text passing under a fixed or sticky bar is fine when it can be scrolled clear (the page pads for the bar); text that stays under the bar at every scroll position is an overlap.
   - Writes `render.json` (findings and shot list) next to the screenshots.
4. **Motion** (when anything animates): `cli.mjs motion <url> --click <selector> --project <project>`, and again with `--reduced`.
   - One run per animation that matters (opening, primary transitions, signature detail).
   - Produces a flipbook at real speed and `motion.json` (the measurement) next to it.
   - With `--click` or `--eval` it also tracks text and pictures in view: content that moves 24px or more in a single frame fails `layout-jump` (content that changes place animates, [motion-standard.md](motion-standard.md)). A FLIP move marked `data-motion="place"` passes.
5. **Critics**, fresh agents that never saw the build conversation. How many depends on the lane (see **Rigor by lane**): usually **one combined critic**, the full panel only where the table says so.
   - **Reuse the gate artifacts.** Pass the render folder (screenshots + `render.json`) and each motion folder (flipbook + `motion.json`) from this round. Critics read them instead of rendering or measuring again; they re-run a command only for something missing, for a build newer than the artifacts, or for their own extra case (critic-break's worst-case data).
   - `critic-slop`: screenshots against every critic rule in slop-list.md and the profile never-list, including `house-style` and `style-why` against the Direction and the brief.
   - `critic-motion`: reads the motion gate's measurements and judges purpose and feel from the flipbooks.
   - `critic-break`: worst-case data plus accessibility.
   - `critic-contract`: ticks every line of `.design/contract.md`.
   - `critic-core-task` (phone apps and product screens with a core task): reads the 390 first screen cold, with no brief, says what the app is for and what it would tap first, then compares with the contract; fails `purpose-unclear` and `first-tap-unclear`.
   - `critic-tone` (when the Direction has a TONE line or a tone spec, and on every Refine): walks the page section by section at 200% against the Direction; fails `tone-drift`.
   - **Brief-fit** (inside `critic-slop`): the Director passes the quality words from the request ("vibey", "less generic", "catchy", "premium", "calmer", "bolder", "more exciting", or the lane's goal line). The critic answers each with **met** or **not met**, plus the evidence and the missing move. Any **not met** is a failed gate, exactly like a slop finding. "Cleaner, but not yet vibey" means not met.
5b. **Bar check** (New, Refine, Explore; Review as a panel member): `critic-bar` puts the build next to two of the contract's bar references and asks whether a top studio would ship it beside them. See **Bar check and craft loop**.
6. **Privacy** (only before publishing anything public): `cli.mjs privacy <folder>`

## Exit codes

| Code | Meaning | Report as |
|---|---|---|
| 0 | Clean | passed |
| 1 | Findings | failed, with the findings |
| 2 | Could not run (no Chrome, unreachable URL, wrong input) | **not run**, with the reason. Never as passed |

## Combined critic

One fresh `critic-slop` agent briefed to apply all four critic files in one pass (`agents/critic-slop.md`, `critic-motion.md`, `critic-break.md`, `critic-contract.md`; the agent reads the other three itself; add `critic-core-task.md` on a phone app and `critic-tone.md` when the Direction has a TONE line or a tone spec), with the brief-fit words and the gate artifacts. It returns one ranked list with each finding tagged slop / motion / break / contract / brief-fit. Same bar, a quarter of the agents and renders.

## The loop

- Failures go back to the specialist who built the work, with the exact findings. Verify each finding first (`superpowers:receiving-code-review`, if installed): a wrong one gets an override with its reason, not a fix.
- Each fix starts from the cause, not the symptom (`superpowers:systematic-debugging`, if installed, outside Tweak), so the same finding doesn't come back next loop. Neither skill raises the cap.
- After a fix, re-run only the gates that failed, plus render (fixes often break layout). Re-run only the critic checks that failed, on the new artifacts.
- **Fix loops are capped per lane** (table below; never more than 2). When the cap is reached, stop and hand over with the remaining findings listed plainly at the top. Do not keep polishing silently.
- Record each gate result and each loop with `cli.mjs progress add` (SKILL.md, "Checkpoints").
- **A brief-fit miss is never handed over as done.** If it is still "not met" after the loops, the hand-over opens with it ("You asked for vibey; the critic says it isn't yet, because…") and proposes the bolder move, instead of presenting the result as finished.

## Rigor by lane

The CLI gates are cheap and always run where they apply. Critics are the expensive part, so each lane gets only the critic pass that can change its outcome. Most predictable findings (long words, clipped focus rings, unpadded fixed bars, text colliding in flight) are prevented by the specialists' build checklist, not caught here.

| Lane | CLI gates | Critics | Fix loops |
|---|---|---|---|
| Tweak | none of the passes. Lint on the changed file; render (or motion, if the tweak was motion); the touched contract line | none | 1 |
| Fix | the gate that showed the bug, before and after; render and mount on the whole page; on a weak start page also the passes | one combined critic, focused on break and contract | 2 |
| Refine | the passes (hard, then check); lint, render, motion if anything animates | one combined critic (with before-screenshots and brief-fit), plus `critic-tone`; plus `critic-core-task` on a phone app | 2 |
| New | concepts: lint and render only. Final build: the passes (hard, then check), then lint, render, motion | one combined critic on the **final build only**, run alongside the self-judge (time.md); the full panel (four in parallel) on "thorough"; plus `critic-core-task` on a phone app and `critic-tone` when the Direction has a TONE line or a tone spec | 2 |
| Explore | first screen and density, lint and render on the concept mockups | none (no build; the ratings are the check) | 1 |
| Replicate | lint, render, motion | one combined critic with the replica note (fidelity and the twist) | 2 |
| Review | render, lint, motion on the target | full panel in parallel; no builder, no fixes unless asked | none |

The person asking for "thorough", "full review" or similar gets the full panel in any build lane.

## Passes by lane

| Lane | Hard | Check | Style |
|---|---|---|---|
| New | flow (any core task; `--app` on phone apps), mount, scroll, imagery | first screen, density, finish | `direction` before building, `style` and `palette` on the build |
| Refine | flow, mount, scroll, imagery; `change --weak` when the start page was weak | first screen, density, finish, `change --structure` | `style` against the project's Direction |
| Explore | none | first screen and density on the concepts | concepts span two grounds or type systems |
| Fix | mount; flow when the bug is on the core task; `change --weak` on a weak start page | the passes only on a weak start page | keeps the page's style |
| Review | reports | reports | reports `style` and `house-style` |
| Tweak, Replicate | no | no | no |

`cli.mjs progress verify` checks that every hard and check finding was fixed or carries a written override (`cli.mjs progress override`).

**First screen on a phone app is hard:** `purpose-unnamed`, `cryptic-first-screen`, `no-first-action` or `competing-actions` on a phone app blocks the hand-over and the bar pass, as does a `critic-core-task` fail. A `purpose-unnamed` that comes from thin purpose words may be overridden only when `critic-core-task`'s cold read named the purpose correctly; record that read as the reason.

**Never overridable:** a `flow` failure on a build with a core task (and always on a phone app at 390), and a `minimal-diff` from `change --weak`.

## Stretches (landing and editorial pages)

On a landing or editorial page (`progress start --type`), the done rule is per stretch: a fresh-context judge in Stretches mode scores every stretch, the first screen included, at 1440, 1024 and 390 (`cli.mjs judge-brief --mode stretches`, then `cli.mjs stretches record`). `progress verify` requires `skeleton` and `stretches` there (in place of `joins` and the solo `self-judge`: the Stretches judge is the whole-page fresh judge; a density run on a `brand`, `story` or `longread` type uses its kind's budget) and fails `stretch-under-5` until every stretch is 5+ at every size. **Never overridable**: a stretch under 5 is rebuilt from stock (the skeleton's own section or a rated section pattern) or cut, then judged again by a new fresh judge.

## Self-judge (round 8)

critic-bar scored round 7's Apollo pages 4.43 on average; the rater gave 2.43. From round 8 the build's last check before hand-over is the **blind judge in solo mode** (agents/judge.md, "Solo mode"): a fresh judge that never saw the build being made scores it on the rater's scale with the hard rules (no start point: the anchor the execution matches; heavy flaws on the first screen, the core move or the material cost a point each, light ones only when they pile up; a whole page at most one point above its weakest stretch; never works 1, breaks after a hidden start or a resize 2 at most; motion only where it serves the subject) and lists its flaws first.

- **Fresh context, every time** (proof v2, 2026-12-05: the builder's in-job judge scored a page 4 that a fresh judge scored 3). The self-judge, the move judge and the joins judge are spawned with no history; the brief holds only the page path, the request and the core task: `cli.mjs judge-brief --mode solo|move|joins --page <page> --request "..." --task "..." --out <dir outside the build>`. Never the REPORT, PROGRESS, `.design/`, the move tries, earlier scores or what a loop changed; never the same judge twice.
- Record it: `cli.mjs progress add --phase gates --gate "self-judge=score <n>; flaws: <top three>"`. `progress verify` requires it in New and Refine and fails `self-judge-low` at 3 or less.
- **The polish loop** (lanes/new.md, 7b): record every judged version with `cli.mjs polish record --file <page> --score <n> --flaws "a|b|c" [--cheap "<cheapCore>"]` (cheap core material named by the judge caps the score at 2, scripts/lib/caps.mjs); one loop by default fixes the judge's top three flaws (execution, below the fold too); a second only when the first raised the score and `progress time` is on track; a score that stays flat stops polishing (`flat-score`, time.md); a score that fell is restored, never handed over (`polish verify`).
- **At 3 or less with a craft loop left:** the top flaws become the craft brief and the loop runs; then the judge runs again on the new build.
- **At 3 or less with no loop left:** record an override and hand over with the honest score and the top three flaws first ("The blind judge scores this 3: the first screen is still, the photos are stock, the copy runs long"). Never present it as good.
- critic-bar's score more than one point above the judge's is void; the judge's stands.
- **List your own flaws before claiming anything is good**, in the hand-over and in every progress note.

## Bar check and craft loop

The rules above catch what is wrong. They don't catch work that is correct and still not good enough: dense, small, imageless, safe. The bar check does, and the craft loop is its only remedy. It is separate from fix loops and never uses one up.

- **Before the build:** the specialist reads `cli.mjs bar <type> --project <root>` ([bar/README.md](bar/README.md)), picks 2–3 references and writes the contract's **Bar** section: the references, one move to borrow from each, and the one ownable move.
- **Calibration.** `critic-bar` reads [bar/calibration.md](bar/calibration.md) first: the real verdicts of a blind round, where every page it had passed as "holds up" was judged not ready. Pass means it would sit next to the top tier without excuses.
- **Automatic fails,** before any comparison: a flow gate that failed or didn't run on a build with a core task; density findings left open (overload, monochrome data, ambient motion); non-native phone UI; copy in the wrong tone; an unchanged Fix (`minimal-diff`); a missing finish pass; a dated-slide opening (`dated-slide-hero`); a phone app whose first screen doesn't say what it is for (`purpose-unclear`); a build that drifts from the Direction's tone (`tone-drift`).
- **After the CLI gates pass, before the other critics:** a fresh `critic-bar` runs `cli.mjs bar compare <build> --refs <two of the Bar references, plus one top-tier reference when the type has one> --type <type> --out .apollo/bar/<round>` and answers two questions: *Would a top studio ship this next to these?* (pass / fail) and *What is the single biggest visual gap?* It returns the gap and a craft brief, limited to composition, type and imagery.
- **On a fail, a craft loop:** the craft brief goes back to the specialist, who reworks the composition, type scale or imagery (not a list of small fixes), then the CLI gates run again and `critic-bar` looks once more.
- **A second craft loop only when the remaining gap is concrete** (a named element, a size, a picture: "the bell still reads as plastic at hero size", "section 3 is still a 50/50 stock card"). A vague gap ("needs more polish") gets no second loop; there is no third. In blind round 4 five of seven builds handed over with the bar still failing after one loop.
- **Re-run the bar after every change.** Any edit after the last bar verdict makes it stale: run `critic-bar` again on the current build before hand-over. Round 4 handed over its only shipped page on a verdict about an older version. `cli.mjs progress verify --files <build files>` fails a gate or bar result older than the files.
- **Then the lane's critics and fix loops run as usual,** on the reworked build, with the caps in the table above unchanged.
- **The same gap twice changes method, not polish.** Record every verdict with `cli.mjs progress bar --score <n> --gap "<gap>" --kind <kind>`. When two verdicts in a row return the same gap (same kind, same failing score or the same words), the next loop replaces the medium or source of what keeps failing and records it with `--method`. Otherwise `progress verify` fails `repeat-gap` ([handmade.md](handmade.md), "When the gap repeats"). Round 6's notebook scored 4, 4, 4 on one gap while each loop polished the same CSS drawing.
- **Still failing after the craft loop:** the hand-over opens with the gap, plainly, like a brief-fit miss ("Next to Linear and Stripe this still reads as a data sheet: the type never gets bigger than 18px"), with the move you'd make next. Never handed over as at the bar.
- **References that can't be shot** (a site down, blocked or changed): `critic-bar` judges against the written analysis in the bar file and says so. A build that can't be rendered is **not run**.

| Lane | Bar check | Craft loops |
|---|---|---|
| New | on the final build | 2 (the second for a concrete gap) |
| Refine | on the built pick (with the before-screenshots) | 2 (the second for a concrete gap) |
| Explore | on the concept mockups, before they go on the board | 1 |
| Review | `critic-bar` joins the panel and reports the gap | none |
| Fix | only when the start page was below the bar and was lifted | 1 |
| Tweak, Replicate | none | none |

Round 10: the New and Refine time plans have no `critic-bar` step, so `progress verify` no longer requires a bar result there; the self-judge stands in. A bar that ran and failed still fails verify until the polish loop has stopped by its own rule (flat score, target met, budget spent); then it is a note the hand-over opens with.

In lean mode the bar check stays (it is one agent), but it may run in this thread after stepping back from the build. Record it with `cli.mjs progress bar --score <n> --gap "<gap>" --kind <kind>` (it sets the bar gate) and the craft loop with `--phase craft`.

## Before hand-over

`cli.mjs progress verify --files <the build's files, comma-separated>` (add `--require scroll` when anything moves on scroll). It fails when a gate the lane needs has no result (New: lint, render, first-screen, density, finish, mount, self-judge, move, joins; a bar run is a note, not required; Refine: the same without move, plus change; Explore: lint, render, first-screen, bar; Fix: lint, render, change, mount), when a recorded result failed with no written override, or when any result, the bar verdict included, is older than the last change to the files. Exit 1 means not ready: run what it names. Never hand over past it. On success it prints every override with its reason: the hand-over lists each one.

**Move** (New; [lanes/new.md](lanes/new.md) §4b): the brief's signature move, built first as a standalone demo, scored alone by a Move-mode judge (`cli.mjs move record`): 5 passes; under 5 inside the 12-minute box, iterate on the move only; out of time, an override with the reason. **Joins** (New, Refine; §7c): every stretch below the first screen scored on its own by a Joins-mode judge (`cli.mjs joins record`); a stretch under 4 fails until it is rebuilt or cut.

## Lean mode

When the person asks for lean, quick or "native" work, or the budget is short:
- Run lint, render and motion as usual (they are cheap).
- New and Review also drop to one combined critic.
- Mention in the hand-over that the critics ran combined.

## Overrides

A gate can be wrong. When a specific finding is a false positive, or the design does it on purpose for a stated reason, the Director (never the specialist) may override **that one finding**:

1. Write the reason in a sentence: what the finding is and why it is not a problem here ("`.cta × .nav` overlap at 390: the bar is fixed and the page pads 88px for it; the capture is mid-scroll").
2. Record it: `cli.mjs progress override --gate <gate> --finding "<the finding as reported>" --reason "<the sentence>"`, and add it to the contract's **Overrides** section.
3. State it in the hand-over's gate line: "render: passed, 1 override (reason)".

Never override: a gate that exited 2 (that is **not run**), a **flow** failure on a core task (the hard gate, [core-task.md](core-task.md)), a `minimal-diff` from `change --weak`, a brief-fit miss, contrast below the minimum, horizontal scroll, or anything the person asked for by name. If the same override recurs across projects, the gate is what needs fixing: say so.

## Dev servers

The render and motion commands need a page. For a framework project, start its dev server in the background and pass the URL. A folder path exits 2 ("start the dev server and pass its URL").
