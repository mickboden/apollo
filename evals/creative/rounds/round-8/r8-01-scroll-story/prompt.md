---
name: r8-01-scroll-story
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Page for Aloftry, our sunrise balloon flights. I'd love it to tell the morning as you scroll, from standing in a dark wet field while the balloon fills with fire, to lifting off without feeling it, to floating over the fog at sunrise in total silence. People should almost feel lighter. At the end they pick a morning and book. Lots of people buy it as a present, so that has to be easy too. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Aloftry flies small hot-air balloons at sunrise over a river valley that fills with morning fog, with at most eight passengers in the basket. Passengers help inflate the balloon in the dark field before take-off, and the flight is so quiet between burns that you can hear dogs barking in the villages below. (Fictional.)
- Audience: couples, families with grown-up children, and people buying a once-in-a-lifetime present for a parent or partner; many look on a phone, some on a laptop at work.
- Main action: pick a morning and book seats, or buy a gift voucher.
- Content to include: the morning in order (meet in the field at 05:15, help lay out and fill the balloon, lift off around sunrise, about an hour in the air, landing wherever the wind takes you, a toast and breakfast, back at the meeting point by 09:30); €245 per person, €880 for a private basket for up to 4; gift vouchers valid for two years; ages 8 and up, you need to stand for an hour; flights only go when the wind is right, and about one in three gets moved, free, to another morning; the next eight flying mornings with seats left (e.g. 6 seats, 2 seats, one full); what to wear (flat shoes, a hat, layers).
- Personality: calm, light and quietly thrilling.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
