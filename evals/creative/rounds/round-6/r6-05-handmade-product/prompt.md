---
name: r6-05-handmade-product
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Product page for our Fieldbook notebook. Everything we make is sewn and bound by hand in our little workshop and I want the page to feel like that too, made by hand, not like a tech shop. People should be able to pick a cover and paper and add it to the basket. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Fennick Bindery is a three-person workshop that sews and binds notebooks by hand. Its best seller is the Fieldbook: a cloth-covered notebook with an exposed, hand-stitched spine so it lies completely flat. Every Fieldbook is signed in pencil on the last page by the person who bound it. (Fictional.)
- Audience: people who write and sketch by hand and are happy to pay for something made well.
- Main action: choose a cover colour and paper, and add the Fieldbook to the basket.
- Content to include: the Fieldbook (£38), five cloth covers (moss, rust, ink, oat, clay), 192 pages of 120 gsm cotton paper in plain, dotted or lined, A5, the exposed spine that lies flat, how it is made, the signature on the last page, delivery in 3–5 days.
- Personality: warm, tactile and unfussy.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
