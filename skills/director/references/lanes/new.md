# Lane: New

A new page, feature, app, opening, deck or figure. The full flow. The goal: the first concepts the person sees are already at the bar.

## 0. Load

Context output. If there is no `.design/`, run `cli.mjs project init` (with `--brand` when a brand applies). Give the time estimate in one line.

## 1. Brief

Ask only what the profile and the project can't answer, and only what would change the design. One message, at most three questions, using the structured question tool when available. Typical gaps:
- What is it, and who looks at it (role)?
- What should they do or feel? What does success look like?
- What must not change, and what would make a polished result feel wrong?

Write the answers into `.design/project.md` (body), with the surface mode (Persuade, Operate, Read, Experience).

**Name the core task** in the brief: the one thing a person comes to do, as a verb and an outcome ("book two nights at a lighthouse"), and sketch it as a flow of 3–5 steps with one primary action each ([core-task.md](../core-task.md)). Pages with no task (a poster, an opening) say so in one line.

**Style from the brief.** Before any dial, reference or concept, write the `## Direction` block into `.design/project.md` ([style.md](../style.md)): the brief read (AUDIENCE, SUBJECT, MOOD, MEDIUM, ASSETS), the picks (GROUND light/mid/dark with its reason, COLOUR, TYPE, DENSITY, IMAGERY, MOTION, TOOLS) and one WHY line naming what in this prompt the picks answer. Run `cli.mjs direction --project <root> --brief "<the person's words>"`; it must pass. Dark, the two-tone headline, giant caps and an orange accent are toolbox items, picked only with a reason from this brief, never by habit. If the person pinned a style, it wins; record it as the pick.

If Superpowers is installed, `superpowers:brainstorming` shapes this step (its questions fold into the one message above; a clear brief gets none) and, for multi-screen builds, `superpowers:writing-plans` turns the contract into a short build plan before §6.

## 2. Dials

Show the seven dials pre-set from the context output and the Direction (the colour dial follows GROUND and COLOUR; `dark-stage` only when GROUND is dark) as a `dials` deck on the board ([dials.md](../dials.md), [board.md](../board.md)). Each option card is a tiny rendered version of the screen: real swatches, real type, a frame of the motion level. Only ask the dials where the profile has no strong default for this kind of surface. The person changes what differs or says go. Save changed dials to the project layer.

In lean mode, skip the board: state the dials in one line and let the person correct them.

## 3. References (Scout, inline in phase 1)

Gather about 10 references that span a real range. Sources, in order:
1. The profile's own `refs.jsonl` (♥ and 4–5 scores), filtered to this kind of surface.
2. Mobbin (`search_screens`, `search_flows`, `search_sections`) when the Mobbin MCP is connected.
3. Live sites and products via the browser tools or web search: the competitors and the best-in-class outside the category.
4. For mood, light, colour and composition: **ShotDeck** (shotdeck.com, film stills, searchable by colour, lighting and shot type) and **Cosmos** (cosmos.so, curated visual moodboards). Use them for the feeling of an image or a palette, not as page layouts; a film still that fixes the light of a hero photograph is a valid reference.

For each, take a screenshot (`cli.mjs render <url> --widths 1440 --themes light --zoom "" --out .design/board/<round>/refs/<id>`) and write one `why` line naming a specific quality. Build a `refs` deck with `"layer": "personal"` (or the brand) and serve it. The person rates; ♥/✕ write into the profile.

Skip this step only when the person says so, or when the project already has a rated reference round for this surface. Either way, `cli.mjs bar <type> --project <root> --ground <the Direction's ground>` lists the bar for this kind of artifact (the person's own typed references first, then the top tier, then the public library, [bar/README.md](../bar/README.md)); put two or three of its references on the deck next to the category ones, so the person rates against the best, not only the competitors. Save the rated deck with `"type"` so ♥ references feed the bar next time.

## 3a. Skeleton first (landing and editorial pages)

A **brand or product landing page** and an **editorial or portfolio page** (`progress start --lane new --type <type>`: landing, product, brand / editorial, portfolio, story) are not assembled section by section. They **start from the best-fitting rated whole-page skeleton** and adapt it to the brand (owner direction, 2026-12-05: round 10 came back at 2–4, so narrow and deep):
- `cli.mjs patterns pick --skeleton --brief "<request>" --type <type>` lists the rated skeletons of that kind (rated 5, or kept at 4), best fit first. Read the top two (`patterns show <name>`), pick the one whose structure carries the brief, record it: `cli.mjs skeleton start --from <skeleton>` (`--none "<why>"` only when the library has no skeleton of that kind; the command refuses it otherwise).
- Copy its demo, `pattern.css` and `pattern.js` and adapt: the brand's type, palette from its own pictures, its copy, a real picture in every slot, the brief's core move in the skeleton's move section (§4b `--from <skeleton>` or a move pattern). Keep its sections, proportions, spacing and motion mechanics.
- **Every section comes from rated stock** (the skeleton's own, or a rated section pattern: `patterns pick --section "<what it does>"`) **or is judged 5+ before hand-over**. A section the skeleton lacks is taken from stock first; built new only when no stock section fits.
- **Done rule** (§7d): the page passes only when its weakest stretch scores **5+ at 1440, 1024 and 390** on a fresh-context judge. The plan is 60 minutes ([time.md](../time.md)): more time where it buys quality, real minutes reported.

## 3b. Patterns (composition first)

Right after the Direction, the specialist reads [principles.md](../../../screens/patterns/principles.md) (always, pattern or not) and picks the page's patterns ([compose.md](../compose.md)); when none fits, the move is invented from the principles, never a generic layout: `cli.mjs patterns pick --brief "<request>" --type <type>`, then 2–4 that serve the subject, each with a one-line reason (none when none fits; product UI and phone apps only the quiet patterns (`contract.layout.productUi`; `patterns pick` names them), or none). The concepts and the build start from them: one first-screen owner, one or two signature motions, the joining sections to the same bar, never the demo look. They go on the contract's **Patterns** line. Time: inside the direction step, done by minute 7 ([time.md](../time.md)); read only the kept patterns' Compose sections. Adapting them is the build, which composing makes shorter, not longer.

## 3c. Imagery secured before the build

Before any page code, every picture the page needs is on disk: **a real photograph, a 3D render, or a close real CC0 object per variant** (each glaze, each colour, each size its own picture; `cli.mjs assets search`, [imagery.md](../imagery.md)). **Never recolour one stock image per variant**: `cli.mjs imagery` fails `recolored-variant` when two images are one picture under another tint (compose proof, 2026-12-05: a re-tinted stock cone sank the product page to 3). When no real picture exists for each variant, **change the direction** before the build: illustration or painted material, a type-led page, a 3D render of the object, or one real photo plus honest swatches. Time: inside the direction step.

## 4. Concepts

Brief the **screens** agent (and **motion** for openings and signature motion) with the context, the brief, the dials and the rated references (winners and losers, with notes). The agent follows its new-work playbook:
- 8–10 directions internally, category-generic ones cut.
- **3 truly different concepts at the creativity dial, plus 1 wild card one level higher** (lean: 2). Unless the person pinned a style, they span at least two grounds or two type systems: one concept builds the Direction as written, another reads the same brief another way (style.md, "Style range"). Three dark grotesk pages with different layouts are one concept.
- Each concept recombines traits from several ♥ references in the product's own material; none closely copies one.
- Each is an HTML mockup of the first viewport, inside the real product chrome when one exists, with real content and real imagery ([imagery.md](../imagery.md)).
- Each names the bar reference it reaches for and its ownable move in its `why`.

Before showing, run lint and render on the mockups; fix what fails. Then a `concepts` deck on the board. The person rates 1–5 and may mix picks.

**Best of 3, judged** (when nobody is there to pick, unattended, lean or eval runs, **and the brief is open**: it names no core move, scene or look; otherwise as the order on the deck). An open brief builds **3 distinct directions** in parallel, each a quick **first screen only** (real type, real photos or the real 3D object, the opening motion running; no proof), and a fast pick judge looks at their 1440 and 390 opening frames. A **closed brief** (the request names its core move or look, like every round-9 case) builds one direction and its **signature move first** (§4b), then the page. For the open brief, a fresh blind `judge` in **pick mode** scores each direction's first screen, motion and material and `critic-bar` scores each against the Bar; record it: `cli.mjs polish first --candidates a.html,b.html,c.html --scores <judge> --motion <judge motion> --material <judge material> --bar <critic-bar>` (a direction counts as the lowest of its score, motion + 1 and material + 1). The best total is built. The Director may override with a reason in one line (`--pick b.html --reason "…"`), for example when the top scorer is the safe stock layout and the second carries the brief; the reason goes in the hand-over.

## 4b. Signature move first, from the library

The core move the brief names (the route and the light through the day, the glaze changing on the cup, the watch coming apart) is built **first, as a standalone demo** on the real material, before the page: one HTML file that does only the move at full size.

- **Start from the library.** `cli.mjs patterns pick --move "<the move>" --type <type>` lists every pattern that can carry a move: rated 5 (by the rater, or by a judge with the gates passing) or kept at 4, best fit first, new patterns included as soon as they are in the library. Take the one whose mechanics carry this move and adapt it: copy its demo, `pattern.css` and `pattern.js`, then the brand's pictures, type, copy and timing, the brief's own beats; keep what makes it work. Record it: `cli.mjs move start --name <slug> --what "<the move>" --from <pattern>`. Build from scratch only when no pattern can carry the move: `--scratch "<why none fits>"`, with the library's `principles.md` (each pattern's "why it works") and the same box; at 5 it is offered to the library.
- **A parallel move builder from minute 2.** Whenever the move needs real work (more than re-skinning a pattern), a sub-agent starts it at minute 2, alongside the direction and the imagery, from the move line of the request, the picked source pattern and the first real pictures; the Director joins the move to the page when the direction is set. The move is never the last thing started.
- **Judged alone, by a fresh judge.** A fresh-context `judge` in **Move mode** ([agents/judge.md](../../../../agents/judge.md)) scores it alone on the pattern anchors (hard rule 6: "fine tuning needed" is **5**); its brief holds the demo, the request and the move only (`cli.mjs judge-brief --mode move ...`). Record each try: `cli.mjs move record --file <demo> --score <n> --flaws "a|b|c"` (add `--cheap "<what>"` when the judge named cheap core material in `cheapCore`: it caps the move at 2). Under 5, iterate **on the move only**, never on the page; from a pattern, adapt it rather than rebuild it, and the same top flaw twice means go back to how the pattern does it and adapt less.
- Time box: **12 minutes** ([time.md](../time.md)). At 5 the demo goes onto the page as it is (adapting the brand, never what made it work); a move built from scratch, or one that became a new move rather than a re-skin, is offered to the library: `cli.mjs patterns offer <demo> --name <slug> --score <n> --out .design/offered` (a judge 5 is admitted; the rater spot-checks a sample). Out of time under 5: from a pattern, fall back to it adapted plainly; otherwise put the best try on the page, record `progress override --gate move` with the reason, and hand over with its score first.

Why: the library's patterns reach 4–5 because each got focused work on one move judged alone. Built in passing, the page's own move stayed at 3 (compose proof, 2026-12-05). Built from nothing even inside the box, it reached 4 and 2→3 (proof v2). An open brief runs §4b on the picked direction's move.

## 5. Contract

Write `.design/contract.md` ([contract.md](../contract.md)): the **Core task** (one line, plus its 3–5 step flow, saved as `.design/flow.json` for the flow gate), the **Bar** section (the picked concept's references, borrowed moves and ownable move, from the specialist), then every agreed colour, type decision, motion, element, copy line and pick, each with its value and source. Show it to the person in a short list; their go is the approval.

## 6. Build

Brief **screens** (and **motion**) with the contract (including its Bar section), the picked concept, the artifact type, the context, the output dial and the gates. Default output is a clickable local prototype.

## 7. Gates

The passes on the final build ([gates.md](../gates.md), "Order"), hard ones first. `cli.mjs gates <page> --lane new --type <type> --record` runs the CLI ones at once (Chrome gates in parallel, mount and the opening alone after them; logs in `.design/gates/`) and records them; open the sheets it leaves:
1. **Hard:** flow on the core task (`cli.mjs flow <url> --steps .design/flow.json --app --width 390` on phone apps; at 390 and 1440 elsewhere; never overridden), `cli.mjs mount <url> --motion` (comes up in a hidden frame, follows a resize, moves within 2 s), `cli.mjs scroll <url>` when anything moves on scroll (open the contact sheets at 1440, 1024 and 390: every reveal fires, the moving idea reads in every frame or is cut from it), `cli.mjs imagery <url>` on any page with photos, `cli.mjs patterns gate <page> --type <type>` on a page that composes patterns (`pattern-unadapted` and the compose check: budgets, duplicate ids, libraries once, one Lenis).
2. **Check:** `cli.mjs first-screen <url> --type <type>` (open the 1440 and 390 shots: a site's first screen is one committed idea, never the slide template; an app's says what it is for and what to tap first), `cli.mjs density <url> --type <type>`, `cli.mjs finish <url>` plus the by-eye pass (type, measure, leading, rag, two or three micro-animations), `cli.mjs style` and `cli.mjs palette`. Each finding fixed or overridden in writing.
3. **Advisory:** `scenes`, `signature`, `motion --opening`, and on product and data screens the quiet pass ([restraint.md](../restraint.md)). On showcase and story pages, **don't cut toward plain**: every section to the end of the page keeps its own picture, motion or idea.

Then all gates ([gates.md](../gates.md)): self-review against the top reference, lint, render, motion for every animation that matters (and `--reduced`), then the **bar check** on the final build: `critic-bar` against two of the Bar references; a fail buys **a craft loop** (the craft brief back to the specialist, CLI gates again, `critic-bar` once more; a second only when the remaining gap is concrete; gates.md, "Bar check and craft loop"). Any change after a bar verdict means `critic-bar` runs again before hand-over, and `cli.mjs progress verify --files <build files>` passes before hand-over. Then **critic-slop**, **critic-motion**, **critic-break** and **critic-contract** in parallel (plus **critic-core-task** on a phone app and **critic-tone** when the Direction has a TONE line or a tone spec), on the **final build only** (concept mockups get lint and render, nothing more). Give the critics this round's render and motion folders. Failures go back to the specialist; at most 2 fix loops (the craft loop doesn't count against them). Unless the person asked for "thorough", one combined critic instead of the panel, run alongside the self-judge ([time.md](../time.md)).

## 7b. Polish loop (judge-driven)

After the gates pass, a **fresh-context** blind `judge` in solo mode scores the **full page** (the three sizes, scrolled to the end, the core task walked) and names its top three flaws; record it: `cli.mjs polish record --file <page> --score <n> --flaws "first|second|third" --hard-fail <failing hard gates, or none>` (and `--cheap "<cheapCore>"` when the judge named cheap core material: a primitive or plastic 3D model, clipart, an icon grid, faked or recoloured photos caps the page at 2 in code, however big the idea; replace that material before anything else). A snapshot that fails a hard gate (flow, mount, scroll, render basics, imagery) is never handed over; on equal scores the newest passing snapshot is the best, so a loop that fixed named defects without moving the score still wins. While the score is under **5** and `progress time` is on track: **one loop by default** (about 5 minutes); a second only when the first raised the score. A loop that leaves the score where it was ends polishing (`flat-score`: hand over the best snapshot with its three flaws):
- The loop fixes **exactly those three flaws**, execution over new ideas: a better photo, a finished section, motion that runs all the way, spacing on the phone. No new sections, no new concept. **Look below the fold**: the rater scrolls to the end, and faded, unfinished lower sections cost as much as a weak hero.
- Re-run the CLI gates the change touches, then a fresh judge, then `polish record`. **A score that fell fails** (`score-fell`): restore the best (`polish restore`) and try a different fix. The same top flaw twice means change method (replace the photo, rebuild the section, cut it), not another tweak.
- **Every judge in the job is fresh-context**, like the final judge: spawned with no history, its brief holds only the page path, the request and the core task (`cli.mjs judge-brief --mode solo --page <page> --request "..." --task "..." --out <dir outside the build>`), never the REPORT, PROGRESS, `.design/`, the move tries, earlier scores or what the loop changed. Proof v2: the builder's own judge scored the editorial page 4, a fresh judge 3. A new loop spawns a new judge, never the same one again.
- Stop at 5, at a flat score or when the budget runs out. **Never hand over a version whose score fell**: `cli.mjs polish verify --file <page>` must pass. Hand over honestly with the judge's score and its three biggest flaws, and the minutes the page took (`polish show`).

## 7c. Joins pass

With the first self-judge (in parallel), a second fresh-context `judge` in **Joins mode** (`cli.mjs judge-brief --mode joins ...`) scores **every stretch below the first screen on its own** (the sections between and below the patterns: the intro band, the list, the shop, the timetable, the specs, the footer) from the 1440 and 390 sheets; record it: `cli.mjs joins record --file <page> --stretch "timetable=3: a stock table under a dark band" --stretch ...`. A stretch under **4** fails (`joins` gate): the page scores at most one above its weakest stretch, so a stock-template section caps the page however good the hero is. Rebuild it from a library section pattern (`cli.mjs patterns pick --section "<what the stretch does>"`), adapted to the page's own material and type, or cut it, inside the polish loop (it counts as one of the loop's three flaws), then record the joins again. A stretch under **3** is never overridden (`progress override` refuses it): rebuilt from a section pattern, or cut. `progress verify` needs a joins result.

## 7d. Stretches: the done rule (landing and editorial pages)

After the gates, a fresh-context `judge` in **Stretches mode** (`cli.mjs judge-brief --mode stretches --page <page> --request "..." --task "..." --out <dir outside the build>`) scores **every stretch, the first screen included, at 1440, 1024 and 390 separately**. Record it: `cli.mjs stretches record --file <page> --stretch "hero (skeleton-x)=5/5/4: the phone crop cuts the object" --stretch ...` (the source in brackets: the skeleton, the section pattern, or `own`). It replaces the joins pass on these pages.
- **The page passes only when every stretch is 5+ at every size.** `progress verify` fails `stretch-under-5` until then, and a polish stop does not soften it.
- **A stretch under 5 is rebuilt from stock, never overridden** (`progress override` refuses it): the skeleton's own version of that section done properly, or another rated section (`patterns pick --section`), adapted to the brand; or cut. Then a **new** fresh judge scores the stretches again. Rebuild loops run while `progress time` allows (the plan has two); a rebuilt stretch that scores lower is restored.
- Out of time: hand over as **not passing**, the per-stretch scores first (name, 1440/1024/390, flaw), and the real minutes.

## 8. Hand over

SKILL.md §8. Then learn: save what the person liked about the result, in their words.

## Special surfaces

- **Openings:** run at creativity 4 and showcase energy by default (motion-standard.md, "Openings"). Lead with a content or language moment (typing, statement cuts, an identity fill) built from the product's own material: 2–4 beats, one confident hero beat, about 2–3s, once per session, `data-motion="opening"`. Show the concepts as flipbooks on the board. Before showing, each concept must pass the memory test ("what would someone describe an hour later?"); "catchy" is the bar, calm is not.
- **Email:** the build follows [email.md](../email.md) (tables, inline CSS, 600px, bulletproof buttons, dark mode, images-off, Outlook) and aims at [bar/email.md](../bar/email.md). Render it at 390 and 600–1440; the bar check runs as usual.
- **Imagery:** every surface that needs pictures follows [imagery.md](../imagery.md): the person's assets first, then real photographs (the host's search tools, `cli.mjs assets search` for CC0 photos with no key, licensed stock), then art-directed generated imagery, never clip-art. Write the SHOTS list from the Direction, pick on the contact sheet by eye, mark each subject with `data-focus`. 3D starts from real CC0 models, HDRIs and textures (`assets search --kind model|hdri|texture`, [three-d.md](../three-d.md)); motion uses the pinned libraries ([libraries.md](../libraries.md)).
- **Decks, Figma, figures, imagery:** same flow, but the specialist work routes per [upstream.md](../upstream.md), "Phase-2 routes".
