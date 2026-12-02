---
name: r6-06-portfolio
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Portfolio site for our landscape architecture studio. We have six projects we're really proud of. It should feel calm and confident and let the projects breathe. The people who hire us look at a lot of these, so it has to stand out without shouting. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Studio Halm is a four-person landscape architecture practice that designs public squares, schoolyards and gardens that collect rainwater and grow wilder over time. The studio returns to every project five years after it opens and photographs it again from the same spot. (Fictional.)
- Audience: city planners and private clients who look through a lot of studio portfolios before shortlisting.
- Main action: look through the projects and get in touch.
- Content to include: six projects (a rain-garden square, 2021, 4,800 m²; a schoolyard turned into a small forest, 2022; a riverside park on a former quay, 2019; a rooftop meadow on a bus depot, 2023; a cemetery extension, 2020; a private walled garden, 2024), each with year, place, size and one line on the idea; the five-years-later photos; the studio and its approach; contact.
- Personality: calm, confident and grounded.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
