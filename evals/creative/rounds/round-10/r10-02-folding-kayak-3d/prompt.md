---
name: r10-02-folding-kayak-3d
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Launch page for the Pleatwater One, our folding kayak. Scroll should unfold it in 3D: it starts as a backpack, the pleats open out, the ribs click in, and by the end it's a boat sitting on the water. People should feel how light and clever it is. Then they preorder. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Pleatwater makes one folding kayak, the Pleatwater One, cut from a single sheet of corrugated polypropylene that folds along 34 pleat lines. It packs into a 78 × 40 × 22 cm backpack and goes from bag to water in about 6 minutes, with no tools. (Fictional.)
- Audience: city people without a garage or a roof rack, travellers, first-time kayak buyers; phone and laptop.
- Main action: preorder from the first run (pick a colour: harbour orange or reed green; €200 deposit).
- Content to include: 3.9 m long, 11.8 kg, takes up to 120 kg; the bag fits in a car boot, a train luggage rack or a hallway cupboard; tested for 20,000 fold cycles; seat, footrest and a two-piece paddle included; €1,290, deposit €200, first run of 500 ships in May; 3-year warranty, free fold-line repair for the first year.
- Personality: clever, light and outdoorsy.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
