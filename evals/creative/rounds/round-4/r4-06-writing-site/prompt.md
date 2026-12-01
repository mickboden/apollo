---
name: r4-06-writing-site
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
I need a personal site for Oren Vaal, a field recordist who writes. Mostly it is a home for the field notes: a list, and one note open to read. Keep it personal, not a portfolio template. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Oren Vaal is a field recordist who records places (glaciers cracking, night markets, empty stadiums) for films and museums, and writes short field notes about each trip. Each note comes with a 30-second clip of the place. (Fictional.)
- Audience: film sound editors, museum curators and people who like reading about sound.
- Main action: read the latest field note; secondary: get in touch for a commission.
- Content to include: a list of field notes (date, place, one-line summary), one full note open to read, a short about, contact.
- Personality: quiet, exact and curious.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
