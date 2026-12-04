---
name: r8-07-refine-sloppy
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
This is our dance school's website. A parent who does web stuff made it for us years ago from a template and we've been adding bits ever since. It looks sloppy now, everything's a different size and nothing lines up. Can you make it look less sloppy and more like a school people would want to send their kids to (and come to themselves)?

The current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Marrowby School of Dance is a family-run dance school in a town-centre former chapel, teaching ballet, tap, contemporary and street dance to children from 3 and adults of any age. Every new pupil gets a free first class, and parents can watch the last ten minutes of every children's class through the gallery window. (Fictional.)
- Audience: parents of young children looking for a first dance class, teenagers, and adults who want to start or go back to dancing; most look on a phone.
- Main action: find a class that fits (age, style, day) and book a free first class.
- Personality: lively, warm and encouraging.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
