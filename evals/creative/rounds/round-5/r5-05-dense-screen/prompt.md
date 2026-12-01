---
name: r5-05-dense-screen
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the main screen of the Ventry dashboard. It covers six schools and about 180 classrooms, so it's dense, but a site manager has to spot the rooms that need air right now and deal with them fast. Desktop first; it should still work on a laptop. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Ventry puts sensors in classrooms that report CO2, temperature and humidity every two minutes, across a trust of six schools. When a room passes 1,500 ppm CO2, the site manager can send an 'open the windows' nudge to the small display in that room. (Fictional.)
- Audience: site and facilities managers at the trust, who keep this screen open all day.
- Main action: find the rooms with high CO2 right now and act on them (nudge the teacher, log a ventilation fault, or book a caretaker visit).
- Content to include: about 180 rooms across six schools with live CO2, temperature and humidity; open alerts; today's trend per school; rooms with repeat problems this week; sensors offline.
- Personality: calm, clear and practical.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
