# Maps generator

Builds `docs/how-apollo-works.html`: two inline-SVG maps ("How Apollo works" and
"How Apollo improves"), drawn from the code as built, not from plans.

```sh
npm run maps            # writes docs/how-apollo-works.html
node docs/src/maps/build-maps.mjs /some/other/out.html
```

Regenerate whenever the flow changes (a new lane, gate, step or loop stage), then
render at 1440 and 1024 in headless Chrome and check nothing overflows.

## Files

- `build-maps.mjs`: page shell, header, legend, captions, the "where code and docs
  disagree" list and the sources footer. Update the "As built at <commit>" kicker.
- `map1.mjs`: request to hand-over (rows Read, Compose, Prove, Hand over, plus the
  lane time band).
- `map2.mjs`: the self-improving eval loop (racetrack, pattern library, calibration
  targets, where the human is).
- `lib.mjs`: SVG helpers. Inline markup in labels: `` `code` ``, `**bold**`,
  `[[judge blue]]`, `{{human vermilion}}`, `__italic__`.

## Conventions

- Built steps are solid ink. Anything not in the code yet is grey, dashed and
  labelled "planned". Steps new since the last map carry a "new" tag.
- Blue diamond = a judge acts here; vermilion dot = a person acts here; hollow
  ring = where the person is meant to step back.

## Fonts

`fonts/` holds Basic Latin / Latin-1 subsets of Newsreader and IBM Plex Sans/Mono
(SIL Open Font License 1.1), plus a tiny arrows and ≤/≥ subset. They are inlined
as base64, so the output is one self-contained file. A character outside these
subsets falls back to a system font; re-subset if you need new glyphs.
