---
name: r4-03-poster
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the event page for SINTER. It should hit like a gig poster you would tear off a wall, but still tell people when, where and how to get in. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: SINTER is a one-night festival of noise and drone music held inside a decommissioned blast furnace. The furnace has not been lit for 31 years; the festival lights it with sound instead. (Fictional.)
- Audience: young noise and electronic music fans and the local art crowd.
- Main action: get a ticket (night of 14 March, doors 21:00, tickets 28).
- Content to include: line-up of six acts with set times, the venue and how to get there, what to bring (earplugs are handed out at the door).
- Personality: raw, loud and a little dangerous.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
