# Core task first

A screen exists so someone can do one thing. In round 3 a phone app for booking stays in lighthouses looked better than the baseline and still lost: there was no bottom tab bar, the "Book" button floated over a long page, and the path from picking a lighthouse to a confirmed booking skipped steps and doubled back. The baseline was plainer, but you could book a stay with your thumb. **A beautiful screen whose core task can't be walked is a failed screen.**

## In the contract

The contract names the **core task** in one line, as a verb and an outcome ("find a lighthouse for two nights in May and book it"), and the **flow**: 3–5 steps, each with one primary action and what the person sees after it. Write the flow before building. Every other element on the screen is judged by whether it helps or distracts from the flow.

## Build it as a flow

- **One primary action per step,** visibly the strongest control on screen. Secondary actions are quieter (text buttons, icons with labels).
- **The first step starts on the first screen.** The control that begins the task is above the fold at 390, not 1.5 screens down.
- **Each step answers "where am I?"**: a step indicator, a sheet title, a summary of the choices so far ("2 nights · 14–16 May · 2 guests").
- **No dead ends.** Every tap changes something visible: a new view, a sheet, a selected state, a confirmation. A primary action that does nothing is a broken screen.
- **An outcome.** The last step ends on a clear result (a confirmation with the booking reference and the next thing to do), not on the same page with a toast.
- **Errors stay** next to the field, in words, with the fix.

## Phone-native patterns

On a phone screen or app (artifact type `app`, or anything the brief calls mobile):

- **A bottom tab bar** with 3–5 labelled items (icon plus a word), the current one marked. Not a hamburger, not a top nav squeezed down.
- **Thumb zone.** The primary action sits in the lower half of the screen, ideally a sticky full-width button above the tab bar or at the bottom of a sheet, padded by `env(safe-area-inset-bottom)`.
- **Sheets for choices** (dates, guests, filters): a bottom sheet that rises over the context, with its own primary action at the bottom, instead of a new long page.
- **Targets of at least 44px.**
- **Lists and cards you can tap whole,** not a small link inside a big card.
- **Native rhythm:** large title that collapses, system-like spacing, back where the platform puts it. When the `mobile-native` or `apple-design` skill is installed (`cli.mjs locate <name>`), follow its patterns.

## Purpose in three seconds

The flow gate proves the task can be walked. It doesn't prove anyone understands the screen. In blind round 5 a swim-school app passed the flow gate (every tap of "book a catch-up lesson" worked, from the first screen, in thumb reach) and still tied with a sloppy baseline: its Home opened on "This week", weekday letters, dates, fractions and "1 credit" tiles, and the rater "didn't even really understand what it's for". The flow walks taps; it never reads the words. A phone Home has to pass both.

**The test:** a stranger sees the first screen for three seconds. They must be able to say what the app is for and what they would tap first, and both answers must match the contract. `critic-core-task` does this cold, from the 390 shot alone, before it reads the brief; `cli.mjs first-screen --type app --task "<core task>"` fails a screen that never names its purpose (`purpose-unnamed`), is mostly bare numbers and letters (`cryptic-first-screen`), or offers no single first tap (`no-first-action`, `competing-actions`). See [first-screen.md](first-screen.md).

How the best phone apps lead, described in words:
- **One next lesson** (Duolingo): Home is one path with the next lesson marked and one big "Start" button. The streak and gems are small, at the top edge.
- **One question** (Uber): a single "Where to?" field fills the top of Home. Everything else (saved places, offers) sits quietly under it.
- **One plan for today** (Headspace): "Today" with the one session picked for you, its name, its length and a play button. Nothing to decode.
- **Search first, then pictures** (Airbnb): the search pill says what you can do; every listing below is a whole tappable photo card with the place, the dates and the price in words.
- **The number with its label** (Monzo): the balance is big, but it says what it is, and the next actions (pay, move, card) are labelled buttons right under it.
- **Words with every number** (Citymapper): "Get me somewhere" on Home; times always come with the line, the stop and "in 4 min", never a bare 17:15.

For the round-5 swim app that means: title "Swim lessons"; one card "Theo missed Tuesday. Book a catch-up" with one button; the week and the badge progress below it, labelled in words. Concept never outranks clarity on a task screen: a metaphor (lanes, tickets, a game board) is only allowed when it reads without explanation.

## Size follows importance

Every element is as large as its job in the core task, and no larger. The primary action and the thing being chosen are the biggest things on a step; promotions, features and decoration are smaller than the list the person came to scroll. In round 4 a neighbourhood borrowing app opened on an oversized feature card for one cordless drill: the rater's note was that there was no reason for it to be that big. A utility Home has no hero; it has the start of the task. `cli.mjs density --type app` fails a single image or card that takes 15% or more of a phone screen at six times its peers (`oversized-media`), and critic rule `unearned-scale` (slop-list.md) catches the rest.

## Intuitive in one try (round 7)

The rater on a phone app with a nice pegboard idea: "same icon on every tool and half the home screen empty. also not intuitive to use". A core flow is intuitive when someone who has never seen it does the task without reading: the first screen shows the things themselves (the tools, the machines, the flavours) with real pictures or distinct icons, the one primary action is labelled with the verb of the task ("Borrow", "Book", "Order"), each step shows where you are and what comes next, and the end confirms what happened in one glance. Walk it cold on the phone before handover (`cli.mjs flow` plus your own taps): any step where you hesitate is a fix, not a note. Distinct items get distinct pictures; a list of identical icons is unreadable.

## The hard gate

`cli.mjs flow <url or file> --steps <flow.json> --app --width 390` walks the core task tap by tap on a 390px phone. `flow.json` lists the steps from the contract:

```json
{ "task": "Book two nights at a lighthouse", "steps": [
  { "do": "click", "target": "[data-tab=explore]", "label": "Explore tab" },
  { "do": "click", "target": ".stay:first-child", "label": "Pick a lighthouse" },
  { "do": "click", "target": "#dates", "label": "Choose dates", "primary": true },
  { "do": "click", "target": "#book", "label": "Book", "primary": true },
  { "do": "expect", "target": ".confirmation", "label": "Booking confirmed" }
] }
```

Steps may also be short strings ("click #book"). The gate writes `flow.json` and one screenshot per step to `--out`, and fails on: `no-tab-bar` (with `--app`), `tab-bar-unlabelled`, `small-target` (under 44px), `buried-start` (the first step more than 1.5 screens down), `out-of-reach` (a primary action off screen or in the top half), `covered` (something sits on top of the target), `no-effect` (a tap that changes nothing), `missing-step` and `expect-missing` (a target that isn't there), `too-many-steps` (`--max-taps`) and `no-outcome`.

It is a **hard gate** for any build with a core task on a phone, and always for type `app`:
- It is **never overridable.** A flow failure is fixed or the work is handed over as failed, first line.
- **`critic-bar` cannot pass a build** whose flow gate failed or did not run; it reads `flow.json` first.
- Exit 2 (a selector the builder never wrote, no Chrome) is **not run**, which also blocks the bar pass.

For desktop products with a core task (checkout, sign-up, a booking form), run the same gate without `--app` at 1440 and at 390.
