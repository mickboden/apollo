# Copy

Words are part of the design. Most AI-looking pages give themselves away in the copy before the layout.

## Rules

1. **Few words, specific and true.** Say the thing. "Three meetings today, one review due at four" beats "Stay on top of your day".
2. **Name concrete details instead of adjectives.** "The label leans in by 2px" is better than "delightful micro-interactions".
3. **No process talk in audience copy.** No rounds, labs, scores, iterations or "we tested eight ideas". That belongs to the team.
4. **No claims that aren't true.** If it was not handmade, don't say handmade. If there is no number, don't invent one.
5. **Sound like a person.** Short sentences. Sentence case. A little humour where the context allows; calmer on professional pages (a CV, a pitch).
6. **No filler subtitles.** A subtitle that repeats the title in more words is noise. Delete it and let the heading carry.
7. **No exclamation marks** in interface copy.
8. **Controls say what they do.** "Copy titles", not "Submit". Errors say what went wrong and how to fix it.

### Cut it (round 7)

The rater's note on a tool-library app: "too much non sense text". On a vet Refine: "typical ai patterns". Before handover, read every line aloud and delete the ones that say nothing: taglines that could sit on any brand ("Where craft meets calm"), cute lines acting out the brief, a sub-paragraph repeating the headline, captions on obvious pictures, invented numbers, "how it works" steps nobody needs. Keep what a visitor needs to decide or act. **A page is too long when the rater would scroll past half of it:** a phone home screen says what it is for and shows the one thing to do, nothing else. When in doubt, cut; [ai-patterns.md](ai-patterns.md) items 11–12.

## Tone

Personality words in a brief ("theatrical", "playful", "bold", "warm") shape the **visual voice**: the imagery, the crop, the type, the one bold move. The copy stays appropriate to the audience and the purpose. A garden shop asked to feel theatrical gets a dramatic photograph and a stage-like hero, not "your soil takes the stage". Over-literal copy is the fastest way to make a page read as AI-made (critic rule `literal-personality-copy`).

**Copy-appropriateness check,** for every headline and CTA:
1. Would the brand's real customer service team say this sentence to a customer? If it only works as a pun on the brief's word, cut it.
2. Does it name a concrete thing (a product, a date, a price, a place)? Puns and metaphors with nothing concrete fail.
3. Is the register right for the purpose? A booking confirmation, a receipt or an error is plain, whatever the brand personality.

Over-literal examples to avoid: "theatrical" → "your soil takes the stage", "the grand finale of spring"; "playful" → "let's get this party started!"; "bold" → "dare to be different"; "cosmic" → "out-of-this-world savings".

**Emails** get their character from imagery and hierarchy (one strong photograph, one headline, one CTA), not from volume: more blocks, more puns and more exclamation lines make an email more generic, not more characterful ([email.md](email.md)).

## Words that mark text as AI-written

The linter fails on these in markup (rule `filler-copy`): seamless, seamlessly, elevate, unlock, empower, effortless, effortlessly, supercharge, revolutionize, revolutionise, cutting-edge, game-changer, next-level, delve, unleash.

Also avoid: "in today's fast-paced world", "whether you're X or Y", "take it to the next level", "a testament to", "it's not just X, it's Y", "say goodbye to", "look no further", "harness the power of".

## Structure

- Headings: what it is, in as few words as possible.
- A lede, if any: one sentence with one concrete fact.
- Meta lines (author, date, reading time): one quiet line, never removed entirely if the person relies on it.
- Lists: parallel, short, no trailing period on fragments.

## Humanizer

If the `humanizer` skill is installed (find it with `cli.mjs locate humanizer`), run its pass over any audience-facing text longer than a paragraph before hand-over.

## Length

**Data and utility screens: labels, not sentences.** A dashboard, a settings page or an app screen is read in glances. Name things in two or three words ("Needs air", "5 rooms", "Offline since 07:40"), put units in the column head instead of every cell, and cut helper text that restates the label. Explanations live behind a tooltip, an info link or the empty state. Keep one short sentence only where a choice has a consequence the label can't carry ("Deleting removes the history for every school"). `cli.mjs density --type dashboard` counts helper sentences (`verbose-copy-note`, `verbose-copy`; density.md). Critic rule `verbose-data-copy`.

When the person says "too much text", cut by about a third, keep every concrete fact, and show it again. Do not cut the facts and keep the adjectives.
