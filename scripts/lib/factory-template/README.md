# {{title}}
{{summary}}

- **Inspired by:** <site or work> (<public URL>) — <the move borrowed, in our own words>
- **Use when:** <briefs this serves>
- **Don't use when:** <briefs it hurts>
- **Covers:** {{slot}}
- **Libraries:** none
- **Ground:** light and dark (both designed)
- **Presets:** {{presetList}}

## Why it works
- **Principle:** <one transferable sentence a designer could apply without this pattern, e.g. "one material carries the page">
- **Surprise:** <the one memorable, non-default decision a design-literate viewer would not expect>
- **Generic version it avoids:** <the template look this replaces>

## How it works
<the mechanics, timings and why each choice>

## Adapt it (knobs)
- **Type:** <tokens and limits>
- **Colour:** <tokens; where the accent comes from>
- **Pacing:** <durations, easing, scroll lengths>
- **Presets:** each preset is a block of tokens under `html[data-preset="…"] .{{prefix}}`; write a new block per brand.
- **Never ship the demo look:** <the demo's type, palette, copy, pictures to replace>

## Phone, reduced motion, hidden mount
<390 px behaviour, reduced-motion state, hidden mount and resize>

## Compose
- **Root:** `.{{prefix}}` (all classes `{{prefix}}-`).
- **Slots:** <content a brand supplies>
- **Tokens:** <the --p-* tokens>
- **Per brand:** <at least three things>
- **Motion:** <where it moves; reduced>
- **Owns:** <inputs it takes over>
- **Globals:** <rules outside the root, listeners, window.{{initName}} → { destroy() }>
- **Budget:** <KB, long tasks, dropped frames at 4× CPU>

## PALETTE-SOURCE
<where each colour was sampled from>

## Credits
- <every photo, model, font and code source with licence and URL>
- All copy and brands are fictional.
