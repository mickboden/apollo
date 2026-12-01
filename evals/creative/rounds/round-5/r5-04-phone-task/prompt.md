---
name: r5-04-phone-task
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the Wavelet app. The thing parents do most is book a catch-up lesson when their kid has missed one, and I want to tap through that from start to finish on a phone. On a desktop, show it sensibly, not stretched. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Wavelet runs children's swimming lessons in small groups at five local pools, by level: Ripple, Splash, Dive and Stroke. A missed lesson turns into a credit that can be used at any of the five pools within six weeks. (Fictional.)
- Audience: busy parents with one to three children in lessons.
- Main action: book a catch-up lesson: pick the child, see their credit, choose a pool and a time that fits the child's level, confirm.
- Content to include: this week's lessons for each child, catch-up credits and when they expire, each child's progress towards their next level badge, the five pools.
- Personality: cheerful, reassuring and quick.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
