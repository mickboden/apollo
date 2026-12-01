---
name: r4-01-motion-landing
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
We need a landing page for Kessa Aero. The kites are the whole story, so when you land on the page it should feel like they are flying, and the scroll should carry that movement through. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Kessa Aero builds tethered power kites that fly figure-eights 300 metres above the sea and generate electricity through their tether. Its test field is a disused airfield on a windy headland. (Fictional.)
- Audience: harbour authorities and coastal councils looking for local renewable power.
- Main action: book a site assessment.
- Content to include: how a kite makes power, the test flights so far, what a site needs, and the team.
- Personality: calm and powerful.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
