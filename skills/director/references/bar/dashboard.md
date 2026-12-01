# Dashboard & app UI · the bar

The best product UIs are built from a tight type scale (body 13-15px, a handful of title steps with slight negative tracking), three or four near-identical surface tones instead of shadows, and hairline 1px borders. Information is arranged by priority, not symmetry: one primary view per screen, numbers and labels aligned on a strict grid, and colour reserved for status or a single brand accent. Every element earns its pixels; empty space separates groups rather than padding every card.

**Weak versions do:** a row of four identical KPI cards with icons in tinted circles and "+12%" pills; drop shadows and 16px+ radii on every panel; purple-blue gradient accents; 16px body text with loose padding that shows half the data; charts with legends, gridlines and a different colour per series for no reason.

**Colour as signal.** Every reference below keeps colour for meaning: status, trend, alert, selection. A dashboard in one brand colour plus black reads as monochrome data, however elegant: nothing can be scanned at a glance. Use a semantic status set (healthy, watch, broken, neutral) distinct from the accent, label every colour, and keep the screen still (no ticker, no pulsing "live" dot). See [../density.md](../density.md), "Data-dense screens", and [calibration.md](calibration.md).

## Plausible Analytics · live public dashboard
<https://plausible.io/plausible.io>

- **Type:** The system UI sans stack (Tailwind defaults in the CSS) at 12-14px for labels and lists, with large tabular figures for the headline metrics.
- **Grid:** A single centred column: top bar with site and date picker, a row of headline metrics, one wide time-series chart, then a two-column grid of report panels.
- **Density:** Everything a site owner needs on one scroll: metrics, trend, sources, pages, locations, devices, goals.
- **Imagery:** None; a line chart, a world map for locations, and list rows.
- **Colour:** White (or dark-mode slate) ground, grey ink, one indigo used for the chart line and for the pale proportional bars behind list rows.
- **Ground:** light
- **Motion:** Minimal; hover reveals values on the chart and panel tabs switch instantly.
- **Signature move:** Each list row carries a faint horizontal bar behind its label, so the table is also a bar chart with no extra chart.
- **Borrow:** Put proportion bars behind table rows instead of adding a separate chart, and let headline metrics double as tabs for the main graph.

## Grafana Play
<https://play.grafana.org/>

- **Type:** Inter for UI and Roboto Mono for values (both in the shipped theme bundle); panel titles around 14px, stat panels push numbers very large.
- **Grid:** A 24-column draggable panel grid under a top bar with time-range picker and refresh; panels snap to rows of fixed height.
- **Density:** Very high: many charts, stats and tables per screen, built for monitoring walls.
- **Imagery:** Pure data: time series, gauges, heatmaps, tables, geomaps.
- **Colour:** Dark theme canvas #111217 with panels #181b1f and #22252b, text #ccccdc, blue primary (#3d71d9 / #6e9fff); green / amber / red reserved for threshold states.
- **Ground:** dark
- **Motion:** Live refresh and crosshair hover that syncs across panels; no decorative motion.
- **Signature move:** Shared crosshair and time range: hovering one chart highlights the same moment in every panel.
- **Borrow:** Make time (or the main filter) a single global control and sync hover across every chart that shares it.

## Things 3 · Features
<https://culturedcode.com/things/features/>

- **Type:** The Apple system face (ui-sans-serif / -apple-system in the CSS); in the app, a bold large list title sits over quiet rows with generous leading.
- **Grid:** A centred column about 900px wide alternating short copy with app screenshots and clips that occasionally break wider.
- **Density:** Deliberately low inside the app: few rows per view, wide margins, tiny metadata icons.
- **Imagery:** Real app UI on Mac, iPad, iPhone and Watch, with around a dozen short looping videos of interactions (Today and This Evening, Quick Find, checklists, reminders).
- **Colour:** White ground with soft blue-grey hairlines; a calm blue (#5c9cf5) for selection and action, colour icons used sparingly as list markers.
- **Ground:** light
- **Motion:** The clips show the app's signature unfolding animations: a to-do expands into a card in place.
- **Signature move:** A to-do opens in place as a white card on the list instead of a modal or side panel, keeping context.
- **Borrow:** Expand items in place to edit them, so the list never disappears behind a dialog.

## Raycast
<https://www.raycast.com/>

- **Type:** Inter for UI, Geist Mono for technical labels, Instrument Serif for accent headlines (in the CSS); the window UI uses a dedicated --window-font-family and small 12-14px rows.
- **Grid:** A centred container; the launcher window is rendered live in HTML as the hero object, with feature sections below in cards.
- **Density:** The window itself is compact (search field, grouped results, shortcut hints, action bar); the page around it is sparse.
- **Imagery:** The real product window, plus glossy glass-effect backdrops and extension icons.
- **Colour:** Near-black ground with white text at 6-10% white borders; signature coral red (#ff6363) as the brand accent, blue (#56c2ff) secondary.
- **Ground:** dark
- **Motion:** Hover and reveal transitions on the rendered window and feature cards; the motion stays secondary to the UI itself.
- **Signature move:** Keyboard shortcuts shown as keycaps right in each row and in a footer action bar, so the UI teaches its own speed.
- **Borrow:** Show the keyboard shortcut beside every action in the UI itself, styled as small keycaps in a muted tone.

## Linear
<https://linear.app/>

- **Type:** Inter Variable with stylistic sets (cv01, ss03) and in-between weights 510/590/680, Berkeley Mono for code and IDs, Tiempos Headline for rare serif display (all in the CSS tokens); UI text 13-15px, titles 17-64px with -0.012 to -0.022em tracking.
- **Grid:** Marketing frame up to 1344px, but the product renders are a classic app shell: narrow sidebar, list or board centre, detail panel, all on a tight 4px rhythm.
- **Density:** High but calm: compact single-line issue rows carrying ID, title, status, assignee and priority.
- **Imagery:** The real product UI rendered in HTML (issue lists, statuses like Backlog / Todo / In Progress), not screenshots or illustrations.
- **Colour:** Dark-first: surfaces step #08090a → #0f1011 → #141516 → #191a1b, text #f7f8f8 / #d0d6e0 / #8a8f98, borders as 8-12% white; a single indigo-violet accent (#5e6ad2 / #7170ff).
- **Ground:** dark
- **Motion:** Short fades and subtle reveals as product scenes enter; inside the UI, motion is instant and keyboard-driven.
- **Signature move:** Hierarchy built purely from four grey surface levels and three text greys, with almost no shadows and one accent.
- **Borrow:** Define surfaces as numbered levels a few percent apart and text as three greys; reserve your accent for focus and brand only.
