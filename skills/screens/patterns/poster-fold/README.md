# Poster fold
A work section where every case is a real poster folded in quarters. Each case is a sticky full-bleed panel in its poster's own colours that slides over the last; as it rises, the poster opens in two spring-hinged stages (the top-right half swings open, then the bottom flaps drop), the flaps showing the print through the back of the paper. A tap or a sideways drag folds it shut or open again.

- **Inspired by:** Pentagram (https://www.pentagram.com/): a studio's work shown big, one project per screen. Library of Congress WPA poster collection (https://www.loc.gov/pictures/collection/wpapos/): the prints themselves, and the way posters arrive folded. The quarter fold on scroll, the show-through and the colour-sampled panels are our own.
- **Use when:** a design, print, motion or culture studio (or a festival, museum or publisher) shows 3–7 projects that each have one strong flat artwork: a poster, a cover, a print, a flag.
- **Don't use when:** the work is screens, rooms, products or photography (folding a photo of a room means nothing), or there are more than 7 cases (use an index).
- **Covers:** case-study-row
- **Libraries:** none
- **Ground:** light (dark tokens included for both presets)
- **Presets:** `candy` (light), `signal` (light)

## Why it works
- **Principle:** Let the material of the work carry the interface: show a print the way it physically arrives, so the reveal is the object's own behaviour, not a UI transition.
- **Surprise:** The posters arrive folded in quarters, held up big, and open in two hinged stages as their colour panel slides over the last one; mid-fold you see the back of the paper with the print showing through, mirrored, and the client's name printed on the folded cover. Tap it and it folds shut again.
- **Generic version it avoids:** a grid of project cards with a hover zoom, or stacked sticky cards that only slide.

## How it works
- **Panels:** each `article.pf-case` is `position: sticky` with a full-bleed ground from `--p-panel-n` (cycling through five). The next panel slides over the parked one (each panel clips its own overflow, so a poster's shadow stays inside it and nothing leaves a white strip); the one behind dims away with an overlay in its own colour (`--cov`, set from the scroll), so no cropped strip is ever left showing. A panel taller than the screen (the phone) sticks by its bottom edge (`top = vh − height`, set by JS), so its poster is never cut off.
- **Poster:** JS cuts the `<img>` into quarters made of spans with front and back faces (`--img` background at 200 %). Stage one (θ1) swings the top-right half open about the vertical crease; stage two (θ2) drops the bottom flaps about the horizontal crease. A folded sheet is held 1.42× big and settles to 1 as it opens. A shade on each front (`--p-crease`) deepens as it turns edge-on; the shadow under the paper follows its projected size and lags it (cos²), so it never shows as a plate ahead of a flap. The bottom flaps lie folded up in front of the sheet (a hair forward in Z) and swing down toward the reader, widening at their lower edge as they come.
- **Paper back:** each back is `--p-paper` with grain, the same print mirrored on it at `--p-show` opacity (multiply, softened), and a light sheen: the back reads as the same sheet, not a grey slab. The show-through is faint and mirrored (`--p-show` .17 candy, .15 signal; slightly greyed and blurred), like ink seen through paper. The top-right back is the folded cover: the client (`data-stamp`) and year.
- **Creases when flat:** each crease is a sharp pair of 1px lines, dark on the valley side and light on the ridge, with a narrow 4–6px shade, so an open poster reads as folded paper, not a smudge.
- **Paper edge:** every face has a .5px inset hairline, and once the sheet lies flat a sliver of cut edge (`--p-edge`) shows 1.5px right and 2px below it, so white paper keeps its edge on a white panel.
- **Scroll:** the target is `2·clamp((y − s0) / (s1 − s0))`. `s0` is the first scroll position with the whole poster on screen (or the park point, if that comes first), so the first hinge never happens half off the bottom (the phone included). `s1` is 0.25–0.55 vh later, and always before the next panel arrives and before the page ends, so the last poster is fully open at the bottom of the page. A spring follows the target (`--p-spring-k/c`, bounce in candy, none in signal), so it is paper, not a scrub.
- **Arrival:** the first time a poster is seen it stays folded and held up big for a beat (0.9 s for the first one on screen, 0.26 s after that), then the spring opens it to where the scroll says.
- **Hand:** a tap does what the paper shows (anything short of open unfolds, open folds shut); a horizontal drag scrubs the fold and flings to the nearer state; vertical drags stay scroll (`touch-action: pan-y`). The hand keeps the poster until its panel leaves below the fold.
- **Handover:** the last panel has no dwell after it (`margin-bottom: 0`): its poster is open when it parks, then it leaves with the page into whatever section follows. No empty colour field.

## Adapt it (knobs)
- **Material:** real flat artwork only (posters, covers, prints), credited, ≥ 700 px wide, aspect 1.2–1.7, set as `--img` and `--ar` on each button plus the `<img>` with real alt text.
- **Colour:** `--p-panel-1…5` and `-ink`: sample a pale tint of each print's ground (candy) or alternate one loud colour with the paper (signal). `--p-paper`, `--p-show`, `--p-crease`, `--p-edge` for the paper.
- **Pacing:** `--p-dwell` (how long a panel stays parked, 60svh), `--p-spring-k`, `--p-spring-c`.
- **Type:** `--p-font-display`, `--p-font-text`, `--p-display-wght`, `--p-display-wdth`, `--p-display-track`.
- **Composition:** `--p-case-top` adds room above each panel's content for a fixed nav.
- **Never ship the demo look:** replace Plooi, the five WPA posters and their copy, the candy tints and the signal orange, and Bricolage / Schibsted / Archivo.

## Phone, reduced motion, hidden mount
- **390 px:** text sits over the poster inside each panel; posters are `min(88%, 54svh / ar)` wide; a panel taller than the screen sticks by its bottom edge. Drag is horizontal only, so vertical scroll is never taken; a tap folds and unfolds.
- **Reduced motion:** every poster lies open and flat, no springs or overlay fade; panels still stack by native sticky scroll; tap and drag fold and unfold instantly.
- **Hidden mount and resize:** nothing is measured at 0×0; a ResizeObserver measures panel tops and park points once the section has a size, and again after fonts load, so a section mounted hidden opens correctly when shown and a resize re-parks the panels.

## Compose
- **Root:** `.pf` (all classes `pf-`).
- **Slots:** the head line (`.pf-head-h`), and 3–7 `article.pf-case` each with title, body, credit line (client, kind, year, image credit) and a `button.pf-fp` carrying `data-stamp`, `data-year`, `--img`, `--ar` and the `<img>`.
- **Tokens:** `--p-ground`, `--p-ink`, `--p-paper`, `--p-show`, `--p-crease`, `--p-edge`, `--p-grain`, `--p-panel-1…5` and `-ink`, `--p-case-top`, `--p-dwell`, `--p-spring-k`, `--p-spring-c`, `--p-font-display`, `--p-font-text`, `--p-display-wght`, `--p-display-wdth`, `--p-display-track`, `--p-pad`, `--p-gap`.
- **Per brand:** the prints and their aspect; panel colours sampled from them; the type pair; spring character; panel hairline edge.
- **Motion:** panels stack by native sticky scroll; posters open in two spring stages as their panel parks; tap and sideways drag fold. Reduced: posters open and flat.
- **Owns:** tap and horizontal drag on `.pf-fp`; Enter/Space on a focused poster.
- **Globals:** no CSS outside `.pf`; native scroll; one window scroll listener, pointer listeners, one ResizeObserver and one matchMedia, all through an AbortController. `window.initPosterFold({root}) → { destroy() }`.
- **Budget:** about 227 KB of WebP posters plus web fonts; CSS 3D transforms only, no WebGL, no libraries.
- Put it after a hero or intro with its own ground; the head line sits on `--p-ground`.
- With a fixed nav, raise `--p-case-top` by the nav height.
- The section ends with the last panel leaving; follow it with a section in a contrasting ground (a contact sheet, a footer banner).
- Pairs with a paper-fold hero or footer (same spring tokens) for a one-material page.

## PALETTE-SOURCE
- Candy panels are pale tints sampled from each poster's ground (swim blue, carnival apricot, zoo green, rink night blue, bobsled pink).
- Signal uses one loud colour (#ff4a1c) alternating with white paper, starting loud (panels 1, 3, 5 orange, 2 and 4 white), so the first screen is a folded poster on orange; ink #0b0b0b.

## Credits
- Posters (public domain, US WPA Federal Art Project, via Library of Congress / Wikimedia Commons):
  - `assets/poster-swim.webp`: https://commons.wikimedia.org/wiki/File:Learn_to_swim_campaign_LCCN98516763.jpg
  - `assets/poster-carnival.webp`: https://commons.wikimedia.org/wiki/File:Water_carnival_LCCN98518636.jpg
  - `assets/poster-panda.webp`: https://commons.wikimedia.org/wiki/File:Visit_the_Brookfield_Zoo,_WPA_poster,_ca._1937.jpg
  - `assets/poster-skate.webp`: https://commons.wikimedia.org/wiki/File:Halloween_roller_skating_carnival_LCCN98518535.jpg
  - `assets/poster-bobsled.webp`: https://commons.wikimedia.org/wiki/File:Lake_Placid_Olympic_bobsled_run,_WPA_poster,_ca._1937.jpg
- Fonts: Bricolage Grotesque, Schibsted Grotesk, Archivo (SIL Open Font License, via Google Fonts).
- All copy and brands are fictional.
