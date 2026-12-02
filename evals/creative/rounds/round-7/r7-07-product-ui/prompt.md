---
name: r7-07-product-ui
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
The on-air screen for Quillon, our radio station's studio software. The presenter has it on a screen next to the mic while they're live. They need to see at a glance what's playing, how long until they have to talk, what's next and who's waiting on the phone line, without reading. The studio's quite dim when we're on air. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Quillon is the studio software of a small independent city radio station (Radio Larkhill, 94.6 FM). It runs the playout and shows the presenter everything they need while they're live. The countdown to the next time the presenter has to speak is the most important number in the room. (Fictional.)
- Audience: presenters and producers on live shows, glancing at the screen between talking, often in a dim studio, sometimes doing the evening show alone.
- Main action: know at a glance what's playing, how long until the mic goes live, what's next, and pick up a waiting caller.
- Content to include: mic state (live or off); the track playing now with time remaining (e.g. 2:47 of 3:58) and the intro/outro talk-over time; the next 6 items in the running order (tracks, a jingle, an ad break of 2:30 at 19:30, a news bulletin at 20:00 that can't move); the show's clock (19:12:34) and how far the show is over or under time (+0:40); 3 callers waiting with name, topic and how long they've waited; studio messages from the producer; levels for mic and playout.
- Personality: calm, exact and steady under pressure.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
