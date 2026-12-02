---
name: r6-07-refine-sloppy
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
This is our bike shop's website. It looks sloppy and kind of cheap. Can you make it look less sloppy, like a proper shop people trust with their bike?

The current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Copperspoke Cycles is a family-run bike repair shop by the station that services commuter and family bikes, builds wheels and sells refurbished second-hand bikes. Punctures are fixed while you wait, in 30 minutes, with a coffee from the machine on the counter. (Fictional.)
- Audience: commuters and families nearby who need their bike fixed fast and want a shop they can trust.
- Main action: book a service.
- Personality: straightforward, friendly and handy.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
