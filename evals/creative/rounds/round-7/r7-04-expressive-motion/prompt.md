---
name: r7-04-expressive-motion
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Page for Skein, our touring show about starling murmurations. I want people to land on it and just stare for a second, like when you see one for real, thousands of birds moving as one. Big motion, 3D if it helps, something people send to friends. It still needs the dates and cities and a way to get tickets. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Skein is a touring immersive exhibition about starling murmurations: a dome where a flock of 30,000 simulated starlings swirls overhead and reacts to the people standing underneath. When the crowd moves together, the birds tighten into one shape; when people scatter, so does the flock. (Fictional.)
- Audience: people who go to immersive shows and science museums, families at weekends, and people who share things that look amazing.
- Main action: pick a city and date and buy tickets.
- Content to include: what Skein is in one line; the tour: Rotterdam 6–28 Feb, Copenhagen 12 Mar–6 Apr, Glasgow 24 Apr–18 May, Lyon 5–29 Jun; tickets €18 adult, €11 child, €48 family; 40-minute sessions every hour from 10:00 to 20:00; three facts about real murmurations (each bird watches its seven nearest neighbours; flocks can be 100,000 strong; nobody leads); made with an ornithology lab.
- Personality: awe-struck, curious and alive.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
