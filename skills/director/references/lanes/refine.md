# Lane: Refine

Make an existing screen better while keeping its identity. The person should recognise it, and like it more.

## Steps

1. **Load and look.** Context output, the project's contract, and a render of the current state:
   `cli.mjs render <url> --out .design/board/<round>/before`
2. **Quick critique** (in this thread, 5–8 lines): what already works (keep it), and the 3 biggest gaps against base taste, density and the top reference. Name each gap concretely ("9 modules on the home screen; budget is 4", "cards carry three tints").
3. **Restate the goal** in one line, in the person's terms. Keep the project's style: a refine follows its Direction ([style.md](../style.md)) and never drifts it toward a dark ground or two-tone headlines it didn't choose. If the person asks for a different feel ("brighter", "warmer", "less dark"), update the Direction first (`cli.mjs direction`).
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
8. **Build.** Brief **screens** to apply the pick to the real code (output dial: usually `prototype`, or `production` if the project is code). Include the contract, the artifact type and the gate list; screens writes the contract's **Bar** section (2–3 references from `cli.mjs bar <type>`, the moves to borrow, the ownable move) before building ([bar/README.md](../bar/README.md)).
9. **Gates.** First the quiet pass, the flow gate when the screen has a core task ([core-task.md](../core-task.md); hard on phone apps), `cli.mjs density`, and the finish pass ([finish.md](../finish.md)). When the before page was below the bar, `cli.mjs change <before> <after> --weak` must pass (a page that barely changed has not been lifted). Every Refine runs `cli.mjs change <before url> <after url> --structure`: `reskin` (60% or more of the old section skeleton kept in order) or `reskin-cards` (the old card sections kept) means the layout wasn't re-derived; rebuild, or override with a written reason when keeping the order is the brief. `cli.mjs finish` is a hard gate here as in New. Then all of them ([gates.md](../gates.md)): lint, render, motion if anything animates, then the **bar check** (`critic-bar` with the before-screenshots and two Bar references; a fail buys a craft loop, separate from fix loops, and a second only when the gap is concrete; re-run the bar after every change), then **one combined critic** (gates.md, "Combined critic") with the before-screenshots, the quality words and this round's gate folders. At most 2 fix loops. The full panel only if the person asked for thorough.
10. **Hand over** (SKILL.md §8) after `cli.mjs progress verify --files <build files>` passes.

## Worked example: a sloppy shop page

Blind round 4 asked to make a small shop's sloppy homepage "less sloppy". The before was a template: a hero, a row of rounded 50/50 image-and-text cards, a testimonial strip, a footer. Both builds tidied it: same sections in the same order, softer shadows, a new font, tidier cards. Both were rated weak ("cheap", "generic", "layout"). The only part singled out as good was a full-bleed photograph of the shop's front at the bottom. `change --structure` now fails both as `reskin` (three or four of four middle sections kept).

What the refine should have done: start from the shop itself (the painted door and the arch of its front were the one strong idea and went in only as a small motif), make that photograph the opening, full bleed and art-directed, replace the card row with one editorial sequence of large pictures and short text, cut the testimonial strip to one line set large, and give it the same critic-bar and finish pass as a New page. Keep the shop's name, products, words and colour; change the composition.

## Special surfaces

- **Email:** follow [email.md](../email.md); the bar is [bar/email.md](../bar/email.md).
- **Imagery:** a refine that adds pictures follows [imagery.md](../imagery.md). A page with no imagery where its bar references all lead with pictures is a gap worth naming in the quick critique.

## Shortcuts

- If the person already named the direction ("make it calmer", "less information"), skip the options and go to step 7 with that direction as the pick; the gates still run.
- If the dials and contract are settled and the person asks for "polish", go straight to building with the polish playbook (`screens polish`).
