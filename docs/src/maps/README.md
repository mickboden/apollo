# Maps generator

Builds `docs/how-apollo-works.html`: three diagrams drawn from the code as built,
not from plans.

1. **How Apollo works**: one request through eight steps (Ask, Route, Read,
   Compose, Build, Measure, Judge, Hand over) with the four loops back, the fan of
   inputs and agents at each step, and a "done by minute" rail.
2. **How Apollo improves**: the blind eval round as a racetrack (cases, runs,
   judge, owner rating, ledger, calibration, fixes, tests, owner test-run, next
   run) with the pattern factory inside it.
3. **Where a page's time goes**: the 40-minute plan against measured rounds.

```sh
npm run maps            # writes docs/how-apollo-works.html
node docs/src/maps/build-maps.mjs /some/other/out.html
```

Regenerate whenever the flow changes (a new lane, gate, step or loop stage), then
render at 1440, 1024 and 390 in headless Chrome and check that no label sits on a
node and nothing overflows.

## Files

- `content.mjs`: every word on the page and every inspector entry (detail lines
  and the source file each comes from). Change facts here.
- `build-maps.mjs`: HTML for the nodes, fans, factory and time bars; inlines CSS,
  JS and fonts into one file.
- `page.css`: layout, node kinds, the 1200px and 759px reflows.
- `client.js`: draws the connectors at runtime (orthogonal SVG paths routed from
  the laid-out boxes, so they survive any width and the phone reflow), places
  edge labels, traces the loops once on view (skipped under reduced motion) and
  runs the click inspector (Esc closes).

## Conventions

- One shape per kind: step (square), decision (inset bar + diamond), agent
  (round), judge (blue, round), gate (blue, chamfered), data store (cylinder),
  the person (orange).
- Solid ink = flow. Blue = automatic loop. Orange = loop through the person.
  Dashed grey = reads from.
- Short labels on the map; detail lives in the inspector.

## Fonts

`fonts/` holds Basic Latin / Latin-1 subsets of IBM Plex Sans and Plex Mono (SIL
Open Font License 1.1), plus a tiny arrows and ≤/≥ subset. They are inlined as
base64, so the output is one self-contained file. A character outside these
subsets falls back to a system font; re-subset if you need new glyphs.
