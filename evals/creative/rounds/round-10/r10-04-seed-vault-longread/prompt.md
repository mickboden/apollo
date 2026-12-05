---
name: r10-04-seed-vault-longread
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Feature page for our next long-read in Fieldnote Quarterly: "The Seed Counter", about the woman who has counted and catalogued 41,000 seed varieties in a mountain seed vault. It should read like a beautiful magazine feature you want to finish, with the pictures doing a lot of the work. At the end people can subscribe. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Fieldnote Quarterly is an independent print and online magazine about land, food and the people who look after them. "The Seed Counter" profiles Ines Varga (invented), who has run a small seed vault in a disused mountain railway tunnel for 22 years; the tunnel stays at −18 °C, and every variety is re-grown every 15 years so the seeds stay alive. (Fictional.)
- Audience: thoughtful readers aged 25 to 65, gardeners, food people; half read on a phone on the commute.
- Main action: read to the end, then subscribe (print + online €48 a year, online only €24).
- Content to include: the article text (about 1,200 words: write it, in a calm reported voice, with three sections: the tunnel, the counting, the re-growing); pull quotes from Ines ("A seed is a letter that hasn't been opened yet."); key numbers (41,000 varieties, 22 years, −18 °C, a re-grow every 15 years, 300 varieties re-grown each summer); by-line (words by Tom Ashdown, photographs by Lena Morrow, both invented); reading time; related stories (two links).
- Personality: calm, curious and precise.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
