---
name: r5-02-3d-object
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Product page for the Nocta star projector. People should be able to turn it around in 3D and switch it on to see what it projects. That moment is the whole sell. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Nocta makes a home star projector: a matte ceramic dome on a walnut base that throws an accurate night sky, 60,000 stars and the Milky Way, onto a bedroom ceiling. You can set it to the sky over any place on any night, for example where and when you were born. (Fictional.)
- Audience: adults buying a considered gift, and amateur stargazers.
- Main action: buy one (€249, ships in 3 days).
- Content to include: the projector in 3D, what it projects (stars, Milky Way, moon phase), the sky-of-a-date feature, specs (22 cm tall, LED light source, silent with no fan, 8-hour sleep timer, USB-C), what is in the box.
- Personality: quiet, wondrous and precise.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
