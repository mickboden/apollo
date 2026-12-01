---
name: r5-06-editorial
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Can you design the web version of our feature story? It's a long, quiet read. The design should get out of the way but still feel special, like a really well made magazine. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Tidewright is an independent quarterly magazine about the people who keep coastal crafts alive. Each issue has one long feature; this one is about the last three net menders of Brixholm harbour, who work in a loft above the fish market. (Fictional.)
- Audience: readers who love slow, well-made magazines.
- Main action: read the story; at the end, subscribe to the print edition (€36 a year, four issues).
- Content to include: the feature "The last net menders of Brixholm" (write it, about 1,500 words: the three menders, the loft above the fish market, the knots and needles, why the trade is fading, what happens when they stop), pull quotes, four to six photographs, byline and reading time, the print subscription.
- Personality: calm, patient and quietly proud.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
