---
name: r10-01-berry-farm-app
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Phone app for Berrywick Farm, our pick-your-own. People should open it at the gate and know straight away what's ripe today and where to go, then pay for what they picked without queueing at the hut. It should feel like a sunny morning in the fields, not a supermarket app. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Berrywick Farm is a family pick-your-own fruit farm on 40 acres, open June to October. Fields open and close through the day as rows get picked out, so the farm posts what's ripe each morning at 8. (Fictional.)
- Audience: families with small children, couples at the weekend, jam makers who come every week; all on a phone, often one-handed with a punnet in the other hand.
- Main action: see what's ripe today and which field it is in, then weigh and pay at the end (scan the punnet at the weighing station, pay by card in the app).
- Content to include: today's fruit (strawberries field 3, raspberries field 5, gooseberries field 2 closing at 14:00, blackcurrants not yet ripe); prices per kg (strawberries €6.50, raspberries €9, gooseberries €5, blackcurrants €7); a simple field map with the car park, the hut, toilets and the tractor ride (every 30 min, free); punnets €1 deposit; open 9:00–18:00, last entry 17:00; "picked out" warnings when a field closes; dogs on leads only in the orchard.
- Personality: sunny, generous and a bit muddy.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
