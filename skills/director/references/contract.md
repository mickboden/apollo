# Contract

The contract is the list of everything agreed. It is written before the build, kept up to date during it, and ticked line by line at hand-over by `critic-contract`. It is the cure for the most painful kind of correction: "where is the animation we agreed on?"

## Where

`.design/contract.md` in the project. One contract per project; a new round adds a dated section rather than rewriting history.

## Template

```markdown
# Contract

## Round 2026-11-20 · Home redesign

### Bar
- References: Linear <https://linear.app/>, Things 3 <https://culturedcode.com/things/> (dashboard bar, picked by screens)
- [ ] Borrow from Linear: the app rebuilt in HTML at full width instead of a framed screenshot
- [ ] Borrow from Things 3: one quiet colour per list, everything else monochrome
- [ ] Patterns: panel-stack (skills/screens/patterns/), picked for the week-by-week story; adapted: the product's own type, colours from the team photo, its own copy, pin shortened to two panels; `cli.mjs patterns check` and `cli.mjs patterns compose --page` pass
- [ ] Ownable move: the team colour fills the logo tile on open, and that colour marks today's row all page long

### Style
- [ ] Direction: light ground (a planning tool used in daylight offices), product-UI neutral + team colour; two-tone and dark stage not used (from brief; `cli.mjs direction` passes)

### Colours
- [ ] Ground: #F4F4F5 light / #131517 dark (from dials round)
- [ ] Team colour on the logo tile, identical in both themes (from concept C pick)

### Type
- [ ] Greeting 88px in one tone, the display face from the Direction (from concept pick)

### Motion
- [ ] Opening: tile fills from the bottom in the team colour, ~280ms, once per session (from opening round)
- [ ] Card hover: 150ms background colour only

### Elements
- [ ] Exactly 4 modules: Today, People, Docs, Events (from density round)

### Copy
- [ ] Greeting reads "Good morning, <first name>." (from brief)

### Picks
- [ ] Concept C, with the week line from concept A (from concept rating)

### Out of scope
- Search (agreed to leave for later on 2026-11-20)

### Overrides
- render · `.cta × .nav overlap at 390` · the nav is fixed and the page pads 88px for it; the capture is mid-scroll (Director, round 2026-11-20)
```

## Rules

1. **Every line has an agreed value and a source** (which round, which pick, which message). Vague lines ("make it nice") are not contract lines.
2. **Nothing agreed is dropped.** If something cannot be built now, it moves to "Out of scope" *with the person's agreement*, never silently.
3. **Changes update the contract.** When the person changes their mind, edit the line and note the new source.
4. **Hand-over ticks every line** with evidence: a screenshot, a flipbook, a file and line. A missing line is reported first in the hand-over, in plain words.
5. **Agreed colours hold in every theme** unless the contract says otherwise.
6. **Overrides are written down.** Each gate finding the Director overrides gets one line under **Overrides**: the gate, the finding as reported, the reason, who and when. The same line goes into `cli.mjs progress override` and the hand-over. An override never covers something the person asked for (gates.md, "Overrides").
7. **The Bar section is written before the build** (New and Refine; Explore has no contract, so each direction's notes carry it) by the specialist: 2–3 references from `cli.mjs bar <type>` ([bar/README.md](bar/README.md)), one concrete move borrowed from each, and the one ownable move that belongs to this product. Borrowed moves are rebuilt in the product's own material, never copied. Tweak and Fix have no Bar section. The bar critic checks the build against these references (gates.md, "Bar check and craft loop").
8. **Earlier versions can come back.** When a liked version is replaced, keep it reachable (a file, a branch, a toggle) until the person lets it go.
9. **The ownable move is named** (New, Refine, Explore). The Bar section's ownable-move line names the element that carries it: the move itself (the plan, the stage, the porthole), not a caption beside it. No `data-signature` mark is required (the round-3..8 prune dropped it: the rater never sees it and judged copies had to strip it).
10. **Patterns are named before the build** (New and Refine; [compose.md](compose.md)). The Bar section's **Patterns** line lists the 2–4 library patterns the page composes (or "none" with a reason), each with why it serves the subject and what was adapted (type, palette, imagery, copy, proportions, motion timing). The demo look never ships: `cli.mjs patterns gate <page>` (`pattern-unadapted` plus the page compose check) passes or carries a written override.
