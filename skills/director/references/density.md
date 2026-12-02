# Density

Too much on screen was the most frequent correction. Too little was the second. This file is how to land in between on the first try.

## The budget

For an overview, home or dashboard screen:

| Part | Amount |
|---|---|
| Hero | Exactly one: a greeting, the key number, the current state |
| Modules | 3–5 (4 is the sweet spot) |
| Items per module | 2–3, each with a real value |
| Actions per module | At most one primary action |
| Type sizes per page | At most 5 |
| Type sizes per card | At most 3 |

For a detail page, the budget is per section: one heading, one primary fact, then the rest in order of use.

Write the budget into the contract before building. If a requirement does not fit, it goes behind a click (a detail page, an expandable row, a drawer), not into a smaller font.

## Structure floor

Sparse is not shapeless. "Too few structure" is a failure just like "too much".

- The page has clearly named sections or groups, each with a heading the eye can find, and an obvious reading order.
- Modules differ in weight: the most important one is bigger or placed first; the rest are visibly secondary.
- There's a rhythm: related items sit close; groups are separated by more space than items within them.
- Cutting modules never means flattening the rest into one undifferentiated list or grid.

Check: squint at the screenshot. You should still see 3–5 distinct shapes in a clear order, plus the one bold move.

## Role-based amounts

Ask, or infer from the project layer, who looks at the screen:

- **Newcomer or general member:** the hero plus 3 modules. No jargon, no internal codes.
- **Regular user or lead:** the hero plus 4–5 modules, denser rows, small secondary numbers.
- **Admin or planner:** may add one dense table, still capped at about 4–6 columns, with details per row on click.

Same app, same look, different amount. A view for a different role should never look like an empty template; keep the structure and reduce the content.

## Click for detail, hover for feedback

- Hover may preview (dim the others, lift an icon, show a tooltip with one fact).
- Real detail (a breakdown, a history, how a score was built) opens on click.
- Never hide information that is needed to decide behind hover; touch screens have none.

## Sparse-not-empty check

Before hand-over, for each module ask:

1. Does it show a real value, not just a label and an icon?
2. Would a first-time viewer know what to do with it?
3. If it were removed, would anyone miss it? (If not, remove it.)
4. Is there anything here twice? (Merge it.)

A module that is empty *because the data does not exist yet* stays (with one quiet line). Emptiness today is not a reason to cut a feature.

## Hierarchy rules

- One element may be large (40–88px). Everything else lives on a compact UI scale (11–17px body, about 24px page titles).
- A large line is set in one tone by default; calm comes from size, measure and space around it. A two-tone line (part ink, part greyed out) is a toolbox treatment the Direction has to earn ([style.md](style.md)), not a way to calm every headline.
- Labels: 11–12px, uppercase only if the product already does it, with letter-spacing .08–.12em.
- Numbers in tables and stats: tabular figures.
- Wrap text rather than truncate. Raise breakpoints for two-column layouts (about 1180px) when the product is often used zoomed in.

## When the person says "too much"

Remove what they named, keep what they liked, and show the result. Do not swing to an empty screen. When they say "too plain", add back *information*, not decoration.

## Data-dense screens

Dashboards, analytics and all-day operational tools hold more than an overview screen, and still have a budget (`cli.mjs density --type dashboard`: about 48 items above the fold at 1440, 22 on a phone, 90 on the page). In round 3 a dashboard in black and one orange accent failed with over a hundred items above the fold and every status in the same orange. In round 4 the dense ops screen sat at 56 items above the fold and 95 on the page, under the old budget, and the rater still found it "too much, overloading a little" and asked for "less irrelevant stuff"; the budget was tightened to match.

- **One problem pops.** An ops screen exists so someone notices what is wrong. The one item that needs action now (the van that is late, the failed job) is the loudest thing on the screen: the only red, the largest row, placed first. Everything healthy is quiet and can collapse to a count ("36 on time"). If three things are equally loud, nothing pops.
- **Cut whole elements.** Secondary charts, duplicate KPIs, a second filter bar, a sidebar of stats: the quiet pass removes or moves them behind a click rather than shrinking each one ([restraint.md](restraint.md)).

- **Colour as signal.** A semantic status set, distinct from the brand accent: for example green for healthy, amber for watch, red for broken, blue or grey for neutral information. At least three colour families on a data screen, each with one meaning, used the same way everywhere, with a text label or icon so colour is never the only cue. The accent stays for the one primary action and the current selection (critic rule `monochrome-data`; the density gate flags `monochrome-data` on dashboard and dataviz types).
- **Legible hierarchy.** One primary view per screen; KPIs larger than table rows; labels quieter than values; tabular figures; strict alignment of numbers on the right.
- **Labels over sentences.** In round 5 the classroom-air dashboard was rated well and still came back with "still some stuff too verbose": a nine-item legend, a keyboard-hint bar, a meta line under every row, a sentence under a total. On a data screen a label of two or three words carries the meaning ("38 min over", "falling"); a sentence that explains a tile goes behind a tooltip, into the empty state, or out. Qualifiers repeated on every row ("· 38 min over", "· nudged 11:18") are one column, not a phrase. The density gate reports helper sentences (9+ words at 16px or less, outside headings and controls) on dashboard, dataviz, settings and app types: three or more is `verbose-copy-note`, five in the first screen or eight on the page fails `verbose-copy`. The round-5 dashboard had four (a note), which matches the rater's "decent, but trim it".
- **No ambient motion.** No tickers, marquees, pulsing "live" dots or looping charts on a screen people look at all day (`ambient-loop`). Data that updates changes in place with a short colour flash at most. Show "live" as a quiet static label with the last-updated time.
- **Measure it:** `cli.mjs density <url> --type dashboard` writes `density.json` with fold and page counts, type sizes, colour families, ambient motion and helper sentences. The quiet pass ([restraint.md](restraint.md)) cuts what fails.
