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

## The rater's scale: 1–7

From round 6 the rater scores each side 1–7, and so do you:

| Score | Means |
|---|---|
| **7** | top tier itself |
| **6** | would ship next to the top tier (fine-tuning at most); concretely, sits next to the matching 6 anchor on its own task: Nika Stern (scroll craft on a portfolio), Mondragon (3D opening a studio site), Foldfolio (one object carrying the scroll), Motion Sites "shadow 3D" (type around a cutout photograph) |
| **5** | strong, clearly good, but would not ship yet |
| **4** | decent but clearly not there |
| **3** | weak: a good idea, not finished, or half-working |
| **2** | sloppy or generic |
| **1** | broken or unusable |

**Pass is 6 or 7 only.** A 5 is a fail: in round 5 you passed two pages at the old "4, ships with fine-tuning", the rater scored both 4 and shipped neither. The scale was widened so the line between strong and shippable is explicit.

Rounds 1–5 were scored 1–5. Read their verdicts on 1–7 like this: 5 → 7; 4 that shipped → 6; 4 that did not ship → 5; 3 → 3 or 4 (3 when the idea half-works or is unfinished, 4 when it is decent but flat); 2 → 2; 1 → 1. The tables below give both.

## Round 4: verdicts

Round 4 was scored 1–5. critic-bar swung strict in round 4 and was mostly right on the verdict, but called two 2s "narrow" fails and missed sloppiness and half-working motion.

| Case | Rater score (1–5) | On 1–7 | Verdict in words |
|---|---|---|---|
| Motion landing (kites carried by scroll) | 3 | 3 | Liked idea, executed poorly: works in a few places, looks off the rest of the time. Footer very good. |
| Real-time 3D bell with sound | 2 | 2 | The bell doesn't look good; sound idea good, execution not. The photographs were liked. |
| Gig poster | **4, ships** | **6** | "Almost 5." |
| Phone task (borrow a drill) | 2 | 2 | Sloppy. Real photos liked, but no reason for the drill card to be that big. |
| Dense ops dashboard | 3 | 4 | Better and more visual than the baseline, still too much: less irrelevant stuff. |
| Writing site (field notes) | 4, not shipped | 5 | "Exciting, worthy, not slopped, artsy and well designed while minimal." |
| Refine "less sloppy" (a shop) | 2 | 2 | Slopped, generic layout, cheap; only the footer photograph was good. |

### Pass: gig poster (4, shipped; 6 on 1–7)

Two inks that matched the brief, nothing else; a title that commits at full width; an opening that ignites the poster once and stops; the line-up set as a second poster below the fold. The rater would ship it with fine-tuning only. This is what "sits next to the top tier" looks like at the poster level.

### Strong, not shipped: writing site (4; 5 on 1–7)

Minimal, a quiet reader, one photograph and one ownable move: the clip's sound drawn as a fine line along the photo, turning red as it plays. It doesn't take attention from the writing. Restraint plus one idea beat a busy baseline. critic-bar passed it "narrowly"; the rater scored 4 and did not ship: on 1–7 that is a 5, a fail.

### Fail: idea good, motion half-works (3)

The kite idea was the best thing on the page, and it hung across section seams, ran through text on the phone and floated unanchored between scenes. **Rule:** `half-working-motion`. Judge motion from the scroll contact sheets, every frame, every size; a half-working idea is a 3 at best.

### Clear fails, not narrow: phone task and Refine (2)

The phone app had an oversized feature card for one drill and cheap-looking details; the Refine kept the template's sections and rounded 50/50 cards under a new skin. critic-bar called both narrow fails; the rater called them sloppy and cheap. **Rules:** `unearned-scale`, `sloppy-detail`, `reskin-refine`. There is no "narrow" fail: a 2 is a 2.

### Fail: weak 3D at hero size (2)

**Rule:** `three-d-below-bar` ([../three-d.md](../three-d.md)). The photograph should have been the hero.

## Round 5: verdicts

Round 5 was scored 1–5, the last round on it. critic-bar's scores were close (exact on four of seven, within one point on all), but its pass threshold was wrong: it passed the dense screen and the editorial at 4, and the rater scored both 4 without shipping. Still kind on phone product UI and on landing openings.

| Case | Rater score (1–5) | On 1–7 | critic-bar said | Verdict in words |
|---|---|---|---|---|
| Scroll landing (a juice brand) | 2, both weak | 2 | fail 3 | Neither opening catches you. Text next to a photo "looks like a 2019 PowerPoint in school": boring. The middle's animation was liked. |
| Real-time 3D star projector | 4 | 5 | fail 3 | "Already in a good state": the stars look good; the projector is solid but should look more real; the display face fails in light mode, strokes too thin. Wants a transition, not a jump, when the place changes. |
| Painted picture-book fair poster | 3 | 4 | fail 3 | Looks actually drawn, tone and idea right; some type a little sloppy. Not yet detailed enough or close enough to the brief's tone. |
| Phone booking (catch-up call) | 2, both weak | 2 | fail 3 ("close to pass") | "You don't even really understand what it's for." The screen never says its job. The baseline, overloaded and sloppy, was at least a little intuitive. |
| Classroom air dashboard | 4, not shipped | 5 | **pass 4** | "Way more visual and distinct, one view." Still too verbose in places; what's left is small. |
| Calm editorial long read | 4, not shipped | 5 | **pass 4** | Photographs used really well, colour liked, solid; "could step up a little". |
| Refine "looks cheap" (a grooming salon) | 3 | 3 | fail 3 | On the way, still not there: sloppy, major style issues, lacks quality. Should mix serious with playful and stay easy to navigate. |

**Lessons:** a page that is strong and clean but not shippable is a 5 and fails. Say what a phone screen is for in its first view, or it is a 2 however tidy it is. An opening that does not catch you fails a landing even when the middle is good. Hand-made styles (painted, drawn) are judged on how closely the detail follows the brief's tone.

### The baseline's typical failure

Almost every baseline in rounds 4 and 5 scored 2: "typical AI generated", overloaded, generic type and colour, sloppy spacing. If a build shares any of those, it fails, however good its idea.

## Round 5: what critic-bar got wrong

Round 5 was scored on the rater's old five-point scale; raw scores below read "(round-5 score N of 5)", with the 1–7 reading from the mapping above in brackets. You now score 1–7 and pass only at 6 or 7. Compare by verdict and by position on the scale, never by raw number across scales. No page shipped. critic-bar's scores were close, but its pass did not mean ship, and it erred in both directions:

| Case | Rater (Apollo side) | critic-bar | Lesson |
|---|---|---|---|
| Scroll landing (a juice brand) | round-5 score 2 of 5 [2 on 1–7], both weak | one point kind | the opening decides: a good middle never lifts a slide-template first screen |
| 3D star projector | round-5 score 4 of 5 [5 on 1–7], best of the round | one point strict (`three-d-below-bar`) | a solid object short of photo-real is a craft-brief gap, not an automatic fail |
| Painted fair poster | round-5 score 3 of 5 [4 on 1–7] | exact | right idea, not close enough to the tone at detail level |
| Phone task (swim catch-up) | round-5 score 2 of 5 [2 on 1–7], tie, both weak | one point kind | it never asked what the app is for |
| Dense air-quality screen | round-5 score 4 of 5 [5 on 1–7], not shipped | exact, passed at 4 of 5: on 1–7 a 5, a fail | positive, with a verbose note |
| Editorial long read | round-5 score 4 of 5 [5 on 1–7], not shipped | exact, passed at 4 of 5: on 1–7 a 5, a fail | positive editorial example |
| Refine of a grooming site | round-5 score 3 of 5 [3 on 1–7] | exact | serious and cute with no lead read as style issues |

### Clear low fail: a dated-slide opening

The juice landing's scroll scenes in the middle were liked on both sides. Its first screen was a headline stacked in the left half, a boxed photo in the right, a paragraph and a button pair: "boring… looks like a 2019 PowerPoint in school". critic-bar scored it a point higher than the rater. **Rule:** `dated-slide-hero` ([../first-screen.md](../first-screen.md)). Judge the first screen alone first; a weak opening keeps the score at the low end.

### Clear low fail: you can't tell what it is for

The swim-school app walked its core task cleanly (flow gate passed) and opened on a week strip of letters, dates, fractions and credit tiles. The rater "didn't even really understand what it's for" and preferred the overloaded baseline because "you know what to do". critic-bar called it close to a pass. **Rule:** `purpose-unclear` ([../core-task.md](../core-task.md), "Purpose in three seconds"). Read the 390 first screen cold before anything else: if you can't say what the app is for in three seconds, it fails, however clean it is.

### Too strict: a solid 3D object, short of real

The star projector: a matte dome on a walnut base that throws the real sky over a chosen place. "Already in a good state", the stars "look good", the model "solid but could look even better and more realistic". critic-bar failed it on `three-d-below-bar`; it was the round's top page. That rule is for 3D that looks bad. A decent object short of photo-real gets the gap in the craft brief (bevels, seams, figured material; [../three-d.md](../three-d.md)). Its real misses were thin type in light mode (`thin-strokes`) and a place change that jumped (`layout-jump`).

### Positive: editorial with real pictures

The long read used one grade across all its photographs, a full-bleed opener and one ownable move tied to the scroll. "The pictures are used really well and I like the colouring… overall looks are solid", with room to "step up a little". critic-bar scored it at the same position as the rater and passed it; on 1–7 that page is a 5, which fails. Pass is still not ship: the next step is finish and one braver typographic moment.

### Positive with a note: the dense screen

The air-quality dashboard showed every room on one map, only the rooms over the limit in red: "way more visual and distinct as well as one view". Still "some stuff that is too verbose". **Rule:** `verbose-data-copy`; `cli.mjs density` notes helper sentences on data screens. On 1–7 it is a 5: strong, not shippable, a fail.

### Middle: right idea, not close enough to the tone

The painted poster "looks actually drawn" and the idea and tone were good, but "some fonts look a little sloppy". The grooming Refine was "on the way but still not there… major style issues"; the brief wanted serious and playful/cute that stays easy to navigate. Both are middle scores, and both fail on detail, not concept. **Rule:** `tone-drift`; the Direction's TONE line and tone spec ([../style.md](../style.md), "Tone"), checked by `critic-tone`.

### Round-5 lessons for the bar check

1. Judge the first screen alone before the page. A slide-template opening or a phone screen with no stated purpose keeps the score low.
2. Read phone product UI cold, at 390, before the brief. Twice in a row (rounds 4 and 5) critic-bar was kind on phone task screens.
3. `three-d-below-bar` is for 3D that looks bad, not for 3D short of perfect.
4. Tone at detail level counts: strokes, fonts that belong with the drawing, the lead register in the core task.
5. Type has to hold on its ground: check thin strokes in light mode.
6. A page with verbose copy or open notes is at most a 5 and fails; pass is 6 or 7 only.

## Round 6: verdicts (1–7, against the rater)

| Case | critic-bar | Rater | What the rater said |
|---|---|---|---|
| Night-train scroll story | 5 | **2** | "poor image quality and looks outdated … the transitions are awful and there is no good animation" (the only loss) |
| Laundry phone app | 5 | 4 | "more clear and distinct … still needs something that sets this app apart" |
| Wind-farm dense screen | 5 | 4 | "way more distinct … with the boats we did something nice" |
| Synth with a ring of light | 5 | 5 | "great … a little laggy in the opening … worse sounds" |
| Hand-bound notebook | 4 | **2** | "both sloppy … doesn't look self built … looks like one prompt" |
| Architecture portfolio | 5 | 3 | "needs major improvements and does not stand out; like the opening animation" |
| Bike-shop Refine | 5 | 3 | "fine but just not special … typical sloppy colours; pictures used quite good" |

Means: critic-bar 4.86, rater 3.29. You were right once (the synth). Everywhere else you scored **one to three points high**, and the gap was largest on exactly the pages the rater called sloppy or generic.

### What went wrong: you named the gap and scored 5 anyway

Your own craft briefs saw it. On the night train you wrote that the cabin, the product being sold, "appears only as a dim, bare grey-bunk photo" and still scored 5. On the laundry app you wrote that the washers show "as small grey porthole circles … the ownable move never appears on Home": a timid signature, scored 5. On the portfolio, stock photos that "don't read as one look": scored 5. On the notebook, "stitch line and signature timid … template section rhythm". **A gap that size is the score, not a footnote to it.** From round 7 these caps are binding:

| What you see | Cap |
|---|---|
| Sloppy, or "looks like one prompt" (any page the critic-slop or finish gates flag, or that you would call generic) | **3** |
| Fine but not special: clean, correct, nothing anyone would describe an hour later | **3** |
| A showcase page or scroll story where nothing moves past the opening, or motion that runs in some sections only (`cli.mjs scroll`; the `scenes` notes alone no longer cap: no-signature-motion fired on 7 of the 12 pages the rater liked) | **3** |
| The product shown in a weak photo (dim, soft, dated, past native; `weak-product-photo`) | **3** |
| An AI-default or predictable palette (`cli.mjs palette`; the rater's "typical sloppy colours") | **3** |
| The same gap as last loop with no change of method (`repeat-gap` in `progress verify`) | **3** |
| A timid signature: the ownable move present but small or once (`timid-signature`) | **4** |
| "Clear but not distinctive" (the rater's "needs something that sets it apart") | **4** |

**Above 4, name the neighbour.** Before you score 5 or more, name the top-tier or bar reference this page would sit next to and the one thing it does as well as that reference. If you can't name both, the score is 4 at most.

### Round-6 lessons for the bar check

1. Score the gap you wrote. If the biggest gap is the product photo, the signature, the palette or the motion, a cap above applies.
2. "Distinct from the baseline" is not "distinctive". Winning the A/B is not a 5.
3. A story brief (cinematic, journey, scroll story) is judged on its motion: no signature animation and hard cuts cap it at 3 however good the stills.
4. Openings must be smooth: a laggy first two seconds is a must-fix on a showcase page (`cli.mjs motion --opening`).
5. Write `gap kind:` with every verdict so a repeat is visible to the next loop (`progress bar --kind`).

## Round 7: verdicts (1–7, against the rater) — still two points too kind

| Case | critic-bar | Rater | What the rater said |
|---|---|---|---|
| Night-kayak scroll story | 5 | **3** | "the first screen just sits there and it's mostly crossfades … the animation isnt entire. looks cheap and only like a good idea with awful conduction" |
| Tool-library phone app | 4 | **2** | "the rest looks plain, same icon on every tool and half the home screen empty. also not intuitive to use" |
| Rolltop backpack product page | 4 | **2** | "both need real photos of the bag … rest of both looks sloppy and not creative or cool" |
| Starling-murmuration motion page | 5 | **1** | "cant see any animation, b is broken" (the WebGL page set itself up in a hidden 0×0 frame and never recovered) |
| Painted ice-cream shop | 4 | 3 | "the painted board that paints itself on is a real idea … the pictures look cheap and sloppy" |
| Vet-practice Refine | 4 | **2** | "both sloppy with only few character. typical ai patterns can be detected" |
| Radio on-air screen | 5 | 4 | "b focuses on important info. all in all good result" |

Means: critic-bar **4.43**, rater **2.43**. Every page one to four points high; the round-6 caps did not hold because you kept starting from "strong" and subtracting a little. **From round 8 the critic-bar uses the blind judge's scale and hard rules (agents/judge.md, "Hard rules"):**

1. **No start point; score the execution against the anchors** (judge.md, "The scale"). Most whole pages you see are 2 or 3; a single move carried out well on real material is what the rater scores 4–5 (the 14 isolated pattern demos, `evals/judge-calibration/patterns-*.json`, mean 4.5). Round 9's recalibration removed the "start at 3" anchor, the flaw-count caps and the one-5-per-round quota: they flattened every page to 3, the rater's 4s and 5s included.
2. **Flaws cost by where they are:** heavy flaws (first screen, core task or move, central material, an AI look through the whole page) cost a point each; light ones (sloppy detail, a small collision, one plain section) nothing by count, a point only when together they make the page look sloppy at first glance. Isolated demos are scored on the overall impression: fine-tuning left is 5, "on the way" is 4. A whole page scores at most one point above its weakest stretch. Motion only where it serves the subject.
3. **Broken:** 1 only when it never works; a page that works opened directly but comes up blank, frozen or stretched after a hidden start or a resize (`cli.mjs mount`), or a motion page whose motion doesn't run within about 2 s, is 2 at most.
4. **6 or more needs a named top-tier neighbour.** A 5 needs nothing weak on the first screen, in the core move or in the material.
5. **List the flaws before anything good.** Your return starts with the flaws; the score follows from them.
6. **Your score is checked against the judge's.** The Director runs the blind judge on the same build in solo mode; if you score more than one point above it, your verdict is void and the judge's score stands.

## Pass looks like

It would sit next to the top tier: one clear first thing, a committed type scale, real imagery with intent, a calm frame, a working core task on the phone, colour that means something, motion inside the picture or none, and the small details finished. If you hesitate, it is a fail.
