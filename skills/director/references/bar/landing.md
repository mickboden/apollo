# Landing page · the bar

The best brand and product landing pages commit to one typeface system and one ground colour, then let a single
idea carry the hero: a real product surface, a product photograph, or a crafted illustration, never stock filler.
Headlines run large with tight negative tracking and a narrow weight range, body copy is set small and quiet, and
sections repeat a strict layout so the content (not the decoration) changes as you scroll. Proof (logos, live UI,
prices, specs) appears early and is designed with the same care as the hero.

**Weak versions do:** centred hero with a vague verb-led headline over a purple-blue blob gradient; three identical icon cards in a row; stock 3D/AI imagery instead of the real product; four font weights and three accent colours fighting; every section fading up the same way.

## Stripe
<https://stripe.com/>

- **Type:** Söhne (sohne-var) at a light weight 300 even for display: H1 48/55px at -0.02em, section H2 56px at -0.025em, card titles 26px; deep navy ink #061B31 with slate #64748D for secondary lines.
- **Grid:** roughly 1270px content box framed by visible 1px vertical hairlines at both edges; feature tiles sit in a bento grid of 2 + 3 + 1 cards that share those guides.
- **Density:** high but orderly; every tile holds a miniature, legible product UI (checkout, card, dashboard table) with real-looking numbers.
- **Imagery:** product UI fragments and a signature multicolour gradient ribbon (orange, pink, violet) that bleeds behind the hero and into card corners.
- **Colour:** white ground, navy ink, violet CTA (around #635BFF); the gradient is the only loud element and is reserved for the hero and tile edges.
- **Ground:** light
- **Motion:** the hero gradient "wave" is an animated graphic (with a static image fallback) and the customer-logo row runs as a slow marquee; the rest is static.
- **Signature move:** light-weight headline whose second half shifts to a softer slate, with the gradient ribbon slicing through the text block.
- **Borrow:** draw the layout grid as hairlines on the page itself, so every card visibly snaps to the same columns.

## Teenage Engineering
<https://teenage.engineering/>

- **Type:** custom Univers cuts (te-20 / te-40, thin 100 and light 300 weights only) set in lowercase for navigation; product lock-ups switch to compressed uppercase stacks separated by hairline rules, with Japanese katakana as a secondary line.
- **Grid:** navigation is a single row of five icon-plus-label blocks across the top; content below is full-bleed panels and two-up photo pairs with zero gutters beyond a few pixels.
- **Density:** one product per screen; the hero is a single object on black with a small spec lock-up in the middle.
- **Imagery:** dramatic studio product renders on black, then styled lifestyle photography; thin white line pictograms (flower, carton, magnifier) act as nav icons.
- **Colour:** black ground, white ink, and colour only from the products themselves (red LED segments, orange accents).
- **Ground:** dark
- **Motion:** heavy motion-blur photography fakes speed while the page itself stays largely static; price and spec labels sit over imagery like HUD text.
- **Signature move:** spec-sheet typography (numbered feature lists, "44.1 kHz USB-C 2.0", ruled stacks) used as the hero headline instead of marketing copy.
- **Borrow:** write the hero as a technical label (model, specs, price on hairline rules) and let the object photograph do the persuading.

## Family
<https://family.co/>

- **Type:** a custom rounded display face ("Family") at 68/75px, weight 500, -0.02em, centred; Inter for body at 17/26px weight 500 and 15/22px for card text.
- **Grid:** narrow centred column about 1024px; hero flanked left and right by illustration clusters; features in a 3-column card grid, then a 2-column text list with blue mini-labels.
- **Density:** generous; short headline, two lines of body, two pill buttons, then cards with one word title and one sentence each.
- **Imagery:** a custom family of cheerful flat characters and objects (coins, hearts, rockets) with bold primary colours, plus short looping videos of real app screens inside soft grey cards.
- **Colour:** white ground, warm dark-grey ink rgb(71,70,69) rather than black, primary-coloured illustration as the only saturation; a near-black pill for the main CTA.
- **Ground:** light
- **Motion:** feature cards carry looping product videos (nine on the page) showing the actual interactions.
- **Signature move:** an illustrated cast that turns a technical crypto product into something friendly, held together by very plain, well-spaced type.
- **Borrow:** invest in one bespoke illustration set and keep everything else (type, buttons, cards) neutral and quiet so it can carry the personality.

## Cosmos
<https://www.cosmos.so/>

- **Type:** one custom grotesk (cosmosOracle) throughout: H1 72/72px weight 700 at -0.04em, H2 48px weight 500 at -0.04em, card titles 26px, body 16/22px at -2% in mid-grey.
- **Grid:** centred hero with a search field as the main element; below, left-aligned 32px-margin sections with horizontally scrolling rows of 384px cards.
- **Density:** airy hero, then image-rich rows; a brand list is set as a large type stack with one name in black and the rest in pale grey.
- **Imagery:** user-saved images floating as tilted, rounded tiles around the hero (a WebGL canvas), and inline thumbnails dropped into the headline itself.
- **Colour:** white ground, near-black ink, mid-grey secondary; colour comes only from the saved imagery, pills are solid black.
- **Ground:** light
- **Motion:** the hero field of image tiles drifts in 3D depth; the headline's final noun and its inline thumbnail rotate.
- **Signature move:** a small image chip set inline at cap height inside the giant headline, so the product's content literally becomes part of the type.
- **Borrow:** put a real content thumbnail inside your headline line, and let one heavy grotesk at tight tracking do all the branding.

## Linear
<https://linear.app/>

- **Type:** Inter Variable (with cv01/ss03 alternates) at an in-between weight of 510 for all headings; H1 64/64px at -0.022em, H2 48/48px at -0.022em; body 15/24px; Berkeley Mono for tiny uppercase figure labels ("FIG 0.1").
- **Grid:** content box about 1270px wide with 76px side margins; feature sections are a fixed two-column split (heading left, one paragraph plus "Learn more" right) followed by a full-width product mock.
- **Density:** sparse type, dense product: one sentence of hero copy, then a nearly full-viewport app mock packed with real-looking issues, timelines and diffs.
- **Imagery:** no photos; the "screenshots" are live HTML/SVG recreations of the app, plus thin-line isometric wireframe illustrations for the three pillars.
- **Colour:** near-black ground #08090A, off-white ink #F7F8F8, secondary text grey #8A8F98; the brand indigo #5E6AD2 is almost absent, so status colours inside the mocks (yellow, green, red) carry the meaning.
- **Ground:** dark
- **Motion:** restrained; no video or WebGL on the page, the product surfaces are real DOM so the effect is crisp UI rather than spectacle.
- **Signature move:** a two-tone statement paragraph where the first sentence is white and the rest drops to grey in the same 48px size, reading as headline plus subhead in one block. It belongs to Linear's dark product world; borrow it only when the direction lists it under TOOLS with what in the brief earns it ([../style.md](../style.md)), never as a house headline.
- **Borrow:** rebuild your product UI in HTML at full width instead of dropping in a framed screenshot, and repeat one strict heading-left/copy-right section template all the way down.
