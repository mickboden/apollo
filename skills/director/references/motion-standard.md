# Motion standard

Smooth is the one non-negotiable. Everything else depends on the motion dial. Motion is measured with `cli.mjs motion`, never assumed from reading code.

## The dial

| Dial | Where | Allowed |
|---|---|---|
| `still` | Dense tools, print-like pages | Opacity and colour only, ≤160ms, for feedback |
| `calm` (default) | Working product UI | Opacity, colours, box-shadow, transform for press and tiny nudges. Translate ≤8px, scale 0.95–1.08. ≤240ms. No overshoot, no stagger, no blur. One exception: a one-axis reveal (an underline or bar drawing in with `scaleX` or `scaleY` from 0 to 1, the other axis staying at 1), ≤240ms. Width/height only on an element marked `data-motion="reveal"` |
| `expressive` | Marketing pages, onboarding, empty states | Adds clip-path, larger translate, ≤600ms. Still no overshoot |
| `showcase` | Portfolios, case studies, openings, launches | Anything, as long as it is smooth and has a purpose |

Exemptions (any dial): mark an element with `data-motion="opening"` or `data-motion="reveal"` and it may run up to 3000ms. Reveal also allows a stagger. Use these honestly: an opening plays once per session; a reveal shows data arriving (a line drawing itself, bars growing). `data-motion="place"` marks content travelling to the place a layout change already put it (FLIP, below): at `calm` its translate may be any distance, the duration limit still applies.

The motion CLI enforces exactly this table.

**Words for the dial.** Briefs say *cinematic*, *journey*, *scroll story*, *scrollytelling*, *filmic* or *immersive*. Each of these means `showcase`. The CLI reads them as showcase and says so. A value it doesn't know is an error (exit 2), never a quiet fall back to `calm`. In round 6 the night-train brief's "cinematic" fell back to calm, and the page was judged by working-UI limits.

## Openings

**Openings default to `showcase` energy and creativity 4,** whatever the project's dial says for its working UI. An opening is a showcase moment: it's the one place the product gets to perform. A calm fade is not an opening.

- Tell a tiny story in 2–4 beats: a question typed and sent, statements cut hard one after another, an identity colour filling the mark, a real object arriving where it belongs.
- **Text match cut:** a word or letterform morphs or cuts into the next scene on a matching shape or position (the O of a word becomes the lens of the next shot; a headline's letters reshape into the next headline in place, as on Lusion). It joins two beats without a fade and makes the type itself the transition.
- Use the product's own material (its composer, its logo, its data, its people) rather than abstract shapes.
- One confident hero beat that is big, fast or surprising, then a clean hand-off to the page.
- About 2–3s in total, once per session, skippable, `data-motion="opening"`.
- **The memory test:** would someone remember it an hour later and describe it to a colleague? "It faded in nicely" fails. Rework until the answer is a specific image.
- Smoothness still applies: measure it with `cli.mjs motion`.

### The first screen moves (round 7)

Round 7's best-liked story page still lost points because "the first screen just sits there and it's mostly crossfades … the animation isnt entire". On a showcase page, a scroll story or a motion piece, **the first screen is already moving within 2 seconds of load, before any scroll or click**: the signature element drifting, the scene's light changing, the object arriving. It has to run in plain Chrome with no GPU and motion allowed, and after the page was loaded hidden and shown later (`cli.mjs mount <url> --motion` fails `no-early-motion`, `hidden-mount-blank` and `hidden-mount-frozen`). **Crossfades are not animation:** a scroll story whose scenes swap by fading one picture into the next has no signature, however good the pictures. The thing the page is about moves through the frame, whole, from start to end of its beat (the boat crosses the water, the flock turns, the board gets painted), and every scene has its own motion inside the picture.

## Signature motion

Every `showcase` page and every scroll story has **one signature animation tied to the concept**. It is written in the Direction as SIGNATURE-MOTION before the build and marked `data-motion="signature"` in it. It carries the idea across the story: the train crossing the map as you read the night, the notebook opening page by page, the synth's sound drawn live as you scroll. It is big, at least a tenth of the viewport. It keeps moving across at least a third of the scroll range, or it plays in real time. These are not a signature: a clock in the header, a one-shot push-in on the hero, a sky that changes colour, block reveals.

In round 6 the night-train page (the only loss) had a small header clock and a hero push-in and nothing else. The rater: "there is no good animation". The no-skills page, with a train moving through the scenes, won.

## Scene transitions

**Every scene change is designed.** A scroll story is a sequence of scenes, and each hand-over is part of the film. It can be a match cut on a shape, a mask wipe using a form from the scene (a window, a page edge), a pinned cross-fade, a scroll-linked colour morph, or an object that crosses the seam. Write the device per change in the Direction's TRANSITIONS line. A photograph that stops dead on a flat block is a hard cut, and so is a full-width straight edge where the colour jumps. Round 6's night train had eight of them: "the transitions are awful".

`cli.mjs scenes <url or file>` notes both on showcase and scroll-story pages: `no-signature-motion` when nothing big keeps moving through the story (or the marked element doesn't move), and `hard-cut-scenes` at two or more hard cuts (full-width edges, fixed chrome excluded). These are **advisory** since the round-3..8 prune: `no-signature-motion` fired on half of the 70 rated pages (rounds 4–8), on 7 of the 12 the rater liked, and more often on the better-scored ones, and hard cuts did not track the rater's scores. Judge the signature and the seams by eye on the scroll contact sheets; what is hard is that motion runs (`scroll`, `mount --motion`).

## Content that changes place animates

When a click, toggle or input moves content that was already on screen (a panel opens and pushes the rest down, a list re-sorts, a card moves to another column), the content travels to its new place. It never appears there. In blind round 5 the rater on a star projector: "if place is changed lower, I'd rather have an animation than just the jump."

- **FLIP:** measure each moving element (First), apply the change, measure again (Last), set a transform that puts it back where it was (Invert), then animate that transform to none (Play). 200–300ms, ease-out, no overshoot at `calm`. Mark the element `data-motion="place"`. The View Transitions API (`document.startViewTransition`) is the same idea for whole-view changes.
- The same applies to visuals that redraw for new input (a chart, a sky map, a price): tween the values, or crossfade the old drawing into the new one over 200–300ms, rather than cutting.
- Under `prefers-reduced-motion` the instant move is right: swap without travel.
- `cli.mjs motion <url> --click <selector>` (or `--eval`) fails `layout-jump` when an element that was in view before the trigger moves 24px or more and one frame carries 85% or more of that move. Elements that ride along with a jumping parent, or move together by the same distance, are reported once. Not judged under `--reduced` or on load.

## Numbers

| What | Value |
|---|---|
| Press feedback | scale .97 (buttons), .99 (cards), ~120ms |
| Hover, colour change | 140–160ms |
| Fades (toasts, menus, dialogs) | 150–180ms |
| Sheets, picture crossfades | 220–240ms |
| Identity colour change (a tile filling) | ~280ms |
| One signature move (a hop, a glide) | ~320ms |
| Opening sequence | ≤ ~3s in total, once per session |
| Data draw (line, bars) | up to ~2.4s, replays when the view opens again |
| Enter easing | `cubic-bezier(.22,1,.36,1)` |
| Move on screen | `cubic-bezier(.65,0,.35,1)` |
| Sheets | `cubic-bezier(.32,.72,0,1)` |

Exits are faster than entrances (roughly 60–75% of the entrance time). Exit timing is sensitive: tune it with the person, in small steps.

## Decide in this order

For every animation, before writing it:

1. **Should it move at all?** If nothing changes state, it doesn't animate. A static element is better than a decorative one.
2. **What is the purpose?** Feedback, orientation (where did it go?), continuity (this became that), or story (an opening). Write it down in one line.
3. **Which property?** Prefer opacity and colour. Transform only for press, tiny nudges, and the one signature move.
4. **Which curve and duration?** From the table. No overshoot unless the dial is showcase or the project replicates a platform that uses springs.
5. **How does it interrupt?** A second click mid-animation must not jump or queue. Use transitions (which retarget), not keyframes, for anything the user can trigger repeatedly.
6. **How does it exit?** Faster, and never with more movement than it entered with.

## What wins and what loses

Wins (meaningful motion):
- A composer that types a question, then cuts to the page.
- Short statement cuts, one line per beat, on whatever ground the Direction picked.
- A logo tile that fills from the bottom in the team colour.
- A chart that draws itself, a little slower than feels necessary, and replays on return.
- A small hop that shows where an item went.
- A text match cut: a word or letterform carries into the next scene on a matching shape or position.
- One object carried through scenes by scroll (sketched, rendered, placed), each handover timed on the object (Oryzo, [bar/top.md](bar/top.md)).
- Hover dimming of everything except the hovered row.

Loses (decorative motion):
- Generic fade-up stagger on page load.
- Spring pop-ins, bounce, count-ups for their own sake.
- Shutter or aperture reveals.
- Sideways slides or blur smears on content swaps: they shift the picture and feel hectic.
- Looping ambient hints.
- Glowing, pulsing or running dots.

## Image-level motion

The strongest pages move *inside* their pictures, not just their blocks. In round 3 a landing page whose motion was all block reveals lost to one whose images moved within their frames (critic rule `reveal-only-motion`). On expressive and showcase pages, prefer one of these over any fade-up:

- **Parallax inside the frame:** the image moves slower than its fixed-size frame while scrolling (`transform: translateY()` on the image, frame `overflow: hidden`), at most about 8–12% of the frame height.
- **Mask reveal:** the frame opens with `clip-path: inset()` or a scaling mask while the image inside stays still or counter-scales.
- **Push-in:** a slow scale from 1.0 to about 1.06 on the image over 1.2–2.4s, once, on arrival or tied to scroll.
- **Pen-line draw:** one SVG stroke draws over the photograph with `stroke-dashoffset` ([imagery.md](imagery.md), "Pen line over photo").
- **Product turn:** an image sequence or 3D model turns a few degrees on scroll, scrubbed, never on a loop.

Rules: compositor-only properties (transform, opacity, clip-path), scroll-driven or played once, never looping. Under reduced motion the image sits still in its final state. Measure with `cli.mjs motion`.

**No ambient motion on dense or all-day screens.** Dashboards, tools, settings and phone app screens never loop: no tickers, marquees, pulsing dots or drifting backgrounds (`ambient-loop`, lint and critic). Spinners and progress indicators while something loads are fine.

## Works everywhere or not at all

In blind round 4 a landing page's idea, a kite carried through the page by scroll, was liked, and the page still didn't ship: the kite "works on very few parts, the rest of the time looks off". It hung across section seams, ran through text on the phone, and floated unanchored in empty space between scenes. Half-working motion is worse than none.

- **A smaller idea done perfectly beats a big idea done in places.** If the carried object can't be placed well in every section, carry it through three sections that are built for it, and let it land and stop.
- **Plan every frame.** For each section, write where the moving element sits, what it's anchored to (a line of type, the edge of a picture, a horizon) and what it does at 1440 and at 390. A section with no answer gets no motion.
- **Cut where it can't work,** above all on the phone. Swap a scrubbed scene for a still at its best frame rather than shrink it until it collides.
- **Check it with the scroll gate:** `cli.mjs scroll <url>` samples the whole scroll range at 1440, 1024 and 390, writes a contact sheet per size, and fails blank frames, reveals that never fire, layers that run through text, hang across seams, get cut or collapse, and motion that works in some sections and looks off in others (`half-working-motion`, slop-list.md). Then open the sheets and look at every frame: the gate can't tell an unanchored object in empty space from a placed one.
- **3D and sound** follow [three-d.md](three-d.md): real-looking or not the hero.
- **Hidden start and resize.** Every canvas and every layout script sizes from its box and follows it: a `ResizeObserver` on the canvas (or its container) sets the drawing buffer to box × devicePixelRatio, updates the camera aspect and redraws; set-up waits until the box has a size; the animation loop starts on first visibility, not only at load. Round 7's WebGL flock measured the window once while hidden at 0×0 and stayed blank for the rater: scored 1, "b is broken". `cli.mjs mount <url>` is a hard gate on any page with a canvas, WebGL or a scripted layout.

## Small-step tuning

When the person says "a little faster" or "a little more time":

- Change one parameter (duration *or* delay *or* curve), by about 15–25%.
- Keep the previous value in a comment or the project lessons so it can come back.
- Change only the animation they named.

## Platform physics

When replicating an operating system or a product that itself uses springs (a dock, a sheet, rubber-band scroll), match its physics instead of the calm table. Declare it in the project layer (`motion: showcase` or a lesson) so the gates don't flag it.

## Reduced motion

Under `prefers-reduced-motion: reduce`, keep the fades and remove transform, filter and clip-path movement. The motion CLI's `--reduced` flag checks this.

## Smoothness

The motion gate fails on more than about one dropped frame per second of animation, or a 95th-percentile frame time over 20ms. Fixes, in order: animate compositor-friendly properties (opacity, transform); move work off the main thread during the animation; avoid layout reads in animation frames; drop blur and large backdrop-filters.
