# Section transitions
Three page and section transitions that aren't crossfades, in one small multi-view site: a shared-element morph from index to detail, a colour flood from the clicked element, and a scroll handover that uses the arch from the photo as the wipe.

- **Inspired by:** Atlas Motion (https://atlasmotion.com/) for scene changes that are geometry changes of the image frame; Lusion (https://lusion.co) for the colour carried from the clicked object into the next page.
- **Use when:** a site has an index of things (projects, places, products) and detail pages; the thing you pick should travel and its colour should become the next page. Also when a long page needs a handover between a full-bleed picture and text.
- **Don't use when:** the views share no element and no colour (use a plain cut), app screens people switch between all day (keep it under 200 ms), or the content has no shape worth carrying.
- **Covers:** page-transition, object-morph, scroll-story, opening
- **Libraries:** none (View Transitions API with a FLIP fallback, WAAPI, plain scroll + rAF)
- **Ground:** light and dark (both designed; each detail page has its own ground per theme)

## Why it works
- **Principle:** A transition should reuse something the viewer was already looking at, so the eye is carried, not cut.
- **Surprise:** The scroll handover uses a shape cut from the photo itself as the wipe.
- **Generic version it avoids:** A cross-fade or slide between sections and pages.

## How it works
- `SectionTransitions.transition(update, {origin, dir, shared, color})` wraps a DOM swap. `dir:'in'`: the new view's root snapshot grows as a `circle()` clip from the click (600 ms, `cubic-bezier(.6,0,.2,1)`). `dir:'out'` with `into: () => el`: a veil in the old ground settles over the old page (the first 140 ms, `--st-veil-dur`, inside the 600 ms `--st-flood-dur`), then closes into that element's box as an arch (`clip-path: inset(… round r r 0 0)`, top corners rounded to half its width). What shrinks is colour, never a crop of the old page's text, and the hall colour retreats into its own coloured bay. `shared` pairs get `view-transition-name` only when both ends are on screen and travel above everything (600 ms, `cubic-bezier(.76,0,.24,1)`, transform only, only the new snapshot drawn, one aspect ratio on both ends). Here only the arch travels; the hall title rises in place.
- Back to the index: if the hero arch or the notes plate is on screen, it travels home and the veil closes into the thumbnail; if no arch is on screen (mid-walk), the index ground floods back from the click (or the centre for Escape / back).
- Without the View Transitions API (or with `?vt=0`): a fixed circle in the new ground scales up from the click, `update()` runs under it, and clones of the shared elements FLIP to their targets. For `out`, a cover in the old ground fades in, then closes into the target (the same arch inset).
- `archWalk()`, the arch is the wipe both ways. Beat A (1.2 vh of scroll): the arch's clip-path `path()` grows from the arch's box to past the viewport, so you walk through the door; the photo keeps the arch's exact `object-fit: cover` crop at the start. Hold (0.3 vh): "look up", the photo scales 16% about the top edge of the view while the caption is up. Beat B (the notes sheet rises, 1 vh): the window closes again, into `plate` (an arch inside the notes) as it rides up with the sheet; the crop lands exactly on the plate's cover crop, then the real plate takes over. The stage sits above the sheet (`z-index`), so the photo stays on top while the notes come in around it. The sheet carries a sticky copy of the header that takes over once the stage scrolls away (`onFrame`), so the nav never disappears and never doubles. The window's sides close first (by 22% of the rise) and its bottom edge never sits below the plate's, so the photo is a column over the plate before any notes copy scrolls in beside or under it: it never passes over text.
- The hall hero is a facade: the city's name cut across the full width (`fitTitle()` measures it at 100 px and scales it to the free width, capped at 27% of the viewport height), the door standing in front of its lower edge on a full-width floor line, and two plaques (station + lede left, "Look up" + scroll hint right). The arch height comes from the viewport, so the facade always fits the first screen.
- Index: a wall of four bays, each in its hall's ground colour with its door inside, so the colour that floods on click is the bay you clicked.
- Opening (index, about 2 s, transform/opacity only): the headline lines rise; each bay is uncovered from the floor up (a ground-coloured veil slides away, staggered 90 ms); then a bay-coloured shutter drops out of each doorway (dome first) while the photo settles from `translateY(-6%) scale(1.16)`; the numbers, outlines and labels follow.
- Resting drift: the photos are never a still. On the index, each photo drifts on a slow sine (7–9 s), easing in from 1.5 s after the opening starts (rAF writing the individual `translate`/`scale` properties, so the opening and the hover zoom still compose). On the detail page, `archWalk(els, {ambient})` breathes the hero photo and applies the same offset to the window photo, fading it out over the first 30% of the walk.
- Every animation uses only transform, opacity or clip-path. Calls are queued, so transitions never overlap.

## Adapt it (knobs)
- **Type:** `--p-font-display` (titles, plaques, the next-hall name) and `--p-font-body`. If you do share a title (`name: 'p-title'` is styled in pattern.css), keep it `white-space: nowrap; width: fit-content; line-height: 1` on both ends and make sure its path doesn't cross the travelling image.
- **Colour:** `--p-ground`, `--p-ink`, `--p-accent` per view on `<html>` (here `html[data-theme][data-hall]`). Sample each detail ground from its own photo. The flood colour IS the next page's ground, so it must be a real colour from the subject, not a grey.
- **Pacing:** `--st-morph-dur` (500–600 ms here, the expressive ceiling; under 450 ms reads as a jump cut), `--st-flood-dur` (500–600 ms), `--st-ease-morph`, `--st-ease-flood`. `archWalk(els, {walk: 1.2, hold: 0.3, look: 0.16})` (match `.p-walk` height: 100 + walk + hold + 100 vh) sets the scroll lengths in viewport heights and the look-up zoom; `ambient: {img, scale, breath, amp, period}` sets the resting drift (keep `scale − breath − 1` above `2 × amp`, or the photo edge shows). Keep the walk ≥ 1 vh, or the door snaps open.
- **Shape:** `--p-arch-ratio` (5/7 here) and the arch radius. Swap the arch for the shape your subject owns (a bottle shoulder, a window, a frame), and use it for the thumbnail, hero, window and plate alike.
- **Content:** an index of 3–8 items, each with one strong photo (landscape, ≥1440 px, the subject centred so a portrait crop holds), a short name that fits on one line at display size, and 4 facts.
- **Never ship the demo look:** replace the Young Serif + Albert Sans pairing, the station grounds (#c49740, #74a0c8, #84a394, #a293b9) and the pale index ground #e6e4de, and don't repeat the four coloured bays. Also replace the "Concourse" copy ("Four station halls, and where to stand in each.") and the four station photographs.

## Phone, reduced motion, hidden mount
- **390:** the index becomes 2×2 bays. The detail facade stacks: the title fitted to the width, the arch (height capped by the viewport) on its floor line, then the plaque. The walk runs the same way; the plate sits above the notes text.
- **Reduced motion:** `html.p-still`. Transitions swap instantly, the walk lays out flat (hero, then the photo as a still full-bleed block, then the notes with the plate), and there's no opening.
- **Hidden mount:** the opening waits for the first visibility with a non-zero size (ResizeObserver + visibilitychange), and the walk geometry is cached on ResizeObserver and skipped at 0×0. History works with `?hall=la` / `#la` deep links and popstate (pushState is wrapped for srcdoc frames).

## Compose
- **Root:** `.st-root`. Classes use the single-letter `p-` prefix (`.p-walk`, `.p-veil`, …): check no other pattern on the page uses `p-` classes.
- **Slots:** an index of 3–8 items, each a landscape photo (≥ 1440 px, subject centred), a one-line name and 4 facts; one shape cut from the photos (the arch) used for thumbnail, hero, window and plate; a ground/ink/accent per view sampled from its photo; view routing and history in the page script.
- **Tokens:** on `.st-root`: `--p-font-display`, `--p-font-body`, `--p-ease-out`, `--p-arch-ratio`. Timing on `:root`, named `--st-*` so it never collides (the `::view-transition-*` pseudo-elements and pattern.js read it there): `--st-morph-dur`, `--st-flood-dur`, `--st-veil-dur`, `--st-ease-morph`, `--st-ease-flood`, `--st-fx/fy/fr`. The page sets `--p-ground`, `--p-ink`, `--p-accent` per view on `<html>`.
- **Per brand:** the type pair, the photos and the shape cut from them, the per-view palettes, all copy, the index layout.
- **Motion:** click transitions (600 ms flood or morph, queued), the arch walk, the index opening (≈ 2 s), resting drift. Reduced: `html.p-still`, instant swaps.
- **Owns:** the whole document during a view transition (everything on the page is snapshotted, so other patterns freeze for 600 ms), scroll over `.p-walk` (sticky stage) and history. Best as the page's router, or the only multi-view pattern on it.
- **Globals:** the `--st-*` timing on `:root`, `::view-transition-*` rules, `html[data-p-dir]`, `html.p-still`, fixed overlays `.p-veil`/`.p-flood`/`.p-cover`/`.p-clone` at z-index 9000–9001 on body; `window.SectionTransitions`, a reduced-motion matchMedia listener, `document.startViewTransition` (`?vt=0` turns it off). The arch walk's `destroy()` removes its listeners. The demo page adds scrollRestoration, pushState/popstate, click and keydown handlers.
- **Budget:** 416 KB assets, no WebGL; at 4× CPU throttle longest task 0 ms, 3.2% dropped frames (index (1440×900, 2 runs; 390×844) opening ≤ 1.1% dropped, scroll ≤ 3.2% dropped, no long tasks; hall view with the arch walk (?hall=la / #la, 1440 2 runs; 390) opening ≤ 2.2%, walk scroll ≤ 2.2% dropped, worst frame 34 ms, no long tasks. Click view transitions not measured (snapshot-based, compositor-driven). Shared machine at load ≈ 5.).
## PALETTE-SOURCE
The four photographs: the ochre wall of Los Angeles Union Station (#c49740), the blue centre of the Cincinnati half-dome (#74a0c8), the green of the Grand Central ceiling (#84a394) and the violet shadow of the Washington vaults (#a293b9). Dark grounds are the same hues taken down to near-black.

## Credits
All photographs by Carol M. Highsmith, Library of Congress, public domain (via Wikimedia Commons). Graded as one set and cropped.
- `hall-la.webp`: Union Station interior, Los Angeles, California. https://commons.wikimedia.org/wiki/File:Union_Station_interior,_Los_Angeles,_California_LCCN2013633341.tif
- `hall-cin.webp`: Cincinnati Union Terminal 22. https://commons.wikimedia.org/wiki/File:Cincinnati_Union_Terminal_22.jpg
- `hall-gc.webp`: Interior, Grand Central Station, New York, New York. https://commons.wikimedia.org/wiki/File:Interior,_Grand_Central_Station,_New_York,_New_York_LCCN2010630085.tif
- `hall-dc.webp`: Union Station, Washington, D.C. https://commons.wikimedia.org/wiki/File:Union_Station,_Washington,_D.C_LCCN2011634972.tif
- Fonts: Young Serif and Albert Sans (SIL Open Font License, Google Fonts).
