# Restraint: the quiet pass

The most common round-3 failure was not ugliness. It was **too much**: an email with eleven blocks, a dashboard with over a hundred items above the fold, a mobile screen with seven type sizes and a looping ticker. Each piece was decent; the sum was tiring. The quiet pass removes the excess before anyone sees the work.

**Where it applies.** The quiet pass is a check on **product and data screens** (app, dashboard, dataviz, settings, pricing, email) in New, Refine and Explore, where "too much" is the rater's complaint (round 4's ops screen, round 6–8's dense dashboards). On **showcase, story, poster and portfolio pages it is advisory**: there the rater's complaint in rounds 7–8 was the opposite, "below the board it gets plain", "plain list", "faded". On those pages cut only what competes with the first screen's focal point; keep every section below the fold lively, with its own picture, motion or idea. Never cut a section into a plain list to pass a budget. Tweak and Fix never run it.

## How it fits base taste

Base taste §0 says: one bold move, everything else quiet. The quiet pass is the second half of that sentence. It never removes the bold move; it removes what competes with it. A quiet pass that leaves the page clean and forgettable has gone too far (base-taste.md §0, "the memory test").

## The pass

1. **Name the focal point of each view** in one line ("the lighthouse photograph and its date", "today's revenue"). One per view. If you can't name one, or you name two, the view is not done.
2. **Write the cut list.** Go element by element and ask: would anyone miss it? Would a first-time viewer know what to do with it? Is it here twice? Write every cut down, with where it went: deleted, merged, behind a click, onto a detail page. The cut list goes into the progress log (`cli.mjs progress add --phase quiet --finding "<cuts>"`) and the hand-over's "What changed".
3. **On product and data screens, cut at least a fifth** of the elements on a first build, unless the density gate already passes with room to spare. **Cut whole elements**: a module, a column, a row of badges, a second CTA, a secondary chart, a sidebar. Trimming inside every element (shorter labels, smaller padding, a lighter border) leaves the same number of things competing and is not a quiet pass. Round 4's dense ops screen trimmed inside its modules and the rater still called it "too much, overloading a little": the cut list must name whole elements removed, merged or moved behind a click.
   - **Size follows importance.** After the cuts, check that the biggest thing on each view is the thing the person came to do. On a utility screen (a phone Home, a list, settings) no single item among peers gets a hero-sized card: round 4's tool-library Home drew one drill five times the size of the other tools with no reason in the task, and the rater asked why. The density gate flags this as `oversized-media` on app, dashboard and settings types at phone width.
   - **On a phone, run the pass twice.** Once at desktop and again at 390: what fits beside other things at 1440 stacks into a long scroll on a phone, so a phone view usually cuts more (a second paragraph, a decorative image, a secondary stat).
4. **One voice per level.** One accent colour, one display size, one weight for body, one icon style. Every extra variant needs a reason you can write in one line.
5. **Motion is quiet too.** Working UI never loops (`ambient-loop`). One signature moment per page; everything else is feedback.
6. **Measure it.** `cli.mjs density <url or file> --type <type>` checks the first-screen and page budgets per artifact type, the number of type sizes and families, colour as signal on data screens, ambient motion, line length and leading. It writes `density.json`. A fail goes back into the cut list, never into a smaller font.

## Budgets per artifact type

`cli.mjs density` counts items (text blocks, controls, media) above the fold at desktop and phone, and on the whole page. The limits:

| Type | Fold items (desktop / phone) | Page items | Type sizes | Notes |
|---|---|---|---|---|
| landing, product | 22–24 / 14–16 | 120 | 7 | |
| portfolio | 20 / 14 | 110 | 7 | |
| editorial | 18 / 12 | 260 | 6 | long reads may run long; the fold stays calm |
| poster | 26 / 18 | 60 | 7 | |
| opening | 16 / 12 | 40 | 6 | |
| pricing | 40 / 22 | 120 | 6 | |
| email | 16 / 12 | 60 | 6 | |
| dashboard | 48 / 22 | 90 | 6 | still motion, colour as signal; one problem pops |
| dataviz | 45 / 25 | 160 | 6 | still motion, colour as signal |
| settings | 45 / 24 | 100 | 5 | still motion; size follows importance |
| app (phone screens) | 30 / 18 | 45 | 6 | still motion; size follows importance |

These are ceilings, not targets. The best references in [bar/](bar/README.md) sit well under them.

## "Make this look less sloppy"

The quiet pass is the core of a Refine like "less sloppy", "cleaner", "calmer" or "less busy". Run it first, on the existing page:
1. The cut list (above).
2. Snap every size and gap to one scale, and every colour to the palette ([finish.md](finish.md)).
3. Align everything to one grid; fix the ragged edges.
4. Then add the one move back, so the result is calmer *and* more memorable (base-taste.md §0.3: a refine that only removes is a failed refine).

When the page started below the bar, `cli.mjs change <before> <after> --weak` must pass: a page that barely changed has not been lifted ([lanes/refine.md](lanes/refine.md)).
