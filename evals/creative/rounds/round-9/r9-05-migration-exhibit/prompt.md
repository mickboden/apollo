---
name: r9-05-migration-exhibit
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Microsite for our exhibition The Long Way South. Scrolling should feel like flying the route with the birds: leaving the Arctic in autumn, crossing the sea, the stops on the way, the desert, arriving in Africa, and the godwit that flew 13,560 km without landing. Light and full of air, not a textbook. At the end people book timed tickets. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: The Corvane Museum of natural history is opening an exhibition, 'The Long Way South', about birds that migrate between the Arctic and Africa. The centrepiece is a single bar-tailed godwit that flew 13,560 km without stopping, tracked by a tag the size of a fingernail. (Fictional.)
- Audience: families, school groups and curious adults; phone and laptop.
- Main action: book timed tickets (pick a day and a half-hour slot; adult €14, child 4–15 €7, under 4 free, family of 4 €38).
- Content to include: the route in five stages (breeding in the Arctic tundra, leaving in August–September, the Wadden Sea stopover, crossing the Sahara, wintering in West Africa); five birds featured (bar-tailed godwit, Arctic tern, barn swallow, red knot, white stork); the record flight: 13,560 km non-stop in 11 days, tracked by a 5 g satellite tag; open 10:00–18:00, Thursdays until 21:00, closed Mondays; runs 20 March to 1 November; step-free throughout.
- Personality: airy, wondering and precise.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
