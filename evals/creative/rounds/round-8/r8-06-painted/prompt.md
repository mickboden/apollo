---
name: r8-06-painted
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Website for Wrenhallow, our little walled garden. Our head gardener paints a watercolour map of the garden every season, showing what's flowering where, and visitors love it more than anything. I'd like the site to feel like that map, painted, not a template with a few stock photos. People mostly want to know what's in flower this week, when we're open, and to buy tickets. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Wrenhallow is a two-acre walled garden behind an old rectory, run by a charity and four gardeners, with a kitchen garden, a long double border, a pond and a glasshouse. The head gardener paints a new watercolour map every season, and a chalkboard at the gate lists the five things that are best this week. (Fictional.)
- Audience: garden lovers, older couples, families at weekends and painters and photographers; many plan the visit on a phone the evening before.
- Main action: see what's in flower this week and the opening times, and buy tickets.
- Content to include: best this week: the double border (asters and late dahlias), the medlar tree in fruit, the glasshouse salvias, the pond's last water lilies, the pumpkin wall in the kitchen garden; open Wed–Sun 10:00–17:00, March to October, last entry 16:00; adults €9, children free, members free; the tea room with cake from the kitchen garden's produce; dogs on leads welcome on Wednesdays; step-free paths except the pond steps; the garden's history in three lines.
- Personality: gentle, curious and a little old-fashioned.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
