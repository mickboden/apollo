---
name: r10-05-marina-berth-board
tags: [creative]
runs: 1
max_turns: 160
timeout_seconds: 6000
---
Berth board for Saltmark Marina's harbour office. It's the screen the harbour master has open all day: a map of the pontoons with every berth coloured by who's in, who's arriving and who's leaving, today's tides along the top, and the visiting boats waiting to be given a berth. Dragging a boat onto a free berth should be the main thing. Make it calm and readable at a glance, like a good chart, not like a generic admin dashboard. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Saltmark Marina is a 180-berth marina in a tidal estuary. The outer pontoon (E) dries out at low spring tides, so boats deeper than 1.6 m can only be put there around high water. (Fictional.)
- Audience: the harbour master and two staff, on a desktop in the office and sometimes a tablet on the pontoon.
- Main action: allocate an arriving visitor to a free berth that fits (length, draught, and the tide at its arrival time), and see the day at a glance.
- Content to include: pontoons A–E (A and B residents, C and D mixed, E visitors and drying); about 20 named boats with length and draught (for example "Merlin" 9.8 m, 1.4 m draught; "Saorsa" 12.1 m, 1.9 m); today's tides (high water 06:12 and 18:40, low 12:25, 4.8 m range); 6 visitors expected today with ETAs; nightly fee €3.20 per metre; a warning when a boat's draught doesn't fit a berth at its ETA; a search for a boat by name.
- Personality: calm, nautical and exact.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts or Fontshare (api.fontshare.com) only.
- Scripts: write your own inline. If you need a library (for example three.js, GSAP or Lenis), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts, images and the 3D assets below.
- Images: real photographs are allowed, hotlinked by absolute URL: from images.unsplash.com or images.pexels.com (free licences), or CC0 / public-domain photos from Wikimedia Commons (upload.wikimedia.org) or found through Openverse. At most 8 photos per page, each requested at most 2400px wide and under about 800 KB, and credit each one (author, licence and source page) in an HTML comment next to it. 3D models, HDRIs and textures may be hotlinked from dl.polyhaven.org (CC0) or the Khronos glTF sample models on raw.githubusercontent.com (CC0 ones only), credited in a comment. Inline SVG, CSS and data: URIs are fine too. No local image files.
- Responsive from a 390px phone to a 1440px desktop.
