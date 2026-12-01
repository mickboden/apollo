---
name: r5-01-scroll-landing
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Landing page for Sunnyrind, our juice. I want the scroll to tell the story, from the tree to the bottle, and the whole thing should feel sunny and fresh, like opening the fridge on a summer morning. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Sunnyrind presses blood oranges, lemons and pink grapefruit from two family groves in eastern Sicily within 24 hours of picking, and bottles the juice cold-pressed and unpasteurised. Every bottle is stamped with the grove and the day its fruit was picked. (Fictional.)
- Audience: people who buy good juice at delis and farm shops, and the cafés that stock it.
- Main action: find a stockist near you, or order a mixed crate of 12 bottles (€42).
- Content to include: the three juices, picked to bottled in 24 hours, the two groves and the family behind them, the grove-and-day stamp, where to buy.
- Personality: sunny, fresh and generous.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
