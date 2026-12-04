# The bar

A public reference library: for each kind of artifact, 4–5 pieces of work a top studio would be proud of, with a concrete analysis of what makes each one land. It exists so that "good" means **good next to these**, not "passes the rules". The specialist aims at it before building ([gates.md](../gates.md), "Bar check and craft loop"); the bar critic puts the build next to two of them afterwards.

Each file: what the best examples share, the tell-tale moves of weak versions, then per reference its URL and nine lines (Type, Grid, Density, Imagery, Colour, Ground, Motion, Signature move, Borrow). **Ground** is `light`, `mid` or `dark`: what the page mostly sits on. The library spans grounds on purpose (most references are light, a few mid, a few dark), so that no ground is the bar by default. URLs and analysis only: no screenshots or assets are stored. Screenshots are taken at run time into `.apollo/bar/`, which is never committed.

| Type | File | Use it for |
|---|---|---|
| landing | [landing.md](landing.md) | brand and product home pages, launch pages |
| product | [product.md](product.md) | one product sold or explained, from first look to buy |
| portfolio | [portfolio.md](portfolio.md) | studio and personal work front pages, case-study indexes |
| editorial | [editorial.md](editorial.md) | long-form articles, essays, publications |
| dataviz | [dataviz.md](dataviz.md) | interactive charts and data stories |
| dashboard | [dashboard.md](dashboard.md) | app homes, operations dashboards, dense tools |
| settings | [settings.md](settings.md) | settings, preferences, account screens, forms |
| pricing | [pricing.md](pricing.md) | plans and pricing pages |
| email | [email.md](email.md) | HTML email (craft rules: [../email.md](../email.md)) |
| opening | [opening.md](opening.md) | opening animations, intros, micro-interactions |
| poster | [poster.md](poster.md) | event pages, campaign pages that work like a poster |
| deck | [deck.md](deck.md) | slide decks and masters |

**Top tier.** [top.md](top.md) sits above every type: the work the person this taste comes from holds up as best in class. Atlas Motion is the bar for site craft (landing, product, portfolio), Lusion for 3D, WebGL and interactive heroes (opening, and any page with a 3D centrepiece), and three posters, described in words only, for naive design and hyperbloom. Four later additions sit at the 6 to 7 line for the tasks they fit: Nika Stern (scroll craft on portfolios), Mondragon (real 3D opening a studio site), Foldfolio (one object carrying the whole scroll) and Motion Sites "shadow 3D" (type woven around a cutout photograph); borrow elements from them, never whole pages. Each entry names the types it raises; `cli.mjs bar <type>` lists those entries after the person's own references and before the type's library, and the bar critic always also judges against them. A reserved slot waits for the person's own blog and website.

**Calibration.** [calibration.md](calibration.md) is not a type: it holds the real verdicts from a blind round, in words, as gold examples of what fails. The bar critic reads it before judging, so "holds up" means it would sit next to the top tier, not that it is good for a prototype.

**Nearest type.** Not every request has its own file; take the nearest and say so: app home, dense dashboard and mobile app screen → dashboard; onboarding, empty and error states → settings (plus the product's own dashboard refs); micro-interaction, intro animation, 3D, WebGL and immersive heroes → opening; event page → poster. `cli.mjs bar <name>` resolves these aliases.

## How to use it

1. `cli.mjs bar <type> --project <root>` prints the bar for a type: the person's own liked references first, then this library, each tagged with its ground. Add `--ground light|mid|dark` (the Direction's ground, [style.md](../style.md)) to list references on that ground first in each layer, so a bright brief aims at the best bright work instead of a dark showcase.
2. Before building, the specialist picks **2–3 references** that fit the brief and the dials (not the famous one by default), and writes in the contract's **Bar** section: the reference names and URLs, the **moves to borrow** (one concrete move from each, rebuilt in the product's own material, never a copy of a page), and the **one ownable move** that is this product's own.
3. After the build, the bar critic runs `cli.mjs bar compare <build> --refs <two of them> --type <type> --out .apollo/bar/<round>`, looks at the sheet and answers: would a top studio ship this next to these? What is the single biggest visual gap?

Some references for dashboards and settings are product or documentation pages that show the interface inside them; compare against the interface shown, and ignore cookie banners and page chrome around it.

## Your own references come first

The library is the base layer. A reference in the person's profile overrides or extends it: any line in `refs.jsonl` (personal, a brand, or the project's `.design/refs.jsonl`) with a `type` field (or a `types` list) naming one of the types above, and ♥ or a score of 4–5, is listed before the library for that type, nearest layer first (project, brand, personal). Example line:

```json
{"src": "https://example.org/", "title": "Example studio home", "type": "portfolio", "love": true, "score": 5, "why": "one huge image per project, captions in the margin", "borrow": "captions set in the margin, not under the image"}
```

The board writes `refs.jsonl`; add `"type"` when the deck is about one kind of artifact ([../profiles.md](../profiles.md)). If the person's references for a type disagree with the library (for example, they ♥ dense data sheets where the library is airy), the person wins.

## Keeping it good

- The top tier changes only when the person names new work; type files change when better public work turns up.
- 3–6 references per type, mixed: calm and expressive, famous products and studio or editorial work.
- Public, stable URLs that load without a login. Replace a reference whose page has gone or been redesigned into something weaker.
- Facts checked against the page (typefaces, sizes, colours) or described, never invented. Our own words.
