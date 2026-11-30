# Email craft

An HTML email is built for the worst renderer it will meet (Outlook on Windows uses Word's engine) and designed for the best (Apple Mail, Gmail apps). It has to look right in both, with images off, in dark mode and on a 320px phone. The visual bar is [bar/email.md](bar/email.md); this file is how to build to it.

## Structure

- **Tables for layout.** One outer `<table role="presentation" width="100%">` for the background, one centred inner table at **600px** (560–640 is fine) for the content. Columns are nested tables or table cells, never flex, grid, floats or `position`. Every layout table gets `role="presentation"`, `cellpadding="0" cellspacing="0" border="0"`.
- **Fluid-hybrid for phones:** the inner table is `width="100%" style="max-width:600px"`; multi-column rows use `display:inline-block` cells with `max-width` (and an Outlook-only ghost table around them) so they stack on narrow screens without relying on media queries, which some clients drop.
- **Inline CSS.** Every style that matters is inline on the element. A `<style>` block in the `<head>` is only for progressive enhancement: media queries, dark mode, hover, and resets (`body{margin:0}`, `img{border:0;display:block}`, `a[x-apple-data-detectors]` to stop iOS auto-links restyling).
- **Spacing with padding** on cells, not margins (Outlook ignores margins on many elements). Vertical rhythm from spacer rows or cell padding, set in px.
- **Size:** keep the HTML under about 100 KB; Gmail clips longer messages and hides the rest behind a link.
- **Head:** `<!doctype html>`, `lang`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<meta name="color-scheme" content="light dark">`, `<meta name="supported-color-schemes" content="light dark">`, a `<title>`, and a hidden **preheader** (the first 40–90 characters shown in the inbox; hide it with `display:none;max-height:0;overflow:hidden;mso-hide:all`).

## Type

- Live text for every headline and every sentence that matters; never text baked into an image.
- Web fonts work in Apple Mail and some others only; always give a full fallback stack (`'Brand Sans', Helvetica, Arial, sans-serif`), and design so the fallback still looks deliberate. Outlook needs the fallback set on the element (`mso-font-alt` or a conditional style) or it drops to Times.
- Body 16–18px with line-height 1.5 in px (`line-height:26px`); headlines 28–48px; nothing under 14px except the legal footer (12px). Left-aligned body; centre only short lines.

## Buttons

**Bulletproof buttons:** a link styled as a button that works with images off and in Outlook. A table cell with `bgcolor` and padding wrapping an `<a>` with inline `display:inline-block`, padding, colour and border-radius, or VML (`<v:roundrect>` in an `<!--[if mso]>` block) for rounded corners in Outlook. At least 44px tall, one primary action, repeated at most once lower down. Never an image-only button.

## Images

- Every `<img>` has `width` and `height` attributes, `style="display:block;max-width:100%;height:auto"`, `border="0"` and real **alt text**. Style the alt text (font, colour, size on the `<img>`) so the images-off view still reads as designed.
- **Images-off fallback:** many clients block images by default. The email must make sense with every image missing: live-text headline, `bgcolor` on cells behind images so blocks keep their colour, alt text that says what the picture shows.
- Host images at absolute `https://` URLs; 2× resolution for sharpness, compressed. No background images without a VML fallback for Outlook; no SVG (patchy support), no video (use a still with a play glyph linking out). Animated GIF only if the first frame works alone (Outlook shows only that).

## Dark mode

- Clients do one of three things: nothing, invert only light backgrounds (Gmail app partial inversion), or full inversion (some Outlook versions). Design for all three.
- Declare `color-scheme` (above) and add `@media (prefers-color-scheme: dark)` rules with classes for ground, ink and links; Outlook.com uses `[data-ogsc]`/`[data-ogsb]` attribute prefixes.
- Logos and icons: transparent PNGs with a subtle light outline or a version for dark grounds (swap with the dark-mode media query); avoid pure black text on transparent images that vanish on dark.
- Avoid pure `#000000` and `#FFFFFF` grounds; off-white and near-black survive inversion better.

## Outlook

- Wrap Outlook-only fixes in `<!--[if mso]> … <![endif]-->`: ghost tables for fixed widths, VML for buttons and background images, `mso-line-height-rule:exactly`.
- Set widths as HTML attributes as well as CSS. Avoid `max-width` alone, `border-radius` on images, CSS shorthand that Word misreads (write `padding-top` etc. if in doubt), and `<div>`-based layout.
- Expect 120 DPI scaling: use the `<o:OfficeDocumentSettings>` PixelsPerInch block in the head, and size in px everywhere.

## Accessibility and content

- `role="presentation"` on layout tables; real headings (`<h1>`, `<h2>`) styled inline; link text that says where it goes; contrast 4.5:1 in both themes.
- One message per email: one headline, one main action. The unsubscribe link and the postal address in a quiet footer are required.
- Plain-text alternative when the sending system supports it.

## What great brand emails do visually

- **One idea per screen** as you scroll: headline, one short paragraph, one button, then the next block. Long is fine when each block is simple.
- **A fixed ground and one accent.** The brand comes through in a confident ground colour and a single accent, not in decoration or many colours.
- **One hero image**, art-directed and cropped with intent ([imagery.md](imagery.md)), plus small product crops; never a stock photo with the headline burnt in.
- **Big live type** for the main line (36–48px), a narrow weight range, and real hierarchy instead of everything at 14px grey.
- **Structure as content:** numbered steps, a single big number, a receipt-like list or a calendar block used as the layout, instead of generic cards.
- **A designed footer:** quiet, tinted, small, but set with the same care.

## Checks for an email build

- Render it at 390, 600 and 1440 (`cli.mjs render`), in light and dark; look at the 390 shot for stacking.
- Render a copy with every `src` removed (images off) and look at it: it must still read and keep its colour blocks.
- Lint passes; no flex, grid, `position`, external CSS or JavaScript in the email markup (they are stripped or break).
- In the eval track the email is shown centred in a page; build the email itself exactly as above inside that page.
