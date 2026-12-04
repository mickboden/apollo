---
name: r8-05-dense-ui
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
The main screen for Kilnwise, the software our shared pottery studio uses to run the kilns. The technician lives in it all day: which kilns are firing and how hot they are right now, what's queued for each, whose pots are on which shelf, and anything that's gone wrong. It's packed with information but should never feel cluttered. Make the main screen and let me move a firing to another kiln. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Kilnwise is the kiln-scheduling software of a shared pottery studio with 140 members and six electric kilns, from a small test kiln to a big 300-litre one. A firing can't be stopped or opened once it's over about 600 °C, so the screen has to make clear which kilns are locked and when each one will be cool enough to open. (Fictional.)
- Audience: the studio technician at a desktop all day, and the studio manager checking in on a laptop; both know ceramics, neither wants to dig through menus.
- Main action: see the state of every kiln at a glance and move a queued firing to another kiln.
- Content to include: six kilns (Big Bertha 300 L, Kiln 2 and 3 at 120 L, Kiln 4 at 80 L, the raku kiln, the 20 L test kiln); for each: state (idle, loading, firing, cooling, locked), current temperature (e.g. 1,184 °C of 1,240 °C target, cone 6), the firing curve so far against the plan, time to peak and time until safe to open; the queue of 14 firings over the next three days with type (bisque, glaze, raku, test), member name, shelves used and kiln; one alert (Kiln 3 thermocouple reading 30 °C off); member shelf space used this month; energy used today in kWh.
- Personality: exact, warm and unflappable.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
