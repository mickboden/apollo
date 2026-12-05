---
name: r10-03-kite-festival-poster
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Poster for the Gullhaven Kite Festival. I want a big bold poster that moves like a windy day: the kites pulling on their lines, the type tugged around by the wind, colour everywhere. It has to work as the website's first screen and as a phone screen people share. Below it, just the essentials and a ticket button. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: The Gullhaven Kite Festival is a two-day kite festival on the dunes of a small seaside town, now in its 31st year. The giant show kites (a 30 m octopus, a whale and a squad of 12 stunt kites) only fly when the wind is between 10 and 35 km/h, so the programme is posted on the morning. (Fictional.)
- Audience: families, kite fliers who travel for it, photographers; most see it shared on a phone.
- Main action: buy a day ticket or a weekend pass.
- Content to include: 22–23 August, the North Dunes, 10:00–19:00; day ticket €8, weekend €12, under 12 free; the giant kites, the stunt-kite team flying to music at 15:00, a night-flight with LED kites on Saturday at 21:30, kite-making tent for kids; free shuttle bus from the station every 20 minutes; bring a windproof layer.
- Personality: loud, joyful and windswept.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
