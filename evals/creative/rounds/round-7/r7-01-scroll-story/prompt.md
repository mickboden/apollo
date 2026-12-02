---
name: r7-01-scroll-story
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Page for Brinelight, our night paddling trips. I want it to tell the evening as you scroll, like a little film: you push off at sunset, it gets dark, and then the water starts glowing every time your paddle goes in. It should feel like being out there. At the end people pick a night and book seats. Most of them come from Instagram on their phone. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Brinelight runs guided night kayak trips on a sheltered sea lagoon where the water glows blue-green from bioluminescent plankton every time a paddle or a hand moves through it. Trips only run on the darkest nights around the new moon, and the guide switches off every light for the last twenty minutes so the glow is the only light there is. (Fictional.)
- Audience: couples and groups of friends in their 20s to 40s looking for something they have never done before; most arrive from a social post on their phone.
- Main action: pick a night and book seats.
- Content to include: the evening in order (meet at the boathouse at 20:30, safety talk, paddle out at sunset, the dark, the glow, the twenty minutes with no lights, back at 23:15); single kayak €69 and double kayak €119; no experience needed, ages 12 and up; the next eight trip nights with seats left (e.g. 14 seats on one, 2 on another, one sold out); what to wear; what happens if the weather turns (free move to another night).
- Personality: hushed, magical and a little adventurous.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
