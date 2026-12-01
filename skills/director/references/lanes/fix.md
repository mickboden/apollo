# Lane: Fix

Something is broken: an animation stutters, text overflows, elements overlap, a state doesn't work, dark mode shows a white fill. Find the cause before touching anything.

## Steps

1. **Reproduce with a measurement**, not a guess:
   - Layout: `cli.mjs render <url> --json` (at the width and theme where it breaks; add `--widths`/`--themes`).
   - Motion: `cli.mjs motion <url> --click <selector> --json` (look at dropped frames, p95, properties, durations; open the flipbook).
   - Behaviour: drive the interaction in the browser and capture the broken state.
   Save this as the "before" evidence.
2. **Find the root cause.** Read the code path that produces the measured symptom. Form one hypothesis, test it with the smallest change or a probe, and confirm before fixing. If `superpowers:systematic-debugging` is installed, follow it.
3. **Fix the cause,** not the symptom. Typical causes and fixes:
   - Jank: layout properties animated → transform/opacity; main-thread work during the animation → defer it; blur or large backdrop-filters → remove; layout reads inside animation frames → batch them.
   - Overflow: fixed widths → fluid; `nowrap` on user text → wrap; a two-column layout that breaks when zoomed → raise the breakpoint.
   - Overlap: absolute positioning over flowing content → put it in the flow.
   - Theme bugs: hard-coded colours → tokens defined for both themes.
4. **Measure again** with the same command. The "after" must be clean at the same widths, themes and triggers.
5. **Check neighbours:** run render on the whole page (the fix must not break something else).
6. **One combined critic** (gates.md, "Combined critic"), focused on break and contract, given the before and after evidence and the render folder. At most 2 fix loops.
7. **Hand over:** the cause in one sentence, the change, and before/after evidence.

## Start-page check

Before step 3, look at the page around the bug next to the bar (`cli.mjs bar <type>`, [bar/calibration.md](../bar/calibration.md)). In round 3 a Fix repaired the bug on a generic app home, changed about 37 lines, and lost to a baseline that fixed the bug *and* lifted the page.

- **At the bar:** fix the cause only. The steps above are the whole job.
- A lift keeps the page's own style (its Direction, or the style the page already has); it does not restyle it into a dark or two-tone house look ([style.md](../style.md)).
- **Generic or below the bar** (placeholder copy or boxes, grey stand-ins, default system styling, no imagery where the page needs it, monochrome data, overload): fixing the bug alone is a failed Fix. Fix the cause, then lift the page in the same pass: the quiet pass ([restraint.md](../restraint.md)), the core task ([core-task.md](../core-task.md)), colour as signal, the finish pass ([finish.md](../finish.md)) and one bold move. Say so in one line first: "Fixing the overflow; the page is below the bar, so I'm lifting it too."
  - `cli.mjs change <before> <after> --weak` must pass (at least 35% of the page's statements changed; `minimal-diff` is never overridable).
  - Then the **bar check** runs, as in Refine, with one craft loop (gates.md, "Bar check and craft loop").

## Don't

- Don't stack guesses. If the first hypothesis fails, go back to step 2 with the new information.
