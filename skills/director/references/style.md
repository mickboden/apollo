# Style from the brief

Apollo has no house look. The style of every piece comes from its prompt: who it is for, what it is about, the words the person used, where it will be seen and what brand or assets came with it. A children's bakery, a law firm and a techno label must come back looking like three different studios made them, each at the top of its own style.

Light, mid and dark are equal choices. Bright is a full style, not a fallback. A dark ground and the two-tone headline (part of the line in ink, the rest greyed out) are tools in the toolbox below: used when this brief earns them, never because the last piece used them.

This step runs before dials, references and concepts in New and Explore, and when a Fix or Refine lifts a page that has no settled look. Inside an existing product or brand, the host decides most of it (base-taste rule 18): the style read still runs, and its picks say "inherited" with what was inherited.

## 1. Read the brief

Write down five things, in the person's words where they gave them:

- **AUDIENCE:** who looks at it, in what role, how old, how expert.
- **SUBJECT:** what it is about, concretely (sourdough for children's parties, not "food").
- **MOOD:** the mood words given ("friendly", "serious", "raw", "calm", "playful") and the ones the subject implies. Read metaphors as moods (base-taste rule 30).
- **MEDIUM:** what it is and where it is seen: a landing page on a phone in daylight, an all-day tool on a desk monitor, a poster, an email, a deck in a lit room, a showcase opened at night.
- **ASSETS:** brand colours, logo, fonts, photographs, illustrations or tone the person gave or the product already has. Given assets outrank everything below.

## 2. Pick on purpose

From that read, decide each of these, one line each, and say why:

- **GROUND:** `light`, `mid` or `dark`, plus the reason. Light: white, paper, pale colour. Mid: a saturated or mid-tone field as the ground (ultramarine, tomato, sun yellow, peach bloom, a photograph that fills the page). Dark: near-black or deep colour behind light type.
- **COLOUR:** the strategy (brand-exact, neutral plus one accent, a colour field, two brand colours, an expressive set, a dark stage) and the actual colours, each with its job.
- **PALETTE-SOURCE:** where those colours were taken from. Never the category (see **Palette from a source** below).
- **TYPE:** the faces and the system: what sets the display line, what sets the text, case and weight. Faces chosen like objects from the subject's world; not the face the last piece used.
- **DENSITY:** sparse, balanced or dense, from the audience and the medium ([density.md](density.md)).
- **IMAGERY:** what carries the pictures: real photographs (of what, in what light), product UI, a painted or drawn world, naive marks, type as image, 3D, or none ([imagery.md](imagery.md)).
- **MOTION:** the character, not just the level: still, exact and quiet, soft and springy, cinematic and scroll-driven, raw and jumpy (within [motion-standard.md](motion-standard.md)).
- **TOOLS:** which toolbox treatments (below) this piece uses, each with what in the brief earns it, or `none`.

Then write **WHY:** one sentence that ties the picks to *this* prompt, naming its cues ("Parents book it on a phone at lunch, and the kids are the subject, so a bright paper ground, crayon-red marks and a round friendly grotesk"). A why that would fit any brief ("clean and modern", "premium feel") is not a why.

### Cues and where they lean

Leans, not rules; the brief's own words and assets win. When cues pull different ways, the audience and the medium decide.

| Cues in the brief | Ground leans | Type leans | Colour and imagery lean |
|---|---|---|---|
| children, families, food, play, daytime, craft, community, "friendly", "warm", "fun" | light or a bright mid field | rounded or friendly grotesk, hand lettering, big soft weights | primaries or a sunny field, naive marks, warm daylight photos |
| law, finance, health, public service, institutions, "trust", "serious", "calm" | light (paper white, pale grey) or a deep mid colour | a text serif or a sober grotesk, a real typographic system | one ink, one quiet accent, real photographs of real people and places |
| writing, essays, archives, memorials, research | light (paper) | a reading face at reading size, narrow measure | the work inline, one annotating line at most |
| nature, sport, travel, outdoors, maps | photo-led, usually light or mid | a sturdy grotesk or a classic serif | full-bleed photographs, the subject's own colours |
| night, club, techno, cinema, film, astronomy, gaming, luxury after dark | dark earns its place | condensed, wide or raw display faces, mono labels | one hot colour or none, footage, light as the subject |
| products and tools people work in all day | the host's theme; light unless the users live in dark | system or workhorse UI faces | neutral plus a status set; colour as signal |
| fashion, art, culture, music by day, campaigns, posters | any: pick for the idea | expressive, one strong voice | colour fields, hyperbloom, painted worlds, type as image |

### Palette from a source

In blind round 6 five of seven rater notes said "sloppy" or "typical colours", and a hand-bound notebook "looks like one prompt". Each palette was the one a model predicts from the brand noun: the copper bike shop was white with one orange, the notebook cream with olive cloth, the laundry app one saturated blue on cool grey, the night train navy with amber. Each was tidy, and each was the first guess.

1. **Start from a specific thing.** That can be a photograph of the material or place (the bindery's actual bookcloth, the station platform at 6am, the turbine's paint under sodium light), a named reference (a painter, a film still, a poster, a railway livery), or the brand's own colours. Write it in **PALETTE-SOURCE**.
2. **Sample it.** Run `cli.mjs palette sample <image url or file>` to get the hexes and their shares. Take the ground and the accent from what the source actually holds, including the odd colour you would not have picked: a dusty pink in the cloth, a green-grey in the concrete. Then give each colour its job in COLOUR.
3. **Check it against the defaults.** Run `cli.mjs palette --defaults` to list the AI-default pairs. These are a cream ground with terracotta or olive, white or cool grey with one electric blue, white with one orange, and near-black with amber, violet or acid green. A COLOUR line on that list fails `direction-default-palette`, and a built page fails `default-palette` (`cli.mjs palette <build>`), unless ASSETS says they are the brand's own colours.
4. **Predictable is a fail too.** A fresh critic reads only the brief and writes down the palette it expects before it sees the page. If the build's ground and accent match that guess, the build fails `predictable-palette` (`cli.mjs palette <build> --guess "#ground,#accent"`; critic-slop step 8b).

Finish is part of colour discipline. "Sloppy" in the rater's notes also covered uneven spacing, edges that almost line up and empty detail at 100%. `cli.mjs finish` measures that, and the colour fix doesn't excuse it.

## 3. The toolbox

Treatments that look great when the brief earns them and like a house style when it doesn't. List the ones you use under TOOLS with the reason.

| Tool | Earned when | Wrong when |
|---|---|---|
| **Dark stage** (near-black ground, light type) | the subject lives at night or on a screen that glows (club, cinema, astronomy, a media showcase whose images need a black surround), or the brand is dark | the brief is bright, friendly, daytime, for families, or about trust; "showcase" alone does not earn it |
| **Two-tone headline** (ink, then the rest greyed out) | a long statement line needs a spoken pause, the product's own voice already does it, or the brief asks for a quiet, understated register | used to make any big line "calmer"; on short punchy lines; on more than one headline per page; twice in a row across projects |
| **Giant uppercase grotesk** | posters, music, sport, a confident wordmark moment | friendly, gentle or intimate briefs; long lines |
| **One grotesk for everything** | a strict Swiss or product system the brief asks for | reading pages, warm or literary subjects; every piece by habit |
| **Text serif** | reading, heritage, law, books, memorials, food with history | as a costume of "premium" on a tech page (slop `serif-italic-display`) |
| **Mono labels** | code, data, measurements, technical readouts that are real | as decoration for "technical" |
| **Colour-field ground** (a mid tone fills the page) | campaigns, posters, a brand with a strong colour, a painted world | dense working screens |
| **Painted or drawn world** | the subject has a metaphor a scene can carry; a friendly or poetic brief | half-real rendering; a clip-art scene ([imagery.md](imagery.md)) |
| **Naive marks** | children, music, community, play | serious or institutional briefs |
| **Hyperbloom field** | music, nightlife, wellbeing, fashion campaigns | product UI, reading pages |
| **Hairline grid drawn over the page** | editorial, architecture, Swiss-style showcases | friendly or playful briefs |
| **Orange or red accent on black** | the brand colour really is orange or red, or fire, heat or a warning is the subject | as the default "bold" accent |

## 4. Style range

The worlds Apollo can work in, light first. Each names where its bar comes from ([bar/top.md](bar/top.md) and the type files; `cli.mjs bar <type> --ground <ground>` lists references on a ground first). Spread across them; none is home.

| World | Ground | What makes it | Bar |
|---|---|---|---|
| **Paper and set type** | light | white or paper, one reading face, a narrow column, hairlines, the work inline | Rauno Freiberg, Craig Mod, Stripe Press |
| **Pale studio, one saturated colour** | light | lavender-white or pale grey, near-black type, one colour carried from the hero object into type and photos | Lusion, Things, Apple product pages |
| **Bright naive** | light | white paper, childlike paint or marker marks in primaries, strict Swiss type on a real grid, one sticker accent | the naive posters (top tier) |
| **Annotated photograph** | light | off-white, archival or real photographs, one thin hand-drawn line in one colour | DGVS "Gegen das Vergessen" |
| **Objects on a shelf** (one section only) | light | pale room, real covers or products as objects, picked up on hover | Shopify Editions |
| **Friendly illustrated** | light | white ground, warm dark-grey ink, one primary-coloured illustration system | Family, Headspace |
| **Swiss poster** | light or mid | off-white or flat colour, a construction grid, one or two huge words | Crouwel, Tanaka, Schraivogel |
| **Colour field** | mid | one strong colour fills the ground (sun yellow, ultramarine, tomato), ink or white type, the product's own colour | Playdate, Mullvad, Paula Scher's show posters |
| **Painted world** | mid | a hand-painted scene is the whole ground and the metaphor; a tiny, crisp UI layer tuned to its two colours | the painted finance screen (top tier) |
| **Hyperbloom** | mid | blurred colour blooms with grain under wide, sharp caps | the hyperbloom poster (top tier) |
| **Cinematic footage** | dark or mid | full-bleed graded film, a grid drawn over it, scroll hands scenes over | Atlas Motion |
| **Object on a dark stage** | dark | one real or rendered object carried through scenes, warm near-black | Oryzo, Teenage Engineering |
| **Night product** | dark | near-black surfaces, light ink, a status set; for tools whose users live in dark | Linear, Raycast, Grafana |

## 5. Write it down

The Direction section of `.design/project.md` holds the read, the picks and the why, as one line each, before any concept is built:

```markdown
## Direction
- AUDIENCE: …
- SUBJECT: …
- MOOD: …
- MEDIUM: …
- ASSETS: … (or "none given")
- GROUND: light — because …
- COLOUR: …
- PALETTE-SOURCE: … (the photograph, material, place, named reference or brand colours the COLOUR hexes were taken from)
- TYPE: …
- DENSITY: …
- IMAGERY: …
- MOTION: …
- SIGNATURE-MOTION / TRANSITIONS: … (showcase pages and scroll stories: the one animation tied to the concept, and the device for each scene change; motion-standard.md)
- TOOLS: none (or "two-tone headline — earned: …")
- TONE: lead … — where it shows; accents … — where they show (needed when MOOD mixes a serious and a light-hearted register)
- STROKE / TEXTURE / WONK / TYPE-FIT / PALETTE / DO / DONT: the tone spec (needed for hand-made work: painted, drawn, naive, crayon, collage)
- WHY: one sentence naming this brief's cues
- THESIS: … (screens adds THESIS, OWN-WORLD, STORY, FIRST VIEWPORT and SIGNATURE here when it commits the world; new-work.md §5. DENSITY is shared.)
```

Then run `cli.mjs direction --project <root> --brief "<the request in the person's words>"`. It fails when a field is missing, when GROUND has no reason, when a dark ground or a two-tone headline is chosen without a cue from the brief, and when the WHY line names nothing from the brief or leans on generic praise. It also fails `direction-tone-balance` when MOOD mixes a serious register with a light-hearted one and there is no TONE line naming a lead and accents, each with where it shows, and `direction-tone-spec` when IMAGERY, TOOLS or MOOD call for hand-made work and the tone spec is missing or thin (STROKE without a px width, WONK without a number, PALETTE with fewer than two hex values, a TEXTURE, TYPE-FIT, DO or DONT under six words). On a brief that asks for a film, a journey or a scroll story it fails `direction-motion-dial` when MOTION or the project's motion dial is not showcase, and `direction-signature-motion` or `direction-transitions` when those lines are missing or stock ("fade-ins on scroll"). It fails `direction-palette-source` when PALETTE-SOURCE is missing or names a mood rather than a source ("warm and earthy", "on-brand"), and `direction-default-palette` when the COLOUR hexes form an AI-default pair the brand didn't give. Fix the direction, not the check.

In an Explore or New concept round, the three concepts may share the read but should span the style range: at least two grounds or two type systems among them, unless the brief or the brand pins one. The person picks; the picked concept's style becomes the Direction.

## Tone

A mood can mix registers: serious and playful, premium and cute, calm and cheeky. Mixed everywhere at once, it reads as a style accident. Blind round 5 refined a dog-grooming site whose brief asked for "a good mix of serious, playful/cute but still easy to navigate"; the Direction never said which register leads or where the cute belongs, the soft display face and a loud colour bar carried the cute register into every heading, and the rater called it "sloppy, major style issues".

**One register leads, the other is the accent, and each has a place.** Write it as a TONE line:

- **TONE: lead serious — navigation, booking, prices, opening times, body type; accents playful/cute — the dog photographs and their drawn outlines, the empty states, one hover on the booking button, the footer sign-off.**

For the grooming site that means: the booking path, the price list and the navigation are set in one calm face with straight edges and plain words, so a busy dog owner books in three taps; the cuteness lives in the pictures of the dogs, a few drawn marks around them and one or two small moments. The serious lead makes it easy to navigate; the placed accents make it feel like the shop. `critic-tone` checks every section against this line at 200%.

## Tone spec

Hand-made looks (painted, drawn, naive, crayon, collage, cut paper) fail on detail: one brush at three widths, a vector-perfect mark next to a painted one, a font that doesn't belong with the drawing. In round 5 a painted picture-book fair poster won on idea and still had "some fonts that look a little sloppy"; the rater wants Apollo to "work really detailed and close to the given tone". So the Direction writes the tone down at detail level, and the build and `critic-tone` hold to it:

- **STROKE:** the tool and its width in px at each size ("gouache brush, 6px at 1440, 4px at 390, one pass, dry edge").
- **TEXTURE:** the paper or grain and where it shows ("cold-press paper tooth in every painted shape; text panels flat cream").
- **WONK:** how far off-true and where it stops ("drawn shapes lean up to 4°; type baselines and buttons stay straight").
- **TYPE-FIT:** which face and why it belongs with the drawing ("a soft-serif display whose ball terminals echo the round brush ends; a plain humanist sans for times and prices").
- **PALETTE:** the pigments as hex ("ochre #D9A441, leaf #5E8C4A, poppy #D9472B, ink #2E2A26, paper #F4ECDC").
- **DO / DONT:** concrete and checkable ("DO paint every figure with the same brush; DONT outline painted shapes in vector, mix brushes, or set the display face below 28px").

A painted-fair example, whole: *STROKE: round gouache brush, 6px at 1440, 4px at 390, dry edge, one pass. TEXTURE: cold-press paper in every painted shape and behind the title; the programme panel flat cream #F4ECDC. WONK: figures, bunting and stalls lean up to 5°; the programme times, the map labels and the ticket button sit dead straight. TYPE-FIT: a chunky soft serif for the title, hand-set with slightly uneven spacing so it sits with the brush marks; a plain humanist sans for times. PALETTE: ochre #D9A441, leaf #5E8C4A, poppy #D9472B, sky #8DB7D2, ink #2E2A26. DO: one brush for every figure; paint the map in the same hand. DONT: vector icons, gradients, drop shadows, a second display face.*

## 6. Hold the build to it

- **Build gate:** `cli.mjs style <url or file> --project <root>` reads the rendered page (ground from the pixels, headline treatment, display and text faces, accent) and compares it with the Direction: a ground other than the one chosen (`style-drift`), a two-tone headline not listed under TOOLS (`reflex-two-tone`) and a display face the TYPE line doesn't name (`type-drift`) fail.
- **Critic:** `critic-slop` checks `house-style` and `style-why` from the slop list against the brief's words: a dark page for a bright brief, the greyed-out headline by reflex, the same type pairing as everything else, a direction with no why.
- **Palette gate:** `cli.mjs palette <url or file> [--type <type>] [--project <root>]` reads the page's ground (from the pixels, images hidden) and its accent (the heaviest single saturated colour; on data screens a status set is not the accent). It fails `default-palette` on an AI-default pair and, with `--guess`, `predictable-palette`.
- **Across a round:** `cli.mjs variety <folder of outputs>` flags a set of different briefs that came back sharing one ground, two-tone headlines, one display face or one accent (evals/README.md).

## Worked reads

Short examples of the read and the picks, to show the range. They are not templates; a new brief gets its own read.

- **A volunteer-run ferry timetable for an island, read on phones at the pier.** AUDIENCE islanders and day visitors, in wind and sun. MOOD plain, dependable. GROUND light — glare on a phone screen at the pier. TYPE one sturdy grotesk with tabular figures. COLOUR white, ink, the ferry company's green for "next sailing". IMAGERY none beyond a small route map. MOTION still. TOOLS none. WHY: people check it outdoors in sunlight, one-handed, so high-contrast light type and the next sailing in the company green.
- **A ceramic studio's spring sale, for people who follow the potters.** MOOD earthy, handmade, generous. GROUND mid — a glaze-colour field (celadon) from the pots themselves. TYPE a soft serif display with a plain grotesk for prices. IMAGERY real photographs of the pieces in daylight on the studio shelf. MOTION soft, a slow push-in on one pot. TOOLS colour-field ground — earned: the glaze is the product. WHY: the followers come for the glazes, so the page is the glaze colour and the pots sit in it like on the shelf.
- **An after-hours planetarium programme.** MOOD awe, quiet, night. GROUND dark — the subject is the night sky and the event is after dark. TYPE a wide display grotesk with a mono for times and coordinates. IMAGERY real astrophotography. MOTION slow drift, star field on scroll. TOOLS dark stage — earned: night sky, evening event. WHY: visitors come for the dark of the dome, so the page is the dome at night with the times set like an observing log.
