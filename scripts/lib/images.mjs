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

