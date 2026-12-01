---
name: r5-03-painted-poster
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Can you make the page for our picture book fair? It's for kids and their parents, so it should look like it fell out of a picture book: painted, joyful, a bit wonky in a good way. But parents still need to find the times and how to get there at a glance. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Muddle Hill Picture Book Fair is a two-day picture book fair in an old apple orchard and its village hall, with illustrators drawing live, readings under the trees and a swap tent where children trade books. Every child gets a blank passport that each illustrator they meet stamps and doodles in. (Fictional.)
- Audience: families with children aged 3 to 9, and local primary schools.
- Main action: get free tickets (Saturday 6 and Sunday 7 June, 10:00 to 17:00; free but ticketed).
- Content to include: the programme for both days (about six events with times), the four illustrators, the passport, how to get there (bus 42 from the station, parking at Muddle Hill Farm), what to bring (a picnic, wellies if it has rained).
- Personality: joyful, warm and a little silly.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
