# Editorial & long-form · the bar

The best long-form pages pick one reading measure (roughly 600-720px, 17-20px body at 1.5-1.7) and protect it, then break out of it on purpose for a graphic, quote or image at full bleed. They pair a characterful display face with a quiet text face (often a serif body plus a grotesk or mono for labels), and use a small, owned colour system that changes per issue, section or story rather than per component. Navigation and chrome recede; the story, its figures and its typography do the work.

**Weak versions do:** centred hero with stock photo and gradient overlay; body set in the UI sans at 16px with a 900px+ measure; every paragraph break filled by a card, icon or pull-quote; one accent colour used for everything; drop caps and "5 min read" chips as the only editorial gesture.

## The Pudding · Women's pockets are inferior
<https://pudding.cool/2018/08/pockets/>

- **Type:** Canela Web for display headlines, Publico Text Web for body, Atlas Grotesk Web for labels and chart text (all verified in the page CSS); headings step 64/48/40/32px, body 17px at 1.5-1.7.
- **Grid:** One text column capped near 40rem, with graphics widening to 50-60rem and a wider 1020px stage for the comparison figures.
- **Density:** Low text density; a short paragraph then a figure, so each viewport carries one claim and its evidence.
- **Imagery:** Flat line drawings of real jeans pockets traced to scale, overlaid men vs women, plus everyday objects (phone, hand, wallet) dropped in to test the fit.
- **Colour:** Pale blue ground (#e7eef8) with navy ink (#23374b) and denim blues; a coral red (#e7503f) and mustard (#f6c22f) are reserved to mark the two sides being compared.
- **Ground:** light
- **Motion:** Scroll-triggered swaps and interactive toggles that change which object is placed in which pocket; no decorative animation.
- **Signature move:** Measured objects drawn at true relative scale, so the argument is made by overlaying two outlines rather than by a chart.
- **Borrow:** Make the evidence a to-scale drawing of the thing itself and let the reader drop familiar objects into it.

## Stripe Press
<https://stripe.press/>

- **Type:** Ivar and Ivar Headline (serif) for titles, Suisse for text and UI, Suisse Mono for bracketed labels, plus Cardinal Fruit as an occasional display face (all in the CSS); the big title is fluid, clamp(64px, 12vw, 137.5px) at -0.055em tracking.
- **Grid:** A full-width horizontal shelf of the catalogue on the home view, with a book-detail state and text sections set in a narrow column beneath.
- **Density:** Very sparse: one shelf of objects and a handful of mono labels per screen, with generous empty paper around them.
- **Imagery:** The books themselves as rendered 3D objects (the page ships a three.js canvas), opened via a look-inside control with page turning and a magnifier.
- **Colour:** Warm paper ground (#e8e7e0 / #f7f7ef) with near-black brown ink (#191715); colour arrives only through the book covers.
- **Ground:** light
- **Motion:** Books slide, rotate and open; short eased transitions (around 70-120ms staggers in the CSS) rather than long reveals.
- **Signature move:** UI labels wrapped in square brackets in a mono face, e.g. "[ Cart 0 ]", "[Esc] to home", which reads like a book's apparatus.
- **Borrow:** Render the product as a physical object on a paper-coloured ground and keep all chrome in a tiny bracketed mono voice.

## Rest of World
<https://restofworld.org/>

- **Type:** Moderat (grotesk) for headlines, navigation and UI; body paragraphs in Georgia at 19px/1.55 (verified: html 62.5%, p 1.9rem); GT Sectra and Input Mono loaded for accents and code.
- **Grid:** 1320px max container with a dense multi-column news grid on the home page and a 600px-ish reading column inside articles.
- **Density:** High on the home page (many stories, small kicker labels, tight 1.0-1.2 headline leading); calm and single-column in stories.
- **Imagery:** Commissioned photography and illustration from the regions covered, cropped large in lead slots and smaller in rails.
- **Colour:** White ground, #262626 ink, grey #555; a magenta accent (#BA0582) plus pastel tints (pink, lilac, sky, mint) swapped in per section or package via an --accent variable.
- **Ground:** light
- **Motion:** Minimal; hover states and standard page transitions only.
- **Signature move:** A sober news grid in one grotesk, warmed by per-package pastel washes and a single hot magenta.
- **Borrow:** Drive section identity with a swappable accent variable (one saturated tone plus one pale wash) instead of new components per section.

## Works in Progress
<https://worksinprogress.co/>

- **Type:** A serif family named Editor (Regular, Italic, Bold) for headlines and text, paired with GT America Mono (Light and Bold) for labels, bylines and metadata; heads run about 28-48px at 1.1-1.3 leading.
- **Grid:** 1472px max container; issue pages use a magazine grid of essay cards around a featured lead, articles narrow to a single column (an 880px base max width is defined).
- **Density:** Medium: each essay card carries title, dek and author in mono, separated by rules and generous padding.
- **Imagery:** A commissioned illustration for every essay, used large as the lead and as the card thumbnail, giving each issue a coherent illustrated look.
- **Colour:** Cream ground (#fff7f4) and near-black ink (#121212); each issue owns a palette (mustard #f4d06f, red #e20a39, indigo #363b8f, bottle green #073429 with pale partners).
- **Ground:** light
- **Motion:** Essentially static; content-first.
- **Signature move:** Serif headlines set beside light mono metadata, with a full palette swap per issue like a printed magazine cover.
- **Borrow:** Assign each issue or collection its own 2-3 colour palette and keep type constant, so the publication feels serial and collectible.

## Craig Mod · Fast Software, the Best Software
<https://craigmod.com/essays/fast_software/>

- **Type:** FF Meta and FF Meta Serif (via Typekit, as --font-sans / --font-serif) with Goodlife Sans Condensed for a few UI labels; sizes set in em steps (1.2-3em) with 1px tracking on small caps-style labels.
- **Grid:** A single centred reading column around 720px, with notes and the author footer beneath; nothing competes in a sidebar.
- **Density:** Pure text: long paragraphs, very few interruptions, roughly one idea per screen.
- **Imagery:** Almost none; the essay page carries only a small author photo at the end.
- **Colour:** Paper ground with #333 ink and a blue link (#007AFC); a full dark-mode token set (#222 ground, #ddd text) is defined.
- **Ground:** light
- **Motion:** None.
- **Signature move:** The confidence to ship a long essay with no hero, no images and no widgets, just a well-set humanist serif-and-sans pair.
- **Borrow:** For argument-led pieces, cut every visual aid and spend the effort on measure, leading and a two-face humanist pairing.
