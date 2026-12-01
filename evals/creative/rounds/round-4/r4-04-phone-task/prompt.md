---
name: r4-04-phone-task
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the Morrin phone app. The main thing people do is borrow a tool, and I want to be able to actually tap through borrowing a drill from start to finish, not just see one screen. On a desktop, show it sensibly, not stretched. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Morrin is a neighbourhood tool library: members borrow drills, ladders, sanders and pressure washers for a few days instead of buying them. Tools are picked up from lockers at the local library branch. (Fictional.)
- Audience: renters and first-time homeowners doing small jobs.
- Main action: borrow a tool: find it, pick the days, choose a pickup locker and confirm.
- Content to include: tools available now near you, your current loans and their return dates, the pickup lockers.
- Personality: friendly and practical.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
