# The first screen

The first screen is judged on its own, before anyone scrolls or taps. On a site, a poster or a long read it has to **catch you**. On an app or a data screen it has to **say what this is and what to tap first**. A strong middle doesn't make up for a weak opening, and a working flow doesn't make up for a home screen nobody understands.

Blind round 5 showed both failures:
- **A juice landing** had scroll scenes in the middle the rater liked, and an opening that "doesn't really catch you" and "looks like a 2019 PowerPoint in school". The headline sat stacked a word per line in the left half, a boxed product photo filled the right half, and a paragraph of body copy and a pair of buttons sat under the headline. Round 4's kite page had the same shape: good middle, weak opening.
- **A swim-school catch-up app** passed the flow gate (every tap of the booking worked). The rater "didn't even really understand what it's for". Its Home opened on "This week", a strip of weekday letters, dates, fractions and "1 credit" tiles. It showed the app's internal state before it said what the app does.

## Impact: sites, posters, editorial, openings

The opening is the page's one bold move (base-taste.md §0), built and judged at 1440 and 390 **before** the rest of the page. Ask: would someone stop scrolling for it? Would they describe it an hour later?

### The dated slide

These are the four tells. Each is fine on its own; three together make the slide template, and `cli.mjs first-screen` fails them as `dated-slide`:
- **Split halves:** the headline in one half and a boxed picture in the other (the picture takes 30–70% of the width and doesn't touch the type).
- **Word stack:** a headline of four or more lines at about two words a line, set to fill a column rather than to be read.
- **Body paragraph:** 24 or more words of body copy in the opening, explaining what the picture should show.
- **Button pair:** a filled primary and a second action side by side under the copy.

### What strong openings do instead

Described in words; look at the references through `cli.mjs bar <type>` and the top tier ([bar/top.md](bar/top.md)).
- **One graded full-bleed frame with the type set into it** (Atlas Motion). The picture owns the screen edge to edge, the colour grade is the mood, and the headline sits *in* the picture on a grid line, not next to it.
- **One crafted object that owns the screen** (Oryzo). A single product, lit and turning or pushed in slowly, with very little type. The object is the headline.
- **The interaction is the opening** (Lusion). The first thing you see responds to the pointer or the scroll; you understand the studio by touching it.
- **The product at monumental scale** (Apple product pages). One product, one short line, enormous, on a quiet ground. Scale does the work; there is nothing else to read.
- **A painted world with a tiny UI layer** (the painted finance screen in the top tier). The illustration is the whole ground and the metaphor, and a few crisp figures sit straight on it.
- **Type as the image** (the gig poster that shipped in round 4). A title that commits at full width is enough when it is set like a poster.

Pick one. A light page can do any of them: a bright full-bleed photograph or one object on a pale ground is as strong as a dark stage.

### On the phone

The same idea at 390, not a squeezed desktop. A full-bleed picture crops to the subject (not the middle), the type stays inside the picture, and the headline fits in two or three lines at a size that still commits.

## Purpose: apps and data screens

**A stranger looks at the first screen for three seconds and says what the app is for and where their thumb goes.** Both answers must be right. Concept never outranks clarity on a task screen: a metaphor (lanes, tickets, a game board) is only allowed when it reads without explanation.

- **Name the thing** where the eye lands first: a title or one line that uses the core task's own nouns ("Swim lessons", "Theo's next lesson").
- **Words before numbers.** A date, a count or a fraction always comes with its label ("1 catch-up credit", "5 of 8 lessons to the Splash badge"). Bare letters and numbers that only make sense once you know the app are cut or labelled.
- **One next thing.** The first screen leads with the one thing the person most likely came to do, and its button is the strongest control in thumb reach. Phone patterns that do it are in [core-task.md](core-task.md), "Purpose in three seconds".

`critic-core-task` makes this read cold: it sees only the 390 shot, no brief, writes what it thinks the app is and what it would tap, and only then compares with the contract.

## The command

```bash
cli.mjs first-screen <url or file> --type <type> --out .apollo/first-screen/<round>
cli.mjs first-screen <url or file> --type app --task "<the contract's core-task line>"   # phone apps
```

- Writes `first-screen.json` and `first-screen-<width>.png` (1440 and 390 by default; `--widths`).
- **Impact types** (landing, product, portfolio, editorial, poster, opening, pricing, email, deck): fails `dated-slide` when three of the four tells are on one desktop screen.
- **Purpose types** (app, dashboard, settings, dataviz; `--app` forces it):
  - `purpose-unnamed`: none of the purpose words appears in the screen's headings, labels or text (tab bar and buttons don't count). The words come from `--words "swim, lesson"`, or from the nouns of `--task`, or from the `task` of `--steps flow.json`.
  - `cryptic-first-screen`: 8 or more text items and at least half of them are bare numbers, letters or times.
  - `no-first-action` (with `--app`): no filled button in view.
  - `competing-actions` (with `--app`): three or more filled buttons of about the same size.
- Exit 0 passed, 1 findings, 2 not run.

**Look at the screenshots.** The check catches the template, not a missing idea: an opening that passes can still be dull. It is a gate in New, Refine and Explore (gates.md), hard on phone apps.
