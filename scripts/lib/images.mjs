// Wait for a page's images before a screenshot (eval sheets, bar compare): lazy images are made eager,
// then every <img> (and CSS background image found on the page) gets until timeoutMs to load or fail,
// and web fonts get what is left of it. Returns counts, so a shot can say when an image never arrived.
export const IMAGE_TIMEOUT_MS = 10000;
export async function waitForImages(page, { timeoutMs = IMAGE_TIMEOUT_MS } = {}) {
  return page.eval(`(async () => {
    const imgs = [...document.images];
    for (const i of imgs) if (i.loading === 'lazy') i.loading = 'eager';
    const bgUrls = new Set();
    for (const el of document.querySelectorAll('*')) {
      const bg = getComputedStyle(el).backgroundImage;
      for (const m of bg.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)) if (!m[1].startsWith('data:')) bgUrls.add(m[1]);
    }
    const one = (i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }));
    const bg = [...bgUrls].map((u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }));
    const done = Promise.all([...imgs.map(one), ...bg]).then(() => false);
    const deadline = Date.now() + ${timeoutMs};
    const timedOut = await Promise.race([done, new Promise((r) => setTimeout(() => r(true), ${timeoutMs}))]);
    // Web fonts too, inside the same limit (fonts.ready itself waits for the load event, which a dead image host can block).
    if (document.fonts) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, Math.max(0, deadline - Date.now())))]);
    await Promise.all(imgs.filter((i) => i.complete && i.naturalWidth).map((i) => i.decode().catch(() => null)));
    const loaded = imgs.filter((i) => i.complete && i.naturalWidth > 0).length;
    const failed = imgs.filter((i) => i.complete && i.naturalWidth === 0 && (i.currentSrc || i.src)).length;
    return { total: imgs.length, loaded, failed, pending: imgs.length - loaded - failed, backgrounds: bgUrls.size, timedOut };
  })()`);
}


// Lazy images that only load on scroll (data-src / data-srcset, a lazysizes-style loader, loading=lazy):
// scroll through the page once so the page's own loader fires, then copy any data-src the loader still
// left unset (what the loader would do once the image comes near), then wait for them. Checks that read
// photos (imagery, crops) call this first, so a lazy photo is measured, not skipped.
export async function primeLazy(page, { stepMs = 160, timeoutMs = IMAGE_TIMEOUT_MS } = {}) {
  await page.eval(`(async () => {
    const de = document.documentElement; const prev = de.style.scrollBehavior; de.style.scrollBehavior = 'auto';
    const H = de.scrollHeight;
    for (let y = 0; y < H; y += innerHeight * 0.7) { scrollTo(0, y); dispatchEvent(new Event('scroll')); await new Promise((r) => setTimeout(r, ${stepMs})); }
    scrollTo(0, 0); dispatchEvent(new Event('scroll')); de.style.scrollBehavior = prev;
    for (const i of document.querySelectorAll('img')) {
      if (i.loading === 'lazy') i.loading = 'eager';
      if (i.naturalWidth) continue;
      const ds = i.getAttribute('data-srcset'), d = i.getAttribute('data-src') || i.getAttribute('data-lazy-src') || i.getAttribute('data-original');
      if (ds && !i.getAttribute('srcset')) i.setAttribute('srcset', ds);
      if (d && (!i.getAttribute('src') || i.getAttribute('src').startsWith('data:'))) i.setAttribute('src', d);
    }
    for (const s of document.querySelectorAll('picture source[data-srcset]')) if (!s.getAttribute('srcset')) s.setAttribute('srcset', s.getAttribute('data-srcset'));
    return true;
  })()`);
  return waitForImages(page, { timeoutMs });
}
