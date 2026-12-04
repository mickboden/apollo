---
name: r9-02-watch-3d
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Launch page for the Coriol 38, our first watch. As you scroll I want the watch to come apart in front of you, layer by layer, so you see the 168 parts and how the rotor winds the spring, and then it clicks back together. Make it feel like looking through a loupe. It has to let you reserve one from the first batch. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Coriol makes one automatic wristwatch, the Coriol 38, with a see-through back and a movement assembled by hand from 168 parts. The rotor that winds it is cut from a single piece of meteorite-iron-coloured steel, and the watch keeps running for 72 hours off your wrist. (Fictional.)
- Audience: people who like mechanical things, people buying a big present, and first-time buyers of a serious watch; laptop and phone.
- Main action: reserve a watch from the first batch of 300 (pick strap, pay a €200 deposit).
- Content to include: 38 mm steel case, 10.4 mm thick, sapphire front and back; automatic movement, 168 parts, 28,800 beats per hour, 72-hour power reserve; water resistant to 100 m; two dials (chalk, ink) and three straps (steel bracelet, black leather, olive canvas); €1,450, deposit €200, first batch of 300 ships in March; 5-year warranty and free first service.
- Personality: precise, quiet and a bit obsessive.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
