---
name: r6-02-phone-task
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the Spinlot app. People open it to grab a washing machine in their building's laundry room and then forget about it until it tells them the wash is done. I want to tap through booking a machine on a phone, start to finish. Someone who's never seen it should get what it's for straight away. On desktop just show it sensibly, not stretched. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Spinlot runs the shared laundry rooms in apartment buildings: residents book a washer or dryer from their phone, pay from their building credit and get a message when their load is done. If you don't collect your laundry within 15 minutes of it finishing, the next person in the queue gets a nudge and you get a gentle reminder, never a fine. (Fictional.)
- Audience: residents of a 60-flat building, from students to retirees, often booking with one hand while carrying a basket.
- Main action: book a machine: see which washers are free now, pick one and a programme (quick 30 min, normal 60 min, heavy 90 min), confirm, then see the time left on your running wash.
- Content to include: the building's 4 washers and 2 dryers with what each is doing right now, your upcoming bookings, your building credit (€12.40) and price per wash (€2.50) and dry (€1.50), booking a later slot today or tomorrow.
- Personality: friendly, plain and quick.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
