---
name: r9-01-glass-furnace
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Page for Molten Row, our glassblowing taster evenings. I want the scroll to feel like making your piece: the heat hitting you when the furnace door opens, gathering a glowing blob on the pipe, blowing and turning it, the colour going in, and then the wait while it cools. It should feel hot. At the end people book an evening or buy one as a gift. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Molten Row is a small glassblowing studio in an old railway arch that runs evening taster sessions where you blow your own glass. The furnace never goes out (it runs at 1,100 °C day and night), and the piece you make has to cool overnight in the annealer, so you collect it the next day. (Fictional.)
- Audience: couples on a date, friends' groups and people buying a present; most look on a phone.
- Main action: book a taster evening (pick a date and how many people) or buy a gift voucher.
- Content to include: the evening in order (arrive 18:30, safety talk and aprons, watch a demo, make your own piece with a glassblower beside you: a tumbler, a bauble or a paperweight, pick your colours, about 2.5 hours in all); €95 per person, €340 for a private group of up to 4; you collect your piece the next day after it cools overnight (or we post it for €8); ages 16 and up, closed shoes, cotton clothes; the next six evenings with places left (e.g. 4 places, 1 place, one full); gift vouchers valid for 12 months.
- Personality: hot, hands-on, a little dangerous, but welcoming.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
