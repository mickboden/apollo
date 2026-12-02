---
name: r6-03-dense-screen
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Operations screen for Northvane. Our technicians watch 64 offshore turbines from a dim control room on long night shifts. They need to see right away which turbines are down or running hot, and decide where to send a boat while the weather window is open. It's on a big screen all night. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Northvane operates an offshore wind farm of 64 turbines in four strings of 16, about 40 km out at sea, watched around the clock from a control room on shore. Crew boats can only sail to the turbines while the waves stay under 1.5 m, so every repair decision is a race against the weather window. (Fictional.)
- Audience: control-room technicians on 12-hour night shifts in a dimly lit room, glancing at the screen between radio calls.
- Main action: see which turbines are down or running hot and decide which ones to send a boat to while the weather window is open.
- Content to include: all 64 turbines with status (running, curtailed, fault, maintenance), power output and gearbox temperature; four turbines in fault and three running hot; wind speed; a wave-height forecast for the next 12 hours; the three crew boats (where they are, who is aboard); tonight's output against forecast.
- Personality: calm, exact and never dramatic.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
