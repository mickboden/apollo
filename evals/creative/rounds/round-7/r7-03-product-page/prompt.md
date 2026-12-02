---
name: r7-03-product-page
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Product page for our Harbel rolltop backpack. It's the only thing we make and the page has to sell it, so the bag itself needs to look great, people want to see it properly before they spend that much. Let them pick a colour and a size and add it to the cart. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Harbel is a two-person company that makes one product: the Harbel Rolltop, a waxed-cotton rolltop backpack sewn in a small factory in Portugal, made for commuters who cycle to work in the rain. Every bag comes with a tin of wax and a lifetime repair promise: send it back torn and it comes back fixed, free. (Fictional.)
- Audience: city commuters, often on a bike, who'd rather buy one good bag for ten years than a cheap one every year.
- Main action: pick a colour and a size and add the bag to the cart.
- Content to include: the Harbel Rolltop at €189 (20 L) and €209 (28 L); colours: field green, black, sand and rust; waxed cotton outside, recycled ripstop lining, a padded sleeve for a 16" laptop, leather straps and a brass buckle; waterproof in a downpour; weight 1.1 kg; the lifetime repair promise and the tin of wax; free delivery in 2–4 days and 60-day returns; three short customer quotes.
- Personality: sturdy, honest and quietly proud.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
