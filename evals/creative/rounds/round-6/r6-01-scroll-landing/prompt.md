---
name: r6-01-scroll-landing
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Landing page for Owlstead, our night train. Most people land on it from an ad on their phone, so the first screen has to grab them straight away. The rest should feel like the journey, evening to morning. The main thing is getting them to pick a date and book a cabin. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Owlstead runs a night train from Amsterdam to Barcelona: board at 19:40, dinner in the dining car, wake up by the sea at 09:10. Private cabins for one to four people, with showers on every carriage. At dawn the train stops for twenty minutes at a small station in the Pyrenees so passengers can step out for a coffee on the platform. (Fictional.)
- Audience: people who are tired of flying and want the trip itself to be part of the holiday.
- Main action: look up a date and book a cabin.
- Content to include: the route from evening to morning, the cabins (solo, double, family of four) with prices from €129, €189 and €329 per cabin, the dining car, the dawn stop, how booking and luggage work.
- Personality: unhurried, romantic and a little cinematic.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
