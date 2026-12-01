---
name: r5-07-refine-cheap
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
This is my grooming salon's website. Honestly, it looks cheap. Can you make it look properly designed?

The current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Wagtail Grooming Parlour is a family-run dog grooming salon in a former corner shop, doing full grooms, bath-and-brush, puppy introductions and nail trims. Every dog gets its photo on the "fresh fluff" wall in the window after its groom. (Fictional.)
- Audience: dog owners in the neighbourhood, many with nervous or first-time dogs.
- Main action: book a groom.
- Personality: warm, cheerful and careful.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
