# Blind round 4: results (creative, Apollo vs no Apollo)

Tested branch: `langdock/round4-fixes` @ `9eb3622`. The baseline is the same prompts with no Apollo and no design skills. Cases and run metadata are on `langdock/apollo-blind-round-4_8e3c033e` (`evals/creative/rounds/round-4/`). The owner rated the live pages blind in `evals/rate-round4.html`. Scored with `node evals/rater.mjs score` against the sealed key and appended to `evals/ledger/creative.jsonl`.

**Apollo: 5 wins, 0 losses, 2 ties. Both weak in 1/7. Shippable 1/7 (the poster). Mean score Apollo 2.86, no Apollo 2.0.**
No scores contradict the picks (the rater's swapped-score check found nothing).

| Case | Apollo | Winner | Score Apollo / none | Both weak | Ship | Owner note (short) |
|---|---|---|---|---|---|---|
| r4-01 motion landing (Kessa Aero, kites) | B | **Apollo** | 3 / 2 | – | no | Liked Apollo's idea, but the kite animation is executed poorly: it works in only a few places and looks off the rest of the time. Footer looks really good. Baseline sloppy and somewhat boring. |
| r4-02 real-time 3D bell (Arvo) | A | tie | 2 / 2 | – | no | Both have good parts and severe issues. Neither bell looks good; the baseline's is a little more realistic but its page is sloppy. Apollo lacks a little quality, its photos were liked. Sound idea good, execution not. |
| r4-03 gig poster (SINTER) | A | **Apollo** | 4 / 2 | – | **yes** | Apollo "almost 5", only fine-tuning left. Colours match the brief, looks great, opening animation good. Baseline "typical AI generated" (weak on typography, generic, colour, overloaded). |
| r4-04 phone task (Morrin, borrow a drill) | B | tie | 2 / 2 | – | no | Both sloppy. Apollo's real photos liked and a little less sloppy; baseline more visual and a little more intuitive. No reason for the drill card to be that big. |
| r4-05 dense ops (Quarrow, 40 vans) | B | **Apollo** | 3 / 2 | – | no | Apollo better and more visual, but still too much and a little overloaded. Fine, not final level: could be more visual and clear with less irrelevant stuff. |
| r4-06 writing site (Oren Vaal, field notes) | A | **Apollo** | 4 / 2 | – | no | Apollo "exciting, worthy, not slopped, artsy and well designed while minimal. Like it a lot." The photo plus the sound line makes the site, without taking attention off the content. Baseline sloppy, too much. |
| r4-07 Refine "less sloppy" (Harlow & Finch) | B | **Apollo** | 2 / 2 | yes | no | Both slopped and not high quality (both weak on generic, layout). Apollo's only plus is the footer picture; the rest looks cheap. |

## Over the rounds (Apollo vs no Apollo)

| Round | Cases | W–L–T | Both weak | Ship | Mean score Apollo / none |
|---|---|---|---|---|---|
| 1 (screenshots) | 5 | 4–0–1 | – | – | – |
| 2 (sheets) | 5 | 3–1–1 | 4/5 | 0/5 | – |
| 3 (rater) | 7 | 4–2–1 | 3/7 | 0/7 | 2.71 / 2.0 if h3-02's scores were swapped (2.43 / 2.29 as entered) |
| **4 (rater)** | 7 | **5–0–2** | **1/7** | **1/7** | **2.86 / 2.0** |

First round with no loss, first shippable case, and the fewest both-weak cases. The gap is real but the level is not there yet: Apollo scored 2 on three of seven cases, and only two cases reached 4.

## critic-bar vs the owner

Round 3's critic-bar was too lenient (it passed 4, the owner shipped none). In round 4 it swung strict: it passed only one case.

| Case | critic-bar final | Owner | Match |
|---|---|---|---|
| r4-01 | fail | 3, not ship | right |
| r4-02 | below bar (not re-judged after the last changes) | 2 | right |
| r4-03 | fail at r1; not re-run after the craft loop (coordinator error); critic-slop still failed it after | **4, ships** | too strict, or the craft loop closed the gap unseen |
| r4-04 | fail (narrow) | 2, sloppy | right verdict, gap underrated |
| r4-05 | falls short (narrow) | 3, overloaded | right |
| r4-06 | pass (narrow), only pass of the round | 4, not ship | close, a touch lenient |
| r4-07 | fail ("most of the brief landed") | 2, both weak | right verdict, gap underrated |

- Direction is now right on 6/7. The miss is the owner's only ship: the r1 brief it wrote (line-up as a second poster, tower crashing through the title, Tram 9 band) is what got the poster to 4, so its critique was useful even though its verdict was stale.
- Its "narrow" margins are too kind on product UI and the Refine: the owner scored r4-04 and r4-07 at 2 ("sloppy", "cheap"). critic-bar judges composition against references well, but it does not catch sloppiness in finish and it does not see when an idea is executed poorly in motion.

## What worked
- **r4-03 poster shipped (4, "almost 5").** Two inks matching the brief, a title that commits, an opening ignition, and the critic's r1 craft brief carried the poster below the fold. This is the first Apollo piece the owner would ship.
- **r4-06 writing site (4): "exciting, artsy, minimal".** One ownable move, the clip's sound drawn as a fine line along the photo's main line and turning red as it plays, made the site. Picture plus sound, with a quiet reader around it, so the move does not take attention off the content. Restraint plus one idea beat "too much".
- Round-3 lessons landed partly: no loss, fewer both weak, colour and photos praised (r4-02 photos, r4-03 colours, r4-04 real photos), r4-05 colour as signal and core task were not criticised.
- The r4-01 footer and the r4-07 footer photo were singled out as good: full-bleed, art-directed imagery is where Apollo's pages look best.

## What failed: lessons for Apollo
1. **Motion has to work everywhere it appears, or not appear.** r4-01: the kite idea was liked but "works on very few parts, rest of the time looks off". The motion gate measures frames, not whether the idea reads. Add a look-at pass that scrubs the whole scroll (frames at every section, desktop and phone) and checks the moving element is legible and placed in each one. Cut the motion from sections where it cannot work rather than leave it half there.
2. **"Sloppy" is now the main complaint (5 of 7 notes).** It is finish, not concept: uneven spacing, cheap-looking cards, mismatched scales. Make the finish pass a gate with a checklist (alignment, spacing rhythm, consistent radii and borders, type scale steps, image crops) and have critic-bar fail on sloppiness, not only on composition.
3. **Scale has to be earned.** r4-04: "no reason the cordless drill driver should be that big" (Apollo's Home led with a large drill feature). A utility app's Home should not get a hero-sized feature card. In phone and product lanes, size follows importance in the task.
4. **Overload is still there on dense screens.** r4-05 won but is "too much, a little overloaded… less irrelevant stuff". The quiet pass must cut whole elements that do not serve the dispatcher's one job (find the van in trouble, act), not just trim inside them, and make the trouble more visual rather than adding more readouts.
5. **3D objects need to look real or not be the hero.** r4-02: neither bell looks good. For real-time 3D, use reference photos of the object, a proper HDR environment and material maps, and judge the render against a photo at hero size before building the page around it. Sound should be designed (real samples or careful synthesis), and the photos that worked should carry more of the page.
6. **Refine of a sloppy site needs art direction, not tidying.** r4-07: Apollo's version stayed a tidy template (both weak, generic and layout). Refine should lift the page to the bar: one strong idea from the business (the yellow door and arch went part way), full-bleed art-directed imagery, and no rounded 50/50 stock cards.
7. **One craft loop is not enough when the bar fails.** Five of seven Apollo arms finished with critic-bar failing after their single allowed loop. Allow a second loop when the remaining gap is concrete, and always re-run the bar after a loop (r4-03 skipped it).

## Eval tooling
- The rater worked as the standard: Before | A | B was used for r4-07, and no swapped scores came up.
- Arms ran as 14 parallel Langdock sub-agents on one machine with runtime restarts every few minutes. Most Apollo arms did builder work in-thread and spawned only critics; the motion gate was noisy under load. Next round: fewer parallel arms per machine, or staggered starts.
