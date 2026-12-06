# Pattern taxonomy and coverage

Generated from `taxonomy.json` by `node scripts/cli.mjs patterns coverage --write`. Edit the JSON, never this table.
A slot is **filled** when a library pattern names it in its `pattern.json` `slots` (rated kept or candidate); **staged** when a
pattern is being built or judged in the factory; **batch N** when it is planned; **gap** otherwise. Style tags keep the
library from one house look: every family needs light, mid and dark slots and more than one character.

**25 of 136 slots filled (18%).**

| Family | Filled | Slots |
|---|---|---|
| Openings / first screens | 4/12 | 8 open |
| Scroll storytelling and transitions | 6/13 | 7 open |
| 3D and objects | 4/11 | 7 open |
| Type-led moves | 2/10 | 8 open |
| Image and photo treatments | 3/11 | 8 open |
| Product imagery without per-variant photos | 1/6 | 5 open |
| Sections between hero moves | 2/26 | 24 open |
| Product UI | 1/15 | 14 open |
| Posters and editorial layouts | 1/10 | 9 open |
| Micro-interactions and state feedback | 1/11 | 10 open |
| Whole-page skeletons | 0/11 | 11 open |

## Openings / first screens

_the first 2 s decide the score; one owner per page._

| Slot | What | Style | State |
|---|---|---|---|
| `step-back-opening` | Extreme close-up steps back into the framed hero | light, dark, editorial | filled: opening-2s |
| `object-flyin-name` | Real objects fly in over a huge name and float | light, studio | filled: hero-3d-objects |
| `painted-ground-ui` | A painting is the ground of a product screen | mid, handmade | filled: painted-canvas-ui |
| `cutout-weave` | Headline woven through a cut-out photo | light, editorial | filled: cutout-headline |
| `shutter-grid-opening` | Image tiles assemble into the hero on a grid | dark, technical | gap |
| `wordmark-to-nav` | Wordmark assembles full-screen, then docks as the nav | light, editorial | gap |
| `footage-through-type` | Footage seen through huge letters that open to full bleed | dark, cinematic | gap |
| `split-flap-board` | Departure-board opening that flips to the offer | dark, technical, playful | gap |
| `paper-tear-reveal` | A torn paper or curtain reveal on a hand-made page | light, handmade | gap |
| `torch-reveal` | Dark first screen lit by a pointer torch | dark, cinematic | gap |
| `statement-index-hero` | One sentence over a quiet index, hover shows the work | light, editorial, minimal | gap |
| `poster-throw` | Posters land on a table and settle into the layout | mid, playful | gap |

## Scroll storytelling and transitions

_pages need designed scene changes, not fades._

| Slot | What | Style | State |
|---|---|---|---|
| `grid-paced-scenes` | One statement per screen, scenes handed over through a hairline grid | dark, light, editorial | filled: atlas-pacing |
| `panel-stack` | Full-viewport panels slide over the last | light, editorial | filled: panel-stack |
| `pinned-scrub-stage` | One stage pinned and scrubbed through beats | mid, technical | filled: pinned-scrub |
| `text-match-cut` | Word morphs, camera flies through a letter | dark, cinematic | filled: text-match-cut |
| `shared-element-wipe` | Index-to-detail morph, colour flood, shape wipe | light, playful | filled: section-transitions |
| `route-scroll` | A route or map draws itself as you scroll, stops light up | light, mid, editorial, technical | filled: route-scroll |
| `image-sequence-scrub` | A frame sequence scrubbed by scroll (a turn, a pour, a build) | dark, light, product | batch 1 |
| `sticky-index-swap` | Sticky index whose huge type swaps as each chapter passes | light, dark, editorial | batch 1 |
| `horizontal-pin` | Vertical scroll drives a horizontal track of scenes | mid, playful | gap |
| `year-scrub` | A timeline scrubbed by year, the picture ages with it | light, archival | gap |
| `before-after-scrub` | Scroll wipes a before into an after on one photo | light, technical | gap |
| `zoom-into-detail` | Camera dives into a detail of a photo into the next scene | dark, cinematic | gap |
| `scrolly-chart` | A chart builds step by step beside the text (scrollytelling) | light, editorial, data | gap |

## 3D and objects

_real material, never plastic; the object carries the story._

| Slot | What | Style | State |
|---|---|---|---|
| `studio-objects` | Product-lit objects pushed by the pointer | light, studio | filled: hero-3d-objects |
| `object-shelf` | Objects on a lit shelf, drag with inertia | mid, warm | filled: product-shelf |
| `folding-object` | One object changes shape with scroll | light, editorial | filled: object-morph |
| `built-in-front` | An object is built inside its drawing | light, technical | filled: construction-reveal |
| `physics-playground` | Drag and throw real cut-out objects with physics | light, playful, dark | batch 1 |
| `exploded-view` | Product taken apart on scroll with callouts | dark, technical | gap |
| `turntable-config` | Turn the product and swap its material | light, product | gap |
| `point-cloud-morph` | A point cloud morphs between subject shapes | dark, technical | gap |
| `glass-over-type` | A refractive object over big type | dark, cinematic | gap |
| `depth-card-stack` | Cards with real depth fanned by the pointer | mid, playful | gap |
| `globe-spots` | A globe turns to the places that matter | dark, technical | gap |

## Type-led moves

_type as the image when there is no photo._

| Slot | What | Style | State |
|---|---|---|---|
| `word-match-cut` | Letters morph into the next word | dark | filled: text-match-cut |
| `kinetic-poster` | A poster whose type moves as a system (stretch, stack, repeat) | light, dark, playful, swiss | filled: kinetic-poster |
| `weight-on-scroll` | Variable weight and width respond to scroll or pressure | light, editorial | gap |
| `ticker-band` | A marquee band done right (speed by scroll, pauses on hover) | dark, playful | gap |
| `letter-spring` | Letters spring away from the pointer and settle | light, playful | gap |
| `type-fill-image` | Huge type fills with a photo as it scrolls | dark, editorial | gap |
| `big-numbers` | Figures that count with tabular care and a unit | light, technical, data | gap |
| `manifesto-lines` | Lines light up as you read them | dark, editorial | gap |
| `font-tester` | A type specimen you can type into, axes as sliders | light, technical | gap |
| `terminal-ledger` | A terminal log that writes the story | dark, technical | gap |

## Image and photo treatments

_real photos used well beat any illustration._

| Slot | What | Style | State |
|---|---|---|---|
| `photo-cutout-shadow` | Cut-out subject casting real shadows on type | light | filled: cutout-headline |
| `pen-line-trace` | A hand-drawn line traces people in a photo | light, archival | filled: pen-line-photo |
| `painting-as-ground` | A painting carries the product state | mid, handmade | filled: painted-canvas-ui |
| `cursor-reveal-gallery` | A list or grid where the pointer reveals the picture | light, dark, editorial | batch 1 |
| `duotone-regrade` | Photos regraded to the brand duotone, full colour on focus | mid, editorial | gap |
| `grain-bloom` | Grainy blurred colour blooms under crisp type | mid, poster | gap |
| `shape-masks` | Photos inside shapes that morph between sections | light, playful | gap |
| `contact-sheet` | A film contact sheet with a loupe and grease-pencil picks | light, archival | gap |
| `print-scatter` | Prints scattered on a table, drag to sort | mid, handmade | gap |
| `dither-halftone` | Halftone or dither treatment that resolves on hover | dark, technical | gap |
| `photo-hotspots` | A product photo with callouts that open on tap | light, product | gap |

## Product imagery without per-variant photos

_Pages stall at 3 on unbelievable product pictures; recoloured stock photos are banned and code-built 3D reads as plastic unless the material is right._

| Slot | What | Style | State |
|---|---|---|---|
| `pbr-product-3d` | 3D product with realistic materials (studio environment, clearcoat, roughness variation, contact shadow); variants are material swaps | light, dark, studio | batch 1 |
| `studio-cutout` | Real studio-lit cut-outs on a sweep, light that moves, variants shown honestly without recolouring | light, mid, studio | batch 1 |
| `illustrated-product` | The product as a precise illustration (line or flat print), variants recolour the drawing, parts open | light, dark, handmade | filled: illustrated-product |
| `type-led-product` | The product shown through type: name, figures and variant names as the image | light, dark, swiss | batch 1 |
| `product-in-scene` | A product composited into a real CC0 scene with matched light and shadow | mid, warm | gap |
| `material-macro` | Macro material swatches (weave, glaze, grain) that carry the variant choice | light, dark | gap |

## Sections between hero moves

_pages stall at 3 on the stretches below the hero: these carry them to the same bar._

| Slot | What | Style | State |
|---|---|---|---|
| `feature-ledger` | Features as a numbered ledger; one row opens into its picture | light, dark, editorial | batch 1 |
| `feature-callouts` | One photographed product with features drawn to the spot | light, technical | batch 1 |
| `pricing-plans` | Plans with a period toggle, rolling prices and a usage slider | light, dark, technical | batch 1 |
| `quote-wall` | Testimonials typeset editorially with portraits | light, mid, editorial | batch 1 |
| `faq-index` | FAQ with search, categories and smooth answers | light, dark | batch 1 |
| `booking-strip` | Date, party and time picked inline in one strip | light, warm, dark | batch 1 |
| `shop-grid` | Product grid with real photos, swatches and quick add | light, mid | batch 1 |
| `footer-wordmark` | Big footer: width-fitted wordmark, sitemap, newsletter, local time | light, dark | batch 1 |
| `nav-overlay` | Header that hides on scroll; full-screen menu with previews | light, dark | batch 1 |
| `spec-sheet` | Product specs with a dimension drawing and compare | light, technical | filled: spec-sheet |
| `photo-grid-lightbox` | Editorial gallery grid, shared-element lightbox | light, dark | gap |
| `stats-band` | A band of figures that matter, with sources | light, technical | gap |
| `logo-press-strip` | Press and client strip that is not a logo soup | light, mid | gap |
| `closing-cta` | A closing band that sells the one action | dark, warm | gap |
| `team-grid` | People with real portraits and a hover detail | light, editorial | gap |
| `changelog-list` | Release notes list with tags and a timeline rail | light, technical | gap |
| `process-steps` | How it works in 3–5 steps with one moving picture | light, playful | gap |
| `timetable` | A timetable or schedule that reads like a printed programme, with a now-line | dark, light, poster | batch 1 |
| `buy-box` | Buy box with variants, quantity, delivery and honest stock | light, dark, warm | batch 1 |
| `index-list` | A sortable index or list (catalogue, menu, archive) with a letter rail and inline detail | light, dark, editorial | batch 1 |
| `intro-statement` | Intro statement after the hero: the one paragraph that sets the voice | any | batch deep |
| `about-bio` | About / bio with portrait, facts and voice | any | batch deep |
| `case-study-row` | Case-study row or work card that opens into the case | any | filled: poster-fold |
| `section-join` | Join between two stretches (colour, image or type carries across) | any | batch deep |
| `contact-block` | Contact / closing block for portfolios | any | batch deep |
| `colophon-footer` | Colophon footer: credits, type, tools, links | any | batch deep |

## Product UI

_product screens score 2 when they look like any admin app._

| Slot | What | Style | State |
|---|---|---|---|
| `calm-data-board` | A calm data board: few figures big, signal colour only for change | light, dark, technical | batch 1 |
| `drag-assign-board` | Drag cards onto people, slots or days, with honest feedback | light, playful | batch 1 |
| `phone-home-tabbar` | A phone home with a tab bar and one thing of its own | light, dark, warm | batch 1 |
| `checkout-flow` | Booking or checkout in three clear steps with a live summary | light, warm | batch 1 |
| `settings-form` | Settings and forms: grouped, inline validation, saved states | light, dark | batch 1 |
| `dense-table` | A dense, sortable, filterable table that stays readable | light, technical | batch 1 |
| `onboarding-flow` | Onboarding steps that end in a useful first state, not an empty one | light, playful | batch 1 |
| `map-list` | List and map in sync; a bottom sheet on the phone | light, dark | batch 1 |
| `shop-micro-motion` | Shop UI where every interaction is designed | light, warm | filled: micro-motion |
| `empty-states` | Empty, loading and error states with character | light, playful | gap |
| `bottom-sheet` | Phone sheets with detents and drag | light, dark | gap |
| `command-palette` | A command palette with fuzzy search and actions | dark, technical | gap |
| `inbox-thread` | Inbox and thread with swipe actions | light | gap |
| `week-scheduler` | A week calendar to drag time blocks | light, technical | gap |
| `chart-cards` | Small chart cards that read at a glance | light, dark, data | gap |

## Posters and editorial layouts

_the rater keeps naive, hyperbloom and Swiss posters at the top._

| Slot | What | Style | State |
|---|---|---|---|
| `writing-column` | A narrow reading column with a ruler map and sidenotes | light, dark, minimal | filled: writing-column |
| `naive-poster` | Raw childlike marks against a strict Swiss grotesk system | light, handmade, poster | gap |
| `hyperbloom-poster` | Blurred grainy colour blooms under wide heavy caps | mid, poster | gap |
| `swiss-grid-poster` | A strict grid poster with one bold break | light, swiss | gap |
| `magazine-opener` | An article opener: drop cap, pull quote, photo spread | light, editorial | gap |
| `event-lineup` | An event poster lineup with dates as type | dark, playful | gap |
| `zine-collage` | Cut-paper collage layout | mid, handmade | gap |
| `photo-essay` | A photo essay with paced full-bleed and captions | dark, editorial | gap |
| `sleeve-grid` | Record sleeves or book covers as a browsable grid | mid, playful | gap |
| `chapter-opener` | Long-read chapter openers with numbers as image | light, editorial | gap |

## Micro-interactions and state feedback

_one consistent physics; motion only where it serves._

| Slot | What | Style | State |
|---|---|---|---|
| `shop-interactions` | Press, hover, menus, rolling numbers, add-to-bag | light, warm | filled: micro-motion |
| `press-states` | A set of button and control states that feel pressed | light, dark | gap |
| `switch-morph` | Toggles and segmented controls that morph | light | gap |
| `success-morph` | Copy, save and send that morph into their result | light, dark | gap |
| `inline-validation` | Form validation that guides, not scolds | light | gap |
| `save-burst` | Like or save with a small burst on the object | light, playful | gap |
| `skeleton-to-content` | Loading that becomes the content without a jump | light, dark | gap |
| `toast-stack` | A toast stack with undo | light, dark | gap |
| `number-roll` | Prices and counts that roll digit by digit | light, technical | gap |
| `drag-reorder` | Drag to reorder with a lifted card and gap | light | gap |
| `upload-progress` | Upload and progress states with honest timing | light, technical | gap |

## Whole-page skeletons

_Pages built inside a 35-40 minute job score 3; a complete page that scores 5 alone, re-skinnable through tokens and copy slots, lets compose start from a whole page and swap in moves. Deep first (owner, Dec 5): 3 skeletons each for brand/product landing and editorial/portfolio, every stretch judged 5 on its own, with an adapt contract._

| Slot | What | Style | State |
|---|---|---|---|
| `skeleton-landing-bright` | Brand/product landing, bright: colour-confident, type-led, real product cutouts | bright, colour | batch deep |
| `skeleton-landing-quiet` | Brand/product landing, restrained: print-catalogue calm, serif, large real photography | light, editorial | batch deep |
| `skeleton-landing-tech` | Brand/product landing, technical: device launch, real CC0 model or photos, drawings and figures | mid, technical | batch deep |
| `skeleton-portfolio-minimal` | Personal portfolio, minimal: small type, crafted interactive details, work and notes index | light, minimal | batch deep |
| `skeleton-portfolio-bright` | Studio portfolio, bright: big type, colour, playful case gallery and motion | bright, playful | batch deep |
| `skeleton-longread` | Editorial long-read: opener, chapters, archival photos, pull quotes, notes | light, editorial | batch deep |
| `skeleton-scroll-story` | Scroll story: opening, 4-6 paced scenes, closing | dark, cinematic | batch later |
| `skeleton-event-poster` | Event or poster site: lineup, timetable, tickets | dark, poster | batch later |
| `skeleton-phone-app` | Phone app: home, list, detail, core task, done | light, warm | batch later |
| `skeleton-data-tool` | Data tool: overview, table, detail, settings | light, technical | batch later |
| `skeleton-shop` | Shop: collection, product with variants, bag, checkout | mid, warm | batch later |

