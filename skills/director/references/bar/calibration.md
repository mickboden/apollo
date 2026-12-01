# Bar calibration: gold verdicts

`critic-bar` was too kind in blind round 3: it said "holds up" on four pages and none of them would have shipped. These are the real verdicts, in words, so the bar critic calibrates against them before judging. **Holds up means it would sit next to the top tier ([top.md](top.md)) without excuses.** "Good for a prototype", "almost" and "nice idea" are fails.

## Fail: brand email, overloaded and over-literal

A garden-supply newsletter asked to feel "theatrical". The build had a dozen blocks, four type sizes in the header alone, a promo strip, three CTAs and copy like "your soil takes the stage". Every block was competent; the whole was exhausting, generic in structure and the pun was cringe. The personality word belonged in the visual voice (one dramatic photograph, a stage-like crop, a confident type moment), not in the words. **Rules:** `overload`, `literal-personality-copy`. Email character comes from imagery and hierarchy, not volume ([email.md](email.md)).

## Fail: phone app, looks better, doesn't work

A lighthouse-stay booking app. The build was more polished than the baseline: better photography, nicer type. It had no bottom tab bar, the "Book" button floated over a long scrolling page, and the path from choosing a lighthouse to a confirmed stay was illogical. The plainer baseline won because it was mobile-native and you could book with your thumb. **Rules:** `not-native-phone`, `core-task-buried`. The `flow` gate is hard here ([../core-task.md](../core-task.md)).

## Fail: dense dashboard, monochrome data

An operations dashboard in black and one orange accent. Status, trend and alerts were all the same orange, so nothing could be read at a glance, and over a hundred items sat above the fold. The baseline had a moving "live" ticker, which made it nervous; that is equally a fail on an all-day screen. **Rules:** `monochrome-data`, `overload`, `ambient-loop`. Colour on data screens is a signal set separate from the accent ([dashboard.md](dashboard.md)).

## Fail: a Fix that changed nothing visible

An app home screen with a broken state, judged generic and below the bar to begin with. The build fixed the bug and changed about 37 lines; the page looked the same. The baseline fixed the bug and lifted the whole page, and won. A Fix on a page below the bar must lift it. **Rule:** `unchanged-fix`; `cli.mjs change --weak` fails under a 35% changed share ([../lanes/fix.md](../lanes/fix.md)).

## Fail until finished: portfolio and event poster, "almost"

Both had the right idea and a real bold move. Both stopped one pass short: default leading, long lines, mixed spacing, nothing small moving. **Rule:** `unfinished-finish`. They fail until the finish pass is done ([../finish.md](../finish.md)).

## Fail: landing page, motion outside the picture

A landing page whose motion was all scroll reveals of whole blocks, while the baseline moved *inside* its images (a slow push-in, a mask opening on the product). The baseline felt alive; the build felt like a template. **Rule:** `reveal-only-motion`. Image-level motion is in [../motion-standard.md](../motion-standard.md), "Image-level motion".

## Round 4: the rater's scale and verdicts

Round 4 used a 1–5 score per side. Use the same anchors: **5** top tier; **4** ships with fine-tuning; **3** a good idea, not finished; **2** sloppy or generic; **1** broken. Only 4 and 5 are a pass. critic-bar swung strict in round 4 and was mostly right on the verdict, but called two 2s "narrow" fails and missed sloppiness and half-working motion.

| Case | Rater score | Verdict in words |
|---|---|---|
| Motion landing (kites carried by scroll) | 3 | Liked idea, executed poorly: works in a few places, looks off the rest of the time. Footer very good. |
| Real-time 3D bell with sound | 2 | The bell doesn't look good; sound idea good, execution not. The photographs were liked. |
| Gig poster | **4, ships** | "Almost 5." |
| Phone task (borrow a drill) | 2 | Sloppy. Real photos liked, but no reason for the drill card to be that big. |
| Dense ops dashboard | 3 | Better and more visual than the baseline, still too much: less irrelevant stuff. |
| Writing site (field notes) | 4, not shipped | "Exciting, worthy, not slopped, artsy and well designed while minimal." |
| Refine "less sloppy" (a shop) | 2 | Slopped, generic layout, cheap; only the footer photograph was good. |

### Pass: gig poster (4, shipped)

Two inks that matched the brief, nothing else; a title that commits at full width; an opening that ignites the poster once and stops; the line-up set as a second poster below the fold. The rater would ship it with fine-tuning only. This is what "sits next to the top tier" looks like at the poster level.

### Near pass: writing site (4)

Minimal, a quiet reader, one photograph and one ownable move: the clip's sound drawn as a fine line along the photo, turning red as it plays. It doesn't take attention from the writing. Restraint plus one idea beat a busy baseline. critic-bar passed it "narrowly"; the rater scored 4 and did not ship: a touch lenient.

### Fail: idea good, motion half-works (3)

The kite idea was the best thing on the page, and it hung across section seams, ran through text on the phone and floated unanchored between scenes. **Rule:** `half-working-motion`. Judge motion from the scroll contact sheets, every frame, every size; a half-working idea is a 3 at best.

### Clear fails, not narrow: phone task and Refine (2)

The phone app had an oversized feature card for one drill and cheap-looking details; the Refine kept the template's sections and rounded 50/50 cards under a new skin. critic-bar called both narrow fails; the rater called them sloppy and cheap. **Rules:** `unearned-scale`, `sloppy-detail`, `reskin-refine`. There is no "narrow" fail: a 2 is a 2.

### Fail: weak 3D at hero size (2)

**Rule:** `three-d-below-bar` ([../three-d.md](../three-d.md)). The photograph should have been the hero.

### The baseline's typical failure

Every round-4 baseline scored 2: "typical AI generated", overloaded, generic type and colour, sloppy spacing. If a build shares any of those, it fails, however good its idea.

## Pass looks like

It would sit next to the top tier: one clear first thing, a committed type scale, real imagery with intent, a calm frame, a working core task on the phone, colour that means something, motion inside the picture or none, and the small details finished. If you hesitate, it is a fail.
