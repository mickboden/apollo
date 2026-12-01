---
name: r4-07-refine-sloppy
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
This is my bike shop's website. Can you make it look less sloppy?

The current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Harlow & Finch Cycle Works is a two-person bike repair workshop under a railway arch, doing services, wheel builds and same-day puncture repairs. They lend a loan bike while yours is in the shop. (Fictional.)
- Audience: commuters and weekend riders in the neighbourhood.
- Main action: book a service.
- Personality: friendly and dependable.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
