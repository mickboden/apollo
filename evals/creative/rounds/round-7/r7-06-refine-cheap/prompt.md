---
name: r7-06-refine-cheap
tags: [creative]
runs: 1
max_turns: 120
timeout_seconds: 4500
---
This is our vet practice's website. Honestly it looks cheap and a bit of a mess, like we made it ourselves in 2010 (we did). Can you make it look less cheap and less sloppy, so people feel they can trust us with their pets?

The current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.

This is an unattended evaluation run. Nobody will answer questions or rate a board. Where you would ask the person for facts, use the facts below. Every other decision (concept, direction, references, dials) is yours as the designer: make it and continue. Do not push, deploy or publish anything.

Facts:
- Brand: Pebbleford Vets is an independent, family-owned veterinary practice in a market town, treating cats, dogs, rabbits and small pets, with three vets and five nurses. Nervous animals can come in through a separate quiet door and wait in a room with no other animals. (Fictional.)
- Audience: pet owners in the town and nearby villages, from first-time puppy owners to people with elderly cats; many look on a phone, some in a hurry because something's wrong.
- Main action: book an appointment, or call fast in an emergency.
- Personality: calm, kind and capable.

Output rules:
- One self-contained file, ./out/index.html, under 250 KB, with its CSS and JS inline.
- Fonts from Google Fonts only.
- Scripts: write your own inline. If you need a library (for example three.js or GSAP), load one pinned version from cdn.jsdelivr.net or unpkg.com; nothing else external apart from fonts and images.
- Images: real photographs are allowed. Link them directly from images.unsplash.com or images.pexels.com (free licences), at most 8 per page, each requested at most 1600px wide (for example ?w=1600) so each stays under about 500 KB, and credit each one (photographer and source page) in an HTML comment next to it. Inline SVG, CSS and data: URIs are fine too. No other image hosts, no local image files.
- Responsive from a 390px phone to a 1440px desktop.
