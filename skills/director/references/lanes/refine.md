# Lane: Refine

Make an existing screen better while keeping its identity. The person should recognise it, and like it more.

## Steps

1. **Load and look.** Context output, the project's contract, and a render of the current state:
   `cli.mjs render <url> --out .design/board/<round>/before`
2. **Quick critique** (in this thread, 5–8 lines): what already works (keep it), and the 3 biggest gaps against base taste, density and the top reference. Name each gap concretely ("9 modules on the home screen; budget is 4", "cards carry three tints").
3. **Restate the goal** in one line, in the person's terms. Keep the project's style: a refine follows its Direction ([style.md](../style.md)) and never drifts it toward a dark ground or two-tone headlines it didn't choose. If the person asks for a different feel ("brighter", "warmer", "less dark"), update the Direction first (`cli.mjs direction`). When the brief mixes registers ("serious but playful", "premium and cute"), write the TONE line before any option: which register leads, which is the accent, and where each shows ([style.md](../style.md), "Tone"). Rank the brief's tone words: the one that serves the core task (usually the serious one: easy to navigate, trustworthy) leads; the rest become placed accents.
3c. **Remove the AI patterns, don't tidy them** (round 7: both vet Refines scored 2, "typical ai patterns can be detected"). Go down [ai-patterns.md](../ai-patterns.md) on the before page and list every pattern it has. The refine removes each one and replaces it with a decision from the brand (a real photo of the practice, a colour the brand owns, a layout from what the business does), never with a cleaner version of the same pattern. The hand-over lists which patterns were removed. A Refine that still shows two or more patterns is a 2 on the rater's scale, however tidy.
3b. **Re-derive, don't tidy.** A Refine of a weak page re-derives layout, type and imagery from the brand: what the business is, sells and looks like in real life. It keeps the content and the identity, not the old grid. Keep the sections that work; rebuild the rest from the brand's one strong idea. Same gates as New: critic-bar and the finish pass.
3a. **Quiet pass first** for "less sloppy", "cleaner", "calmer", "less busy" or any page over its density budget (`cli.mjs density <url> --type <type>`): the quiet pass ([restraint.md](../restraint.md)) is the core of the refine, then the one move goes back in. If the before page is below the bar (generic, placeholder-like, or `critic-bar` would fail it), say so here: the refine must lift it, not nudge it.
4. **Options.** Brief the **screens** agent (and **motion** if motion is in scope) to make 2–3 options. **Each option changes one axis**, for example:
   - A: density (cut to the budget, details behind a click)
   - B: hierarchy (one hero fact, the rest quieter)
   - C: one meaningful character detail
   Each option is a clickable HTML mockup inside the real product chrome, with real content. The quiet option must be excellent; one option may be bolder.
5. **Board.** Write a `concepts` deck (`.design/board/<round>/deck.json`), serve it, and let the person rate. Read the results.
6. **Learn.** Save what won and why (`cli.mjs learn`), and say it in one line.
7. **Contract.** Add the picked changes as contract lines, with values and the round as source.
8. **Build.** Brief **screens** to apply the pick to the real code (output dial: usually `prototype`, or `production` if the project is code). Include the contract, the artifact type and the gate list; screens writes the contract's **Bar** section (2–3 references from `cli.mjs bar <type>`, the moves to borrow, the ownable move) before building ([bar/README.md](../bar/README.md)). **Pattern library first:** where the before page's transitions, scroll scenes, 3D or micro-motion are weak, `cli.mjs patterns pick --brief "<request>" --type <type>` names the proven blocks that fit; screens adapts 1–3 into the page's own type, colours and content, never the demo look (`cli.mjs patterns check <after page>` fails `pattern-unadapted`).
9. **Gates.** First the quiet pass, the flow gate when the screen has a core task ([core-task.md](../core-task.md); hard on phone apps), `cli.mjs density`, and the finish pass ([finish.md](../finish.md)). When the before page was below the bar, `cli.mjs change <before> <after> --weak` must pass (a page that barely changed has not been lifted). Every Refine runs `cli.mjs change <before url> <after url> --structure`: `reskin` (60% or more of the old section skeleton kept in order) or `reskin-cards` (the old card sections kept) means the layout wasn't re-derived; rebuild, or override with a written reason when keeping the order is the brief. `cli.mjs finish` is a hard gate here as in New. `cli.mjs first-screen <after url> --type <type>` checks the opening (`dated-slide` on sites, purpose on apps; [first-screen.md](../first-screen.md)). **Finish pass, zoomed:** before the bar check, open the 1440 and 390 shots at 200% (`cli.mjs render <url> --zoom 2`) and walk the page section by section: spacing, edges, radii, type steps, stroke weights on the actual ground, and which tone each section reads as. A Refine is judged on the details the before page got wrong. Then `critic-tone` (agents/critic-tone.md) checks every section against the TONE line and, for hand-made work, the tone spec; any `tone-drift` is fixed before the bar. Then all of them ([gates.md](../gates.md)): lint, render, motion if anything animates, then the **bar check** (`critic-bar` with the before-screenshots and two Bar references; a fail buys a craft loop, separate from fix loops, and a second only when the gap is concrete; re-run the bar after every change), then **one combined critic** (gates.md, "Combined critic") with the before-screenshots, the quality words and this round's gate folders. At most 2 fix loops. The full panel only if the person asked for thorough.
10. **Hand over** (SKILL.md §8) after `cli.mjs progress verify --files <build files>` passes.

## Worked example: a sloppy shop page

Blind round 4 asked to make a small shop's sloppy homepage "less sloppy". The before was a template: a hero, a row of rounded 50/50 image-and-text cards, a testimonial strip, a footer. Both builds tidied it: same sections in the same order, softer shadows, a new font, tidier cards. Both were rated weak ("cheap", "generic", "layout"). The only part singled out as good was a full-bleed photograph of the shop's front at the bottom. `change --structure` now fails both as `reskin` (three or four of four middle sections kept).

What the refine should have done: start from the shop itself (the painted door and the arch of its front were the one strong idea and went in only as a small motif), make that photograph the opening, full bleed and art-directed, replace the card row with one editorial sequence of large pictures and short text, cut the testimonial strip to one line set large, and give it the same critic-bar and finish pass as a New page. Keep the shop's name, products, words and colour; change the composition.

## Worked example: serious and cute, with no lead

Blind round 5 refined a "cheap-looking" dog-grooming site whose brief asked for "a good mix of serious, playful/cute but still easy to navigate". The build re-derived the layout (it beat the baseline, a first for a Refine): a saturated pink bar with the shop's name in a soft, bouncy display serif across the full width, a close-up photograph of a dog in hair bows, then a plain sans for the body. The rater: "on the way but still not there… sloppy, major style issues". The Direction had no TONE line, so nothing said which register leads or where the cute belongs; the soft display face and the loud bar carried the cute register into the frame and every heading, while the details stayed generic.

What the refine should have done: TONE "lead serious — navigation, booking, prices, opening hours, body type; accents cute — the dog photographs and a few drawn marks around them, the empty states, one hover". The booking path, the price list and the navigation in one calm face, straight edges and plain words; the cuteness in the pictures and one or two small moments. Then the zoomed finish pass and `critic-tone` before the bar.

## Special surfaces

- **Email:** follow [email.md](../email.md); the bar is [bar/email.md](../bar/email.md).
- **Imagery:** a refine that adds pictures follows [imagery.md](../imagery.md). A page with no imagery where its bar references all lead with pictures is a gap worth naming in the quick critique.

## Shortcuts

- If the person already named the direction ("make it calmer", "less information"), skip the options and go to step 7 with that direction as the pick; the gates still run.
- If the dials and contract are settled and the person asks for "polish", go straight to building with the polish playbook (`screens polish`).
