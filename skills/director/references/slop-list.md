# Slop list

One list, one source: `scripts/lib/slop/rules.json`. The linter checks rules marked `lint` or `both` in source code; `critic-slop` checks rules marked `critic` or `both` on screenshots. A profile's `never:` list can raise any rule to a hard fail, and the brief can earn any rule back (except where the rule says otherwise).

### beige-ground

**Beige or warm-paper ground** · fail · checked by lint and critic

Why: Warm beige grounds are the most common AI-template tell and read as generic, not crafted. Warm paper is earned only when the brief brings it (a book, a printed archive, a hand-drawn line over photographs).

Instead: Pick the ground from the brief (style.md): white or a cool light grey, a mid colour field, a painted world, or dark when the subject earns it. Warmth, if wanted, comes from photography, illustration and colour, not from a tinted page.

### gradient-text

**Gradient text** · fail · checked by lint and critic

Why: Gradient-filled headlines are decoration; emphasis comes from size or weight.

Instead: Solid ink. Emphasis from size, weight, case or a second face. (The two-tone line is not a stand-in; it is a toolbox treatment the Direction has to earn, style.md.)

### side-stripe

**Coloured side stripe** · fail · checked by lint and critic

Why: A thick coloured border-left on cards or callouts is an unexplained decoration.

Instead: No stripe. If the item needs a category, use a small coloured mark or a word.

### overshoot-easing

**Overshoot or bounce easing** · fail · checked by lint and critic

Why: Bounce reads as cheap in working UI; the calm curve wins every time.

Instead: `cubic-bezier(.22,1,.36,1)` to enter, `cubic-bezier(.65,0,.35,1)` to move. Springs only for platform replicas or showcase.

### blur-motion

**Blur in motion** · fail · checked by lint and critic

Why: Blur and smear on transitions feel hectic and confusing, not premium.

Instead: An opacity crossfade or a hard cut. Blur only as a static material, never as movement in working UI.

### slide-swap

**Sliding content swap** · warn · checked by lint and critic

Why: Content that slides in during view changes shifts the picture; use a fade or a cut.

Instead: Fade or cut between views. Movement is reserved for showing where something went.

### transition-all

**transition: all** · warn · checked by lint

Why: Animates properties nobody chose, including layout; name the properties.

Instead: List the exact properties: `transition: background-color 150ms, transform 120ms`.

### outline-removed

**Focus outline removed** · warn · checked by lint

Why: Removing the outline without a visible replacement leaves keyboard users lost; it is also how rings end up clipped or square on rounded rows.

Instead: Keep a `:focus-visible` ring that follows the shape: `outline: 2px solid var(--accent); outline-offset: 2px` (the outline takes the element's border-radius). Inside `overflow: hidden` containers, use an inset ring (`outline-offset: -2px`) so it is not clipped. Hide it only for pointer focus with `:focus:not(:focus-visible)`.

### pulse-glow

**Pulsing, glowing or shimmering decoration** · fail · checked by lint and critic

Why: Glowing and running dots look like AI slop and pull attention for nothing.

Instead: A static dot, or a state shown once. If something is live, say so in words.

### pure-black-ink

**Pure black text** · warn · checked by lint

Why: Pure black on light grounds is harsh; use a near-black ink.

Instead: A near-black ink token (for example a very dark cool grey).

### hard-offset-shadow

**Hard offset shadow** · fail · checked by lint and critic

Why: Zero-blur block shadows are a costume unless the whole world is neobrutalist.

Instead: No shadow, or a soft real one: an offset with a generous blur and low opacity.

### eyebrow-label

**Eyebrow or kicker label** · fail · checked by lint and critic

Why: A small label above every heading is template filler; the heading carries itself.

Instead: Delete the label. The heading carries itself.

### filler-copy

**Filler marketing words** · fail · checked by lint and critic

Why: Words like 'seamless' and 'elevate' say nothing and mark text as AI-written.

Instead: One concrete fact. See copy.md.

### placeholder-data

**Placeholder data** · fail · checked by lint and critic

Why: Fake names and lorem ipsum make a design look unfinished; use real content.

Instead: Real content from the project, or realistic content written for it.

### emoji-icon

**Emoji as icon** · warn · checked by lint and critic

Why: Emoji standing in for an icon system look improvised; use one drawn icon set.

Instead: One drawn icon set with a single stroke weight.

### card-wash

**Tinted card washes** · fail · checked by critic

Why: Colour-washed cards were rejected every time; colour belongs on small meaningful marks.

Instead: White (or surface) cards on the neutral ground. Colour as a small meaningful mark: a tile, a dot, a word.

### vibe-layer

**Global vibe layer** · fail · checked by critic

Why: Gradients, tints, strips and glows applied everywhere replace character with decoration.

Instead: One small detail that means something (base-taste.md §3), applied where it carries information.

### accent-overload

**More accents than meanings** · fail · checked by critic

Why: Each colour must encode something; extra accents make the page loud and unclear.

Instead: One accent for action. Further colours only where each encodes a category, state or identity.

### dark-page-default

**Dark pages the brief did not ask for** · fail · checked by critic

Why: A near-black page with grey secondary text became the house look: the briefs differed, the ground did not. "Showcase" or "opening" alone does not earn dark; the subject, the medium or the scene has to.

Instead: The ground comes from the Direction (style.md), picked from this brief: light, mid or dark, with its reason. Dark when the subject lives in the dark (night, cinema, a club, the sky), the medium is a screen in a dark room, or the brand is dark; a real dark theme is a theme, not a stage. When cream and serif are spent, the answer is not automatically black: try white, a colour field or a painted world.

### serif-italic-display

**Half-italic serif headline as default voice** · fail · checked by critic

Why: The beige-plus-italic-serif header is the signature of template output.

Instead: The product's own type. If a display face is wanted, one confident face used once.

### display-everywhere

**Display type everywhere** · fail · checked by critic

Why: Big type works once, as the single hero move; repeated, it becomes decoration.

Instead: One hero line at display size; everything else on the compact UI scale.

### giant-uppercase

**Giant uppercase headings** · warn · checked by critic

Why: Shouting headings flatten hierarchy and feel dated.

Instead: Sentence case with negative tracking.

### orbit-diagram

**Orbit or solar-system diagram** · fail · checked by critic

Why: Circles orbiting a logo explain nothing; show the real system.

Instead: Show the real system: before and after, what it replaced in grey with lines into the new thing, real counts.

### sparkles

**Sparkles and stars** · fail · checked by critic

Why: Sparkle icons signal 'AI' instead of showing value.

Instead: Show what the AI actually does with a real example.

### colour-strips

**Decorative colour strips** · fail · checked by critic

Why: Thin colour strips on cards are decoration without meaning.

Instead: Nothing. Or a meaningful mark that encodes a real category.

### cursor-ring

**Custom cursor rings** · fail · checked by critic

Why: Cursor followers add motion nobody asked for.

Instead: The system cursor plus good hover states on the things that matter.

### decorative-tilt

**3D tilt as decoration** · fail · checked by critic

Why: Tilt-on-hover moves the picture without telling anything.

Instead: Flat and upright. Depth only for the one interactive hero object.

### shadow-everywhere

**Shadows on every card** · warn · checked by critic

Why: Flat by default; depth is reserved for the one interactive hero object.

Instead: Flat cards on a contrasting ground. A soft shadow only on floating layers (menus, sheets, a floating bar).

### rotated-badge

**Rotated badges and tags** · warn · checked by critic

Why: Tilted stickers read as costume; keep elements upright and flat.

Instead: An upright, flat label in the product's type.

### default-selectors

**Default-looking selectors, chips and badges** · fail · checked by critic

Why: Stock option pickers and badges look 'done fast'; give them the product's own form.

Instead: Controls drawn in the product's own form: its radii, its type, its states. Check them against the top reference.

### same-size-card-grid

**Same-size icon + heading + text card grid** · fail · checked by critic

Why: The lazy page structure; it says nothing about what matters most.

Instead: A composition with a clear first thing: one hero, then modules of different weight.

### hero-metric-template

**Hero-metric template** · warn · checked by critic

Why: Big number, small label, three supporting stats is a template, not a decision.

Instead: Lead with the one fact that matters to this viewer today, in a sentence if possible.

### process-meta

**Process talk in audience copy** · fail · checked by critic

Why: Rounds, labs, scores and 'we tested' belong to the team, not the audience.

Instead: Say the outcome. Keep the process in the project notes.

### inflated-claims

**Inflated or untrue claims** · fail · checked by critic

Why: Claims that aren't true or can't be shown break trust instantly.

Instead: Only claims you can show. Specific beats superlative.

### assistant-phrasing

**Generic assistant phrasing** · fail · checked by critic

Why: Stock AI sentences make copy sound machine-made; write like a person.

Instead: Rewrite like a person talking to a colleague. Run humanizer if installed.

### filler-subtitle

**Filler subtitles** · fail · checked by critic

Why: A subtitle that repeats the title in more words adds noise.

Instead: Delete it, or replace it with one concrete fact.

### icon-standin

**Icons standing in for the real thing** · fail · checked by critic

Why: Show the real product, screenshot or photo instead of a symbol for it.

Instead: A real screenshot, photo or logo of the actual thing.

### half-real-imagery

**Half-real imagery** · fail · checked by critic

Why: Realism must be fully convincing or clearly stylised; the middle looks cheap.

Instead: Go fully real (footage, photography, real physics) or clearly stylised (flat graphic). Never the uncanny middle.

### clip-art-illustration

**Clip-art illustration** · fail · checked by critic

Why: Generic vector scenes (flat people, isometric offices, blob characters, doodles, SVG landscapes) read as a template, and they stand in for the pictures the page needs.

Instead: The person's own images, licensed photography or art-directed generated imagery ([imagery.md](imagery.md)); if the style is `stylised`, one consistent, commissioned-looking system. Deliberate naive design is not clip-art: hand-made marks held by strict type on a real grid (base-taste rule 34, imagery.md "Expressive treatments").

### close-copy

**Close copy of one reference** · fail · checked by critic

Why: Copies of one admired site read as cheap; recombine several in the product's own material.

Instead: Take one trait from each of several references and rebuild it in the product's own material.

### pasted-treatment

**Liked treatment pasted everywhere** · fail · checked by critic

Why: Repetition kills what made the liked page special; each layout gets its own idea.

Instead: Name what made the liked page work, then give each new page its own idea in that spirit.

### no-signature-move

**No bold, ownable move** · fail · checked by critic

Why: Clean but forgettable: everything removed, nothing added. Without one memorable move the surface reads as unfinished, not premium.

Instead: Add exactly one move from base-taste.md §0 (a big specific line, a real photo, a meaningful colour field, a signature motion, an honest layout idea) and give it the room the calm frame creates. Apply the memory test.

### ambient-loop

**Ambient loop on a working screen** · warn · checked by lint and critic

Why: A ticker, marquee or looping animation on a dense or all-day screen makes it nervous and pulls the eye away from the data that matters.

Instead: Keep working screens still. Move only on a state change (a row that just updated may flash once, ~280ms). Live data updates in place; a seconds counter becomes a minute-level time.

### overload

**Overloaded: too much going on** · fail · checked by critic

Why: The most frequent verdict on weak work: many elements of equal weight, several competing moves, no single focal point. It reads as sloppy however tidy each part is.

Instead: Run the quiet pass (restraint.md): one focal point per view, a written cut list, the density budget for the artifact type (`cli.mjs density`). Remove, merge or move behind a click until the squint test shows one first thing.

### core-task-buried

**The main task is not an obvious, short flow** · fail · checked by critic

Why: A screen can look good and still fail its one job: the main action is hidden, scattered across sections or a dead end. Looking good doesn't count if the core task doesn't work.

Instead: Name the core task in the contract, design it first as a flow of at most 3–5 steps with one primary action per step, and walk it with `cli.mjs flow` (core-task.md).

### not-native-phone

**Phone app screen that isn't phone-native** · fail · checked by critic

Why: A web page squeezed to 390px is not an app: no bottom tab bar, primary actions at the top out of thumb reach, no sheets, desktop asides stacked below.

Instead: Bottom tab bar with 3–5 labelled destinations, the primary action pinned in the thumb zone, choices in bottom sheets, a clear step sequence, 44px targets (core-task.md, "Phone-native patterns").

### monochrome-data

**Monochrome data screen** · fail · checked by critic

Why: A dense screen in one brand colour plus grey gives every row the same weight, so nobody can spot what needs attention.

Instead: Colour as signal: a semantic status set (critical, warning, good, info) distinct from the brand accent, used only where it means something, plus weight and position for priority. `cli.mjs density --type dashboard` checks it.

### literal-personality-copy

**Personality words taken literally in the copy** · fail · checked by critic

Why: Personality words (theatrical, playful, bold) describe the visual voice. Turned into wordplay in the copy ("your soil takes the stage") they sound odd and wrong for the audience and purpose.

Instead: Let the personality shape type, image, colour and rhythm; write the copy plainly for the reader and the job (copy.md, "Tone"). Read each line aloud as the recipient: would they say it, or wince?

### reveal-only-motion

**Reveals are the only motion** · fail · checked by critic

Why: On an expressive or showcase page, fade-and-slide reveals on scroll are the floor, not craft; the strongest work moves inside its pictures.

Instead: One image-level move (motion-standard.md, "Image-level motion"): parallax inside the frame, a mask that opens on the subject, a slow push-in, a pen line drawing over the photo, the product turning. Compositor-only, reduced-motion safe.

### unchanged-fix

**A weak page patched, not lifted** · fail · checked by critic

Why: Fixing only the reported defect on a page that is generic or below the bar hands back the same weak page; Before and After look identical.

Instead: In Fix and Refine, judge the start page against the bar first. If it is below, the work also lifts it (composition, type, imagery), and `cli.mjs change <before> <after> --weak` must pass (fix.md).

### unfinished-finish

**Missing the final fine-tuning** · fail · checked by critic

Why: Almost-there work loses on details: an arbitrary type scale, long or ragged measure, uneven spacing, no small purposeful motion on the controls.

Instead: Run the finish pass (finish.md): type scale and leading, measure and rag, spacing rhythm on one scale, and two or three small purposeful micro-interactions.

### house-style

**House look instead of the brief's style** · fail · checked by critic

Why: The same dark ground, two-tone headline (part ink, part greyed out), grotesk and orange accent on every brief: Apollo's habit, not this prompt's answer. Each of these is a tool; none is a default.

Instead: Build what the Direction picked (style.md). If the build reads as the house look and the Direction didn't choose each piece for a reason in the brief, change the build: a bright ground, one-tone headlines, a face from the subject's world, a colour from its brand. `cli.mjs style` reports ground, headline treatment and faces; across a round, `cli.mjs variety` flags the same answer to different briefs.

### style-why

**No reason the style fits this prompt** · fail · checked by critic

Why: A style that could be pasted onto any other brief was not chosen. The Direction's WHY line has to name what in this prompt (audience, subject, mood, medium, assets) the ground, type and tools answer.

Instead: One sentence that ties the picks to the brief's own words: "a children's bakery for parents on a phone: bright, warm, round type, the pastries as photographs". Generic praise (modern, clean, premium, bold) is not a reason. `cli.mjs direction` checks it.

### overused-font

**Training-data default typeface** · warn · checked by lint and critic

Why: Fraunces, Playfair Display, Cormorant, Lora, Crimson, Newsreader, Syne, Space Grotesk, Space Mono, IBM Plex, Inter as display, DM Sans, DM Serif, Outfit, Plus Jakarta Sans and Instrument Sans are what generated pages reach for. On a Persuade or Experience surface they mean the search for a face stopped early, and together with a stock palette they are what makes a page read as "typical AI generated".

Instead: Choose the face like an object from the subject's world (the screens playbook, new-work.md). Exceptions, written in the Direction's TYPE line: the brand already uses it, or the surface is a working tool (Operate, Read) where a workhorse face is right. `cli.mjs direction` flags `direction-overused-face` and `cli.mjs style` flags `overused-face` when the reason is missing.

### half-working-motion

**Motion that only half works** · fail · checked by critic

Why: A scroll scene or hero animation that reads at a few scroll positions and looks off at the rest is worse than no animation: the idea is visible, and so is its failure. Round 4's kite landing had a liked idea and lost the ship because the kite "just works on very few parts, rest of the time looks off".

Instead: `cli.mjs scroll` scrubs the whole range at 1440, 1024 and 390 and writes a contact sheet; every frame has to hold. Where the move can't work (a section seam, a text column, a phone width), cut the motion from that stretch. Prefer a smaller idea done perfectly (motion-standard.md).

### three-d-below-bar

**3D that doesn't hold up at hero size** · fail · checked by critic

Why: Flat or plastic material, no environment light, a lumpy silhouette or wrong proportions look cheap next to a photograph of the real thing, and at hero size every flaw is the first thing seen.

Instead: Meet the 3D bar (three-d.md): physically based material with real maps, an HDR environment, a clean silhouette, judged side by side with a photo at hero size. With Blender installed, render the hero as a Blender still instead ([blender.md](blender.md)). If it can't reach that, a photograph or a still render is the hero and the 3D shrinks to a small interaction.

### reskin-refine

**A Refine that only reskinned** · fail · checked by critic

Why: New colours, fonts and copy on the same skeleton (same section order, same columns, same rounded 50/50 cards) change most of the code and none of the impression. Both round-4 versions of a "less sloppy" Refine changed about 92% of their code and both stayed generic.

Instead: Re-derive layout, type and imagery from the brand (lanes/refine.md). `cli.mjs change <before> <after> --structure` compares the rendered skeletons and flags `reskin`.

### unearned-scale

**Size that doesn't follow importance** · fail · checked by critic

Why: One item drawn hero-size among peers tells the person it matters most when the task says it doesn't. Round 4's tool-library Home gave one drill a card five times the size of the other tools, and the rater saw no reason for it.

Instead: The biggest thing on a view is the thing the person came to do. On a utility screen, peers are drawn at one size. `cli.mjs density --type app` flags `oversized-media` at phone width.

### sloppy-detail

**Inconsistent spacing, alignment and components** · fail · checked by critic

Why: Mixed corner radii and shadows, section padding that changes every section, edges a few pixels off each other, type sizes too close to read as steps and cheap stock components are what reads as sloppy, even when the idea is good. It was the most common word in the round-4 notes.

Instead: Run the finish pass (finish.md) and `cli.mjs finish`, which fails on the measurable part; the critic judges the rest (cheap components, unearned elements).

### dated-slide-hero

**An opening that reads as a slide template** · fail · checked by critic

Why: A headline stacked a word per line in one half, a boxed photo in the other, a paragraph of body copy and a button pair under it. Each is fine alone; together they read as a dated slide. Round 5's juice landing had scroll scenes the rater liked and an opening that "looks like a 2019 PowerPoint in school".

Instead: Commit the opening to one idea: a graded full-bleed picture with the type set into it, one crafted object that owns the screen, or type as the image (first-screen.md). `cli.mjs first-screen` fails three of the four tells as `dated-slide`.

### purpose-unclear

**A first screen that doesn't say what it is for** · fail · checked by critic

Why: A phone Home that shows the app's internal state (weekday letters, dates, fractions, "1 credit") before it names what the app does leaves a stranger guessing. Round 5's swim-lesson app passed the flow gate and the rater "didn't even really understand what it's for".

Instead: Name the thing where the eye lands, label every number in words, lead with one next thing and one button (core-task.md, "Purpose in three seconds"). `cli.mjs first-screen --type app --task "…"` and `critic-core-task`'s cold read check it.

### tone-drift

**A build that drifts from the brief's tone** · fail · checked by critic

Why: Registers with no lead (serious and cute both everywhere), or hand-made work with mixed brushes, off-palette tints and a font that doesn't belong with the drawing, reads as sloppy even when the idea is right. Round 5's painted poster and grooming Refine were "on the way" and not close enough to the tone asked for.

Instead: The Direction's TONE line names the lead and the accents and where each shows; hand-made work gets a tone spec (style.md, "Tone" and "Tone spec"). `critic-tone` checks every section at 200%.

### thin-strokes

**Type too thin for its ground** · fail · checked by critic

Why: High-contrast or very light faces whose hairlines render under half a CSS pixel break up on a light ground. Round 5's star projector page: "the font doesn't really work in white mode, some strings are too thin".

Instead: On a light ground pick a face with sturdier hairlines, a heavier optical size, or set it larger. `cli.mjs finish` measures stroke widths from the rendered pixels and fails `thin-strokes` (finish.md).

### layout-jump

**Content that jumps instead of moving** · fail · checked by critic

Why: A state change that moves text or pictures to a new place in a single frame (a list reorders, a panel opens, a place changes) makes the eye lose its place. Round 5's rater asked for "an animation rather than just the jump" when the place changed.

Instead: Content that changes place animates (motion-standard.md): a FLIP move marked `data-motion="place"`, or a cross-fade for a redraw. `cli.mjs motion --click` fails `layout-jump`.

### verbose-data-copy

**Sentences where a data screen needs labels** · fail · checked by critic

Why: Helper sentences under every card and chart on a dashboard or app screen slow the scan. Round 5's air-quality dashboard was "way more visual and distinct" and still "too verbose" in places.

Instead: Labels, units and short status words; one sentence only where a decision needs it (copy.md). `cli.mjs density` notes 3 helper sentences and fails at 5 in the first screen or 8 on the page (`verbose-copy`).

### default-palette

**An AI-default palette** · fail · checked by critic

Why: White with electric blue, cream with olive or terracotta, dark with amber: the pairs every generator reaches for read as one prompt, not as a brand. Round 6's rater on the bike shop: "typical sloppy colours"; on the notebook: "coloring etc doesn't catch a visitor and looks like one prompt". `cli.mjs palette` matched the round's losing pages to six AI-default pairs.

Instead: Take the palette from a named source (a photographed material or place, a named reference, the brand's own colours), record it as PALETTE-SOURCE and sample it with `cli.mjs palette sample` (style.md, "Palette from a source"). `cli.mjs palette` fails `default-palette` unless the Direction says the brand gave the colours.

### predictable-palette

**A palette anyone could guess from the brief** · fail · checked by critic

Why: If a blind guess from the brief alone lands on the page's ground and accent, the colour was chosen by category, not by idea. Round 6: a night train in navy and amber, a bike shop in copper, a notebook in cream and olive; each the first guess for its category.

Instead: critic-slop writes its guess before seeing the page (step 8b) and runs `cli.mjs palette <build> --guess "#ground,#accent"`; a match fails `predictable-palette`. Pick a source that surprises and still fits.

### no-signature-motion

**A story with nothing moving through it** · fail · checked by critic

Why: A showcase page or scroll story without one animation tied to its concept is a stack of stills; a one-shot opening or a small ticker is not a signature. Round 6's night-train page, the only loss: "there is no good animation"; the no-skills page with a moving train won.

Instead: One signature animation carried across the scroll range or playing in real time, marked `data-motion="signature"` (motion-standard.md, "Signature motion"). `cli.mjs scenes` fails `no-signature-motion`.

### hard-cut-scenes

**Scenes that meet at hard edges** · fail · checked by critic

Why: A photograph stopping dead on a flat block at a full-width straight edge reads as slides glued together, not as one journey. Round 6's night-train page: "the transitions are awful" (8 hard cuts measured).

Instead: Design every scene change: a feathered edge, a shape, an overlap that crosses the seam, a scroll-linked colour morph or a pinned cross-fade (motion-standard.md, "Scene transitions"). `cli.mjs scenes` fails `hard-cut-scenes`.

### repeat-gap

**The same gap, polished again** · fail · checked by critic

Why: When critic-bar names the same gap twice, another polishing loop will not close it; the method has to change. Round 6's hand-bound notebook scored 4 three loops running on "doesn't look made" and shipped at 2 in the rater's eyes: "doesn't look self built".

Instead: Record each verdict with `cli.mjs progress bar --score --gap --kind`; on a repeat the next loop names a change of method with `--method` (handmade.md, "When the gap repeats"). `progress verify` fails `repeat-gap`.

### timid-signature

**An ownable move set too small** · warn · checked by critic

Why: A good idea that only appears at thumbnail size is not remembered; give it one hero moment. Round 6's laundry app drew its machines as portholes and set them as six 64px thumbnails; the rater: "still needs something that sets this app apart".

Instead: Give the ownable move one hero moment on the first screen, then let small repeats echo it (first-screen.md, "Signature at hero scale"). `cli.mjs signature --sel <selector>` reports `timid-signature` under a tenth of the first screen (advisory).

### weak-photo

**Dim, soft, blown-up or mixed photographs** · fail · checked by critic

Why: Photos that are dark and flat, soft at their size, drawn past their own pixels, or graded differently from each other make a page look dated and collected; a weak photo of the product sinks the page. Round 6's night-train page: "poor image quality and looks outdated"; the bike-shop refine, with bright, crisp photos in one grade: "pictures are used quite good".

Instead: Reject dim, low-detail and dated photos before building, never show one past its native width, and give the set one grade (imagery.md, "Photo quality", "The product photo", "One grade"). `cli.mjs imagery` fails `dim-photo`, `low-detail-photo`, `past-native`, `weak-product-photo` and `mixed-grade`.

### opening-jank

**A laggy opening** · fail · checked by critic

Why: Stutter in the first two seconds is the first impression; heavy canvas, shader or audio set-up landing while the opening plays reads as cheap. Round 6's synth page, the round's best: "a little laggy in the opening".

Instead: Start on a still poster frame, ramp effects in once idle, and move set-up out of the opening (three-d.md, "A smooth opening"). `cli.mjs motion --opening` fails `opening-jank` at laptop budget (CPU 4× slower, DPR 2).

### fontshare-multi-family

**Fontshare request with several families or an 'i' weight** · fail · checked by lint

Why: Fontshare's CSS API silently drops or swaps families when one URL asks for two (`f[]=a&f[]=b`), and `400i` is not an italic code (italic is weight + 1: `401`). The page falls back to a system face and nobody notices until the rater sees the wrong type.

Instead: One family per `<link>`, italics as `401` / `501`, and check the URL answers with `curl -g` before building (libraries.md, Fontshare).
