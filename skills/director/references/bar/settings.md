# Settings screens · the bar

Good settings screens are lists, not forms: grouped rows with a label (and optional one-line description) on the left and exactly one control aligned on the right, grouped under short section headings inside a constrained width (roughly 600-1100px). Navigation is a sidebar or overview list that opens subpages, each titled with the exact label that led to it; advanced options sit behind an expander or subpage instead of crowding the first view. Saving is explicit and safe (a save bar for unsaved changes) or instant with no Save button at all, never both.

**Weak versions do:** one long full-width form of stacked text inputs with labels above; a Save button at the very bottom of a tall page; every setting in its own heavy card with an icon in a coloured circle; toggles for multi-choice options and radio buttons for on/off; vague labels like "Manage" or "Configure" and settings that duplicate system options.

## macOS System Settings · Apple user guide
<https://support.apple.com/guide/mac-help/change-system-settings-mh15217/mac>

- **Type:** The Apple system face (SF Pro) at small desktop sizes; bold pane title, regular row labels, grey secondary text and section headers.
- **Grid:** Two panes: a sidebar of categories (search field on top, account at the head) and a detail pane of inset rounded groups, each row label left, control right.
- **Density:** Medium: roughly 8-15 rows visible per pane, groups separated by small gaps rather than rules.
- **Imagery:** Small rounded-square category icons in solid colours in the sidebar; the guide page shows the real window as a screenshot.
- **Colour:** System grey surfaces with white or dark-grey grouped panels; colour lives only in the sidebar icons and the system accent on controls.
- **Ground:** light
- **Motion:** Panes switch instantly; subpages slide in with a back chevron.
- **Signature move:** Colour-coded category icons in the sidebar against an otherwise colourless detail pane.
- **Borrow:** Give each settings category a small solid-colour glyph tile for fast scanning, and keep the detail pane monochrome.

## GNOME HIG · Boxed lists (libadwaita preferences)
<https://developer.gnome.org/hig/patterns/containers/boxed-lists.html>

- **Type:** The GNOME UI sans (Adwaita Sans in recent releases, Cantarell before); row title regular, subtitle smaller and dimmer, group titles bold.
- **Grid:** Rounded "boxed" lists inside a column with a minimum and maximum width so it adapts from phone to desktop; multiple lists act as sections.
- **Density:** Comfortable rows with title plus subtitle and at most two controls; navigation rows end with a forward arrow.
- **Imagery:** Symbolic monochrome icons only, kept light so they never dominate the row.
- **Colour:** Light or dark neutral window ground, list boxes one step lighter, hairline separators between rows; the user's accent colour on switches and selected states.
- **Ground:** light
- **Motion:** Expander rows open in place to reveal sub-rows; subpages slide.
- **Signature move:** A catalogue of predefined row types (switch, combo, entry, spin, property, expander, button rows) so every setting is one row with one obvious control.
- **Borrow:** Define a small set of row types and make clicking anywhere on a row operate its single control.

## Windows app settings guidelines (WinUI / Fluent)
<https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings>

- **Type:** Segoe UI Variable through the Fluent type ramp; section headers set in the BodyStrong style, card headers regular with a lighter description line.
- **Grid:** A full-window, scrollable page constrained to about 1000-1100px; stacked SettingsCards each with icon, header, description and a right-aligned control.
- **Density:** One setting per card with small gaps between cards; sub-options hidden in SettingsExpanders one level deep.
- **Imagery:** Fluent line icons at the start of each card; the guide illustrates with real screenshots of entry points and page layout.
- **Colour:** Mica or neutral layered background with slightly lighter card surfaces and subtle strokes; system accent on toggles and links.
- **Ground:** light
- **Motion:** Expanders reveal nested cards with a short height animation and chevron rotation.
- **Signature move:** An About expander at the bottom whose collapsed row shows the app name, icon and version, with links and dependencies inside.
- **Borrow:** End the settings page with a collapsed About row (name, version) that expands to feedback and legal links.

## Linear · Account preferences docs
<https://linear.app/docs/account-preferences>

- **Type:** Inter with Linear's small UI scale (around 13-15px), headings in a heavier weight, descriptions in a secondary grey.
- **Grid:** Docs page with left nav and a centred article; its screenshot shows the product's settings: a left sidebar of account and workspace sections and a narrow centred content column of grouped rows.
- **Density:** Grouped rows, each a label with a one-line explanation and a right-aligned dropdown or toggle (default home view, name display, first day of week).
- **Imagery:** Real product screenshots of the settings view embedded in the docs.
- **Colour:** The product's near-black or white neutral surfaces, grey hairlines and a single indigo accent.
- **Ground:** dark
- **Motion:** None in the docs; in the app, changes apply instantly with no Save button.
- **Signature move:** Settings save on change, so the page is just a calm list with no form chrome.
- **Borrow:** Apply low-risk preferences instantly and drop the Save button; reserve confirmation for destructive actions only.

## Shopify App Home · Settings template (Polaris)
<https://shopify.dev/docs/api/app-home/latest/patterns/templates/settings>

- **Type:** Polaris' admin type scale (Inter); section headings in semibold with a subdued subheading explaining what the group controls.
- **Grid:** A narrow page (inlineSize small) of stacked section cards; nested sections give each connected account or tool its own header with status badge and action.
- **Density:** Medium: text fields, choice lists and selects grouped per card, link rows with title, description and trailing chevron for sub-settings.
- **Imagery:** None; icons only for help and navigation chevrons.
- **Colour:** Light grey admin ground with white cards; critical tone reserved for the Reset action, badges for connection status.
- **Ground:** light
- **Motion:** A contextual save bar appears with Save and Discard as soon as the form changes; resets confirm in a modal; saves confirm with a toast.
- **Signature move:** The save bar replaces a bottom Save button, so unsaved changes are always visible and protected wherever you scroll.
- **Borrow:** Explain each settings group in a one-line subheading and surface Save/Discard in a sticky bar only when something changed.
