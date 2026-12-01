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

## Pass looks like

It would sit next to the top tier: one clear first thing, a committed type scale, real imagery with intent, a calm frame, a working core task on the phone, colour that means something, motion inside the picture or none, and the small details finished. If you hesitate, it is a fail.
