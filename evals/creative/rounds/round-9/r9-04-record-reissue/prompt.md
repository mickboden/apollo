---
name: r9-04-record-reissue
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Campaign page for our first reissue, Night Ferry by the Alma Reyes Quintet. I want it to swing: big type, colour, the record cover blown up, things moving to the rhythm as you scroll through the story of how we found the tapes. It should look like a 60s Blue Note sleeve that came alive, not a museum. People preorder the LP. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Brassmoor Records reissues lost jazz records from the 1960s on heavy vinyl, from the original tapes, with new liner notes. Their first reissue, 'Night Ferry' by the Alma Reyes Quintet, sold 400 copies in 1964 and was found as a box of tapes in a ferry company's basement. (Fictional.)
- Audience: record collectors and jazz fans aged 25 to 70; most arrive on a phone from a social post.
- Main action: preorder the LP (black vinyl €32, or the ferry-blue edition limited to 1,000 for €38).
- Content to include: the story in four beats (recorded in one night in 1964 in Lisbon; 400 copies pressed, the label folded; the tapes found in 2023 in a ferry company basement in a box marked 'Night Ferry'; restored from the original tapes); the tracklist (Side A: Night Ferry, Tagus Blue, Seven Bells; Side B: Salt on the Rail, Alma, Last Boat Home), total 41 minutes; 180 g vinyl, gatefold with new liner notes and unseen photos; ships 14 March; listen to a 60-second clip of the title track.
- Personality: loud, swinging and graphic.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
