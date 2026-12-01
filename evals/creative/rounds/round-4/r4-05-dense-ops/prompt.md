---
name: r4-05-dense-ops
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the main dispatch screen for Quarrow. It is dense by nature, around 40 vans live, but a dispatcher has to see the one van in trouble within seconds and do something about it. Desktop first; it should still work on a laptop. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Quarrow moves vaccines and insulin in refrigerated vans between distribution hubs and pharmacies. Every van reports its cargo temperature once a minute. (Fictional.)
- Audience: shift dispatchers who watch this screen all day.
- Main action: spot a van whose temperature is drifting out of range and act on it (call the driver, reroute, or mark the cargo for inspection).
- Content to include: about 40 vans with live cargo temperature, range, ETA and route; open alerts; today's deliveries on time vs late; hub stock levels.
- Personality: calm, clear and serious.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
