# Gates

Nothing reaches the person until it has passed the gates. Gates run on the **rendered** result, not on intentions. `cli.mjs <command>` means `node <plugin root>/scripts/cli.mjs <command>`; the Director's SKILL.md gives the root.

## Order

0. **Round-4 passes** (New, Refine, Explore; Fix on a page below the bar; never Tweak), in this order, before everything below:
   - **Quiet pass** ([restraint.md](restraint.md)): one focal point per view, a written cut list.
   - **First screen** (New, Refine, Explore; [first-screen.md](first-screen.md)): `cli.mjs first-screen <url or file> --type <type>` judges the opening alone, at 1440 and 390. Sites, posters and editorial fail `dated-slide` (three of: split halves, word-stacked headline, body paragraph, button pair). Apps and data screens (`--type app --task "<core task>"`) fail `purpose-unnamed`, `cryptic-first-screen`, `no-first-action` and `competing-actions`. Writes `first-screen.json` and a shot per width. **Hard on phone apps.**
   - **Flow** (any build with a core task; [core-task.md](core-task.md)): `cli.mjs flow <url or file> --steps .design/flow.json --app --width 390` walks the core task tap by tap on a phone and writes `flow.json` plus a screenshot per step. **Hard gate** on phone apps.
   - **Density**: `cli.mjs density <url or file> --type <type>` checks fold and page budgets per type, type sizes and families, colour as signal on data screens, ambient motion, measure and leading. On data, app and settings screens it counts helper sentences (`verbose-copy-note` at 3, `verbose-copy` fails at 5 in the first screen or 8 on the page): labels, not sentences ([copy.md](copy.md)). Writes `density.json`.
   - **Change** (Fix, and Refine on a page that started below the bar): `cli.mjs change <before> <after> --weak` fails with `minimal-diff` when under 35% of the page changed. **Every Refine** also runs `cli.mjs change <before url> <after url> --structure`: it reads both pages' skeletons (section kinds in order: form, table, quotes, cards, full-bleed, split, text) and fails with `reskin` when the after keeps 60% or more of the before's middle sections in the same order, and `reskin-cards` when the old card sections survive. New words in the old layout is not a refine.
   - **Finish** ([finish.md](finish.md)): `cli.mjs finish <url or file>` at 1440 and 390 counts what reads as sloppy: more than three corner radii (`radius-mix`), more than two shadows (`shadow-mix`), section padding from more than three scales (`section-rhythm`), edges that almost line up (`near-miss-edges`), type sizes too close to be a step (`type-steps`), stretched or blown-up images, controls with no hover or focus state (`no-states`), and type whose strokes are too thin on a light ground (`thin-strokes`: a quarter or more of a line's stroke length under half a CSS pixel, a third for short strings like a wordmark). Then the by-eye pass: measure, leading, rag, two or three micro-animations. **A hard gate in New and Refine:** each finding is fixed or carries a written override.
   - **Scroll** (anything that moves, reveals or pins on scroll): `cli.mjs scroll <url or file>` scrubs the whole scroll range at 1440, 1024 and 390 and writes a contact sheet per size. It fails blank frames (`empty-frame`), reveals that never fire (`hidden-content`), animated layers that run through text, hang across section seams, get cut or collapse (`layer-off`), and motion that works in some sections and looks off in the rest (`half-working`). **Open the contact sheets**: the moving element has to be legible and placed in every frame, at every size. Where it can't be, cut it from that section; never leave it half there. A hard gate like finish.
   - **Scenes** (showcase pages and scroll stories; [motion-standard.md](motion-standard.md)): `cli.mjs scenes <url or file>` fails `no-signature-motion` when no big element keeps moving through the story (or the one marked `data-motion="signature"` doesn't move), and `hard-cut-scenes` when scenes meet at hard straight edges. A hard gate like scroll.
   - **Imagery** (any page with photographs; [imagery.md](imagery.md)): `cli.mjs imagery <url or file>` fails `dim-photo`, `low-detail-photo`, `past-native`, `weak-product-photo` (mark the product photo `data-product`) and `mixed-grade`. A hard gate: replace or regrade the photo, or override in writing.
   - **Signature** (New, Refine, Explore; [first-screen.md](first-screen.md), "Signature at hero scale"): the contract requires the ownable move marked `data-signature` (contract.md, rule 9); a page with nothing marked fails `missing-signature-mark`, so this gate always runs and `progress verify` requires its result; `cli.mjs signature <url or file>` (and `--width 390` for phone apps) fails `timid-signature` when its largest instance covers under a tenth of the first screen. A must-fix, like the first-screen gate.
   - **Mount** (every New, Refine and Fix build; [motion-standard.md](motion-standard.md), "Works everywhere or not at all"): `cli.mjs mount <url or file> --out .apollo/mount` loads the page in a 0×0 frame and shows it, and opens it at the phone size and resizes it. Fails `hidden-mount-blank`, `hidden-mount-frozen` and `canvas-not-resized`; with `--motion` (showcase, story, 3D and motion pages) also `no-early-motion`, a first screen that doesn't move within 2 s. A hard gate: round 7's WebGL page came up blank in the rater's hidden frame and scored 1.
   - **Patterns** (any build that uses the pattern library, skills/screens/patterns/): `cli.mjs patterns check <html file or folder>` fails `pattern-unadapted` when a pattern ships with its demo look: the demo's copy, its assets (by name or by bytes), or its type together with its palette. A note (`pattern-demo-trace`) when only the demo's font or a colour remains: fine when the brand chose it. A hard gate like finish: adapt it, or override in writing.
   - **Opening** (showcase pages, 3D, canvas and any page with a load animation; [three-d.md](three-d.md), "A smooth opening"): `cli.mjs motion <url or file> --opening` fails `opening-jank` when the first two seconds stutter on a mid laptop (CPU 4× slower, DPR 2, median of three loads). A must-fix: a laggy opening was the one complaint on round 6's best page.
   - **Style** (New, Refine, Explore; [style.md](style.md)): `cli.mjs direction --project <project>` before building, then `cli.mjs style <url or file> --project <project>` on the build. Fails a Direction with no reason for its ground or tools, a build that drifts from its ground or type, and a two-tone headline the Direction didn't choose. It also checks that PALETTE-SOURCE names a source. On the build, `cli.mjs palette <url or file> --project <project>` fails an AI-default palette (`default-palette`), and with the critic's blind guess (`--guess`) a predictable one (`predictable-palette`). In evals, `cli.mjs variety <folder>` on a round's outputs fails a house look across different briefs.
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
| Tweak | none of the round-4 passes. Lint on the changed file; render (or motion, if the tweak was motion); the touched contract line | none | 1 |
| Fix | the gate that showed the bug, before and after; render on the whole page; on a weak start page also the round-4 passes | one combined critic, focused on break and contract | 2 |
| Refine | quiet pass, first screen, flow (if a core task), density, finish; `change --weak` on a weak start page; lint, render, motion if anything animates | one combined critic (with before-screenshots and brief-fit), plus `critic-tone`; plus `critic-core-task` on a phone app | 2 |
| New | concepts: lint and render only. Final build: quiet pass, first screen, flow, density, finish, then lint, render, motion | full panel (four in parallel) on the **final build only**, plus `critic-core-task` on a phone app and `critic-tone` when the Direction has a TONE line or a tone spec | 2 |
| Explore | quiet pass, first screen and density, lint and render on the concept mockups | none (no build; the ratings are the check) | 1 |
| Replicate | lint, render, motion | one combined critic with the replica note (fidelity and the twist) | 2 |
| Review | render, lint, motion on the target | full panel in parallel; no builder, no fixes unless asked | none |

The person asking for "thorough", "full review" or similar gets the full panel in any build lane.

## Round-4 passes and hard gates

Blind round 3 failed on overload, a core task that couldn't be walked on a phone, monochrome data, over-literal copy, an unfinished finish and a Fix that changed nothing visible. The round-4 passes (Order, step 0) catch those before the critics:

| Lane | Quiet pass | Flow | Density | Change | Finish | Style |
|---|---|---|---|---|---|---|
| New | yes | any core task; `--app` on phone apps | yes | no | yes | `direction` before building, `style` on the build |
| Refine | yes, the core of "less sloppy" | any core task | yes | `--weak` when the start page was weak | yes | `style` against the project's Direction |
| Explore | on the concepts | no | on the concepts | no | no | concepts span two grounds or type systems |
| Fix | only on a weak start page | when the bug is on the core task | only on a weak start page | `--weak` on a weak start page | only on a weak start page | keeps the page's style |
| Review | reports | reports | reports | no | reports | reports `style` and `house-style` |
| Tweak, Replicate | no | no | no | no | no | no |

**Round 5 adds** (blind round 4: "sloppy" in five of seven notes, a kite animation that worked in a few places, a Refine that stayed the same template): `finish` in New and Refine (and on a Fix that lifts a weak page), `scroll` on any page with scroll-driven motion, and `change --structure` on every Refine. All three block the hand-over until each finding is fixed or carries a written override (`cli.mjs progress override`); `cli.mjs progress verify` checks that before hand-over.

**Round 6 adds** (blind round 5: an opening that "looks like a 2019 PowerPoint", a phone app whose purpose nobody could tell, thin type in light mode, a place change that jumped, verbose helper text on a data screen, two pages short of the brief's tone):
- `first-screen` in New, Refine and Explore, before the rest of the page is polished: `dated-slide` blocks the hand-over like a finish finding; on a phone app the purpose findings are hard (below).
- `thin-strokes` in `finish`, `layout-jump` in `motion --click`, `verbose-copy` in `density`; each is fixed or carries a written override.
- `critic-core-task` on every phone app (New, Refine, Fix on the core task), `critic-tone` on every Refine and wherever the Direction has a TONE line or a tone spec.
- `cli.mjs direction` fails a mixed-register mood with no TONE line (`direction-tone-balance`) and hand-made work with no tone spec (`direction-tone-spec`).

**First screen on a phone app is hard:** `purpose-unnamed`, `cryptic-first-screen`, `no-first-action` or `competing-actions` on a phone app blocks the hand-over and the bar pass, as does a `critic-core-task` fail. A `purpose-unnamed` that comes from thin purpose words (the task line had no nouns the screen would use) may be overridden only when `critic-core-task`'s cold read named the purpose correctly; record that read as the reason.

**Hard gates, never overridable:** a `flow` failure on a build with a core task (and always on a phone app at 390), and a `minimal-diff` from `change --weak`. Either one blocks the hand-over as done and blocks the bar check from passing.

## Self-judge (round 8)

critic-bar scored round 7's Apollo pages 4.43 on average; the rater gave 2.43. From round 8 the build's last check before hand-over is the **blind judge in solo mode** (agents/judge.md, "Solo mode"): a fresh judge that never saw the build being made scores it on the rater's scale with the hard rules (start at 3; one or two cap flaws cap at 3, three or a whole-page AI look at 2, a working page with a real idea is at least 3; broken motion 1–2) and lists its flaws first.

- Record it: `cli.mjs progress add --phase gates --gate "self-judge=score <n>; flaws: <top three>"`. `progress verify` requires it in New and Refine and fails `self-judge-low` at 3 or less.
- **At 3 or less with a craft loop left:** the top flaw becomes the craft brief and the loop runs; then the judge runs again on the new build.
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

In lean mode the bar check stays (it is one agent), but it may run in this thread after stepping back from the build. Record it with `cli.mjs progress bar --score <n> --gap "<gap>" --kind <kind>` (it sets the bar gate) and the craft loop with `--phase craft`.

## Before hand-over

`cli.mjs progress verify --files <the build's files, comma-separated>` (add `--require scroll` when anything moves on scroll). It fails when a gate the lane needs has no result (New: lint, render, first-screen, density, finish, bar; Refine adds change; Explore: lint, render, first-screen, bar; Fix: lint, render, change), when a recorded result failed with no written override, or when any result, the bar verdict included, is older than the last change to the files. Exit 1 means not ready: run what it names. Never hand over past it.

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
