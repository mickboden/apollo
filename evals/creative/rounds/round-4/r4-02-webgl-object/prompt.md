---
name: r4-02-webgl-object
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Make the website for Arvo Bell Foundry with a real-time 3D bell as the hero, one you can turn and strike, that feels like an actual heavy bronze object rather than a model. The rest of the page should live up to it. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Arvo Bell Foundry casts tuned bronze bells, from hand bells to carillon bells weighing two tonnes, in sand moulds the way it has for 140 years. Every bell is tuned on a lathe until it hits its note to a hundredth of a semitone. (Fictional.)
- Audience: architects, churches and private collectors commissioning a bell.
- Main action: request a commission quote.
- Content to include: the bells and their notes, how a bell is cast and tuned, sizes and lead times.
- Personality: heavy, exact and warm.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
