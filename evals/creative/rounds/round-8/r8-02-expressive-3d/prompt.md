---
name: r8-02-expressive-3d
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Launch page for the Scarn Talus, our new trail shoe. The sole is a 3D-printed lattice that's soft in some places and stiff in others, and it's honestly the whole story, so I want people to see it in 3D, turn it, see it squash and spring back. Make it a page people send each other. It still has to let you preorder a size. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Scarn is a small trail-running brand from a mountain town; its first shoe, the Talus, has a midsole printed as a lattice of thousands of tiny cells, soft under the heel and stiff under the toes for climbing. Every pair is printed to order, and the lattice is tuned to the runner's weight band, so the preorder asks for your weight as well as your size. (Fictional.)
- Audience: trail and mountain runners who read gear reviews and care how things are made, plus people who share good product launches.
- Main action: preorder the Talus: pick a size and weight band and reserve a pair.
- Content to include: the Talus at €229; sizes EU 38–47; weight bands (under 60 kg, 60–75 kg, 75–90 kg, over 90 kg); 268 g per shoe (EU 42); 6 mm drop; 4 mm lugs; about 21,000 lattice cells; soft under the heel, stiff at the toe; printed to order, ships in 3 weeks; first 500 pairs in March; recyclable sole sent back for a €30 credit; a short line from a test runner.
- Personality: precise, restless and a little wild.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
