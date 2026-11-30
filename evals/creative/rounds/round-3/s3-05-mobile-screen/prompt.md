---
name: s3-05-mobile-screen
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the main screen of the "Traitis" phone app. Phone first; on a desktop show it sensibly, not stretched. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Traitis rents out decommissioned lighthouses as holiday homes. It is family-run, now in its third generation. (Fictional.)
- Audience: birdwatchers.
- Main action: book a stay.
- Content to include: the lighthouses, availability and getting there by boat.
- Personality: futurist.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
