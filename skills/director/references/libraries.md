# Libraries, fonts and real 3D: pinned and wired

Hand-rolled scroll and WebGL code is where pages break (frozen reveals, pins that drift, canvases blank after a hidden mount). Use the libraries the studio sites use, at these versions, wired as below. All load from public CDNs with no key. [kit/starter.html](kit/starter.html) is a working page with all of it (Lenis + ScrollTrigger pin and scrub, a real CC0 Poly Haven model lit by a CC0 HDRI, poster frame, resize and hidden-mount safety, off-screen pause, reduced motion); it passes `cli.mjs mount` and `render`. Copy the wiring, never its look.

## Pinned versions

| Library | Version | Load |
|---|---|---|
| GSAP + ScrollTrigger (+ SplitText, free since 3.13) | 3.15.1 | `https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js`, `…/dist/ScrollTrigger.min.js`, `…/dist/SplitText.min.js` |
| Lenis (smooth scroll) | 1.3.30 | `https://cdn.jsdelivr.net/npm/lenis@1.3.30/dist/lenis.min.js` and `…/dist/lenis.css` |
| Three.js | 0.187.0 | importmap: `"three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js"`, `"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"` |

Pin the exact version in the URL (never `@latest`); a page must render the same next month. Use `HDRLoader` (`three/addons/loaders/HDRLoader.js`): `RGBELoader` is deprecated in this release. Use a library only for what it is good at: GSAP for timelines and scroll-linked motion, Lenis only on long story or marketing pages (never on apps, forms or pages with inner scrollers), Three only when the Direction has a real-time object or space.

## Wiring rules (each one broke a judged page)

- **One clock.** Drive Lenis from GSAP's ticker and update ScrollTrigger on Lenis's scroll event: `lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);`. Two loops make pins jitter.
- **The first screen is visible at load.** Reveal-on-scroll is for content below the fold; the hero and its type are on screen without a scroll (`cli.mjs scroll` fails reveals that never fire).
- **Hidden mount and resize.** Pages are mounted in hidden 0×0 frames and resized later (round 7's WebGL page came up blank). Size canvases from their element with a `ResizeObserver`, skip a 0×0 size instead of locking it in, and call `ScrollTrigger.refresh()` when the document resizes. `cli.mjs mount` is the gate.
- **Poster frame under every canvas.** A still of the object (or a CSS stand-in in its colours) sits under the canvas; the live canvas fades in over it once loaded. No WebGL, a failed load and reduced motion all leave a finished picture, never a blank box.
- **Pause off screen.** An `IntersectionObserver` stops the render loop when the canvas is out of view; cap the pixel ratio at 2 (`Math.min(devicePixelRatio, 2)`).
- **Reduced motion.** Under `prefers-reduced-motion: reduce`: no Lenis, no scrubbed or looping motion, content shown in its final state, the 3D object still at its best angle; ScrollTrigger pins may stay, as layout.
- **Frame for the aspect.** Fit the camera to the object for the current aspect (further back on a portrait phone) on every resize, or the object is cut at 390.
- **The opening is cheap.** Load models and HDRIs behind the poster frame, compile and fade in after; `cli.mjs motion --opening` fails jank in the first two seconds ([three-d.md](three-d.md), "A smooth opening").

## Real fonts

Google Fonts (`https://fonts.googleapis.com/css2?family=…&display=swap`) and Fontshare (one family per `<link>`: `https://api.fontshare.com/v2/css?f[]=general-sans@400,500&display=swap`, then `https://api.fontshare.com/v2/css?f[]=gambetta@401&display=swap` for its italic; free for commercial use, no key) both serve real families by URL. Fontshare adds faces Google lacks (Satoshi, General Sans, Cabinet Grotesk, Clash Display, Gambetta, Zodiak, Erode, Sentient, Switzer, Boska, Tanker, Ranade). The overused-font lint still applies: a face is chosen for this brand (style.md), not because it is free and familiar. Load only the weights used. Fontshare quirks, seen in round 9: a request with two `f[]=` families silently drops or swaps families, `400i` is not an italic code (italic is the weight + 1: `401`, `501`), and a request can answer with other families than asked; so request one family per link, and check the CSS names the family you asked for (`curl -g '<url>' | grep font-family`, `-g` because of the brackets). The lint flags a multi-family or `400i` Fontshare URL.

## Real 3D materials

`cli.mjs assets search "<object>" --kind model|hdri|texture` finds CC0 models, HDRIs and PBR textures (Poly Haven; Khronos sample models when their licence is CC0) and prints the files. Poly Haven glTFs reference textures by relative path: pass the printed `urlMap` to `LoadingManager.setURLModifier`, copy it whole (a missing entry renders that part white), and read the `.gltf` node names: some files hold variants side by side (a clean and a dirty pair) and you keep one. When no model of the product exists, model the silhouette yourself and dress it in real PBR textures (`--kind texture`: diffuse, normal, roughness/ARM maps), or let a real photograph be the hero ([three-d.md](three-d.md)).
