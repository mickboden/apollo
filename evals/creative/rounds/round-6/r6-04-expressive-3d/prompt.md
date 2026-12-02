---
name: r6-04-expressive-3d
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Launch page for Strata, our new synth. When people land on it I want them to go 'woah'. Make the sound visible, big motion or 3D, the kind of page people send to each other. It still has to say what Strata is and let you pre-order. Sound on click is fine. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Halvard Instruments makes Strata, a desktop hardware synthesizer: eight voices, one big central dial with a ring of light that draws the current waveform, and four stacked wave layers you morph between by turning the dial. The ring of light around the dial shows the sound as you play it, so you can see a chord before you hear it. (Fictional.)
- Audience: musicians and producers who follow synth launches and share the ones that look amazing.
- Main action: pre-order Strata (€1,190, shipping in March).
- Content to include: what Strata is in one line, the dial and the light ring, the four morphing layers, eight voices, the specs (eight voices, four layers, 37-key-compatible MIDI, USB-C and CV, aluminium and walnut), price and shipping, pre-order.
- Personality: bold, playful and precise.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
