---
name: r8-04-phone-app
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
Design the Skerrie app for our island ferry. Most people open it on the quay or in the car queue, often in wind and sun, so it has to be quick and obvious: when's the next boat, is there room, buy a ticket, show it at the ramp. I want to tap through buying a return with a car, start to finish, on a phone. It shouldn't look like every other transport app. On desktop just show it sensibly. Output ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Skerrie runs the small car ferry between a mainland harbour and two islands, with crossings of 25 and 50 minutes. The boat only takes 18 cars, so the app shows how many car spaces are left on each crossing, and the crew scan tickets on the ramp with a phone. (Fictional.)
- Audience: islanders commuting, holiday visitors who have never taken the ferry, and delivery drivers; often in a hurry, outdoors, in bright light.
- Main action: buy a return ticket with a car: pick the route and crossings, passengers and vehicle, pay, then show the ticket QR at the ramp.
- Content to include: routes Harrowmouth – Inchmorrow (25 min) and Harrowmouth – Fallay (50 min); about 9 crossings a day each way; car spaces left per crossing (e.g. 11 left, 3 left, full); adult €7.50 single, child €3.80, under 5 free; car €24 single, campervan €41, bike €2; returns are double; islander discount 50%; a live note when a crossing is delayed by weather; your saved car (a blue estate, plate KN19 TRA); the ticket QR and the boarding time 20 minutes before departure.
- Personality: plain-spoken, salty and reassuring.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
