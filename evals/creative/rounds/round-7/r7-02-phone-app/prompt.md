---
name: r7-02-phone-app
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the Tinkershed app. It's for borrowing tools from our neighbourhood tool library instead of buying a drill you use twice a year. Someone opening it for the first time should get what it's for and what to tap within a few seconds. I want to tap through borrowing something on a phone, start to finish. And please give it some character, the last few apps I saw all looked the same. On desktop just show it sensibly. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Tinkershed is a neighbourhood tool library: members borrow drills, ladders, sanders and garden tools for a few days instead of buying them, and pick them up from a locker outside the library shed. Every tool has a little logbook where borrowers leave a tip for the next person ("the blue drill bit is for tiles"). (Fictional.)
- Audience: people in a city neighbourhood, many renting, doing a one-off job at home; many have never used a tool library.
- Main action: borrow a tool: find it, pick the days, confirm, then see the locker number and pickup code.
- Content to include: about 140 tools in categories (drilling, cutting, garden, ladders, cleaning, decorating); availability per tool (free now, back on Thursday); borrowing is free for members, €4 per day for a few big tools (carpet cleaner, tile cutter, pressure washer); up to 4 tools at a time; your current loan (a cordless drill, due back Saturday); pickup from locker 1–24 with a 4-digit code; the tool's logbook tips; the membership is €20 a year.
- Personality: handy, neighbourly and a bit cheeky.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
