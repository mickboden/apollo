---
name: r8-03-poster-editorial
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Website for Flickerquay, our silent film festival. Every year we get an artist to make the poster, and I want the website to feel like that poster came alive, big type, really graphic, nothing like a normal festival template. People need to see what's on which night and buy tickets. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Flickerquay is a four-night silent film festival in an old harbour warehouse, where every film is shown with a live score played by a different band or musician in the room. The musicians never get to see the film before the night, so every score is part improvised and never played the same way twice. (Fictional.)
- Audience: film lovers, music fans and people looking for an unusual night out in the city, mostly 20s to 50s; many first see it on a phone.
- Main action: see what's on each night and buy tickets.
- Content to include: dates 13–16 May; the programme: Thu 13 Sunrise (1927) with a string trio, Fri 14 The Passion of Joan of Arc (1928) with a choir of 12, Fri 14 late Safety Last! (1923) with a brass band, Sat 15 Man with a Movie Camera (1929) with an electronic duo, Sat 15 afternoon The Kid (1921) for families with a solo piano, Sun 16 Nosferatu (1922) with an organist and percussion; tickets €16, €9 for the family screening, a festival pass €52; doors 19:00, films 20:00; the warehouse address on the harbour; a bar run by a local brewery.
- Personality: graphic, playful and a bit theatrical.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
