---
name: r7-05-handmade-brand
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Website for Gullsby's, our ice cream place on the seafront. My mum still paints the flavour boards by hand every morning and I want the site to feel like that, painted and made by people, not like a chain. People mostly want to know what flavours there are today and when we're open, and some order a tub to pick up. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Gullsby's is a family-run ice cream parlour on a seafront promenade, making every flavour in the back kitchen in small batches since 1987. The flavour board is repainted by hand every morning, and one flavour a day is invented by whoever's turn it is in the family. (Fictional.)
- Audience: families and day-trippers on the promenade, locals who come back every week, often looking on a phone.
- Main action: see today's flavours and opening hours, and order a tub to pick up.
- Content to include: today's 12 flavours (e.g. salted butter caramel, strawberry and black pepper, sea buckthorn sorbet, brown bread, mint stracciatella, today's family invention "Grandad's fig & honey"), which are vegan; one scoop €3, two €5.20, a 500 ml tub to take home €9.50; open 11:00–21:00 April to October, weekends only in winter; the address on the promenade; the story of the family and the painted board.
- Personality: sunny, warm and a bit silly.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
