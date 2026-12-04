# AI patterns: the checklist the rater spots at a glance

The rater writes "typical ai patterns can be detected" and scores the page 2, however tidy it is. These are the patterns behind that line. Every critic and the blind judge read this list. A build that shows **two or more** of them is capped at 2 on the rater's scale; one caps it at 3. The full rule set with lint checks is [slop-list.md](slop-list.md); this page is the short version you check by eye on the 1440 and 390 screenshots.

## Look

1. **The default palette:** warm beige or cream paper, terracotta or burnt orange accent, sage green, navy and gold, purple-to-blue gradients, or near-black with one neon accent. Colours nobody chose for this brand.
2. **Glass and glow:** frosted cards, soft coloured glows behind things, a blurred gradient blob in the hero.
3. **Pill chips everywhere:** rounded tags above headlines ("New · Now booking"), pill buttons in pairs, pill filters with nothing to filter.
4. **Icon in a circle, three across:** a row of three or four feature cards, each a small icon in a tinted circle, a bold two-word title and two lines of grey text.
5. **The same card grid on every section:** rounded-corner boxes with a soft shadow, equal size, equal spacing, page after page.
6. **Gradient or two-tone headline words:** one word in italic serif or in the accent colour to make the line "designed".
7. **Generic drawn scenes:** flat vector hills, blob people, a sun, a moon and stars in one stroke weight; cartoon clipart standing in for paint or photography.
8. **Fake product shots:** a CSS or SVG drawing of the product where a real photo is needed; a stock photo that could be any brand.
9. **Numbers as decoration:** "01 / 02 / 03" step numbers, big stats rows ("10k+ happy riders") with invented figures, a fake rating bar.
10. **Small mono labels on everything:** uppercase letter-spaced mono kickers over every block ("— OUR STORY"), coordinates and timestamps as ornament.

## Copy

11. **Nonsense and filler:** lines that sound nice and say nothing ("Where craft meets calm"), invented jargon, the brand's personality words acted out ("your bike deserves to breathe"), three adjectives in a row.
12. **Too much text:** an intro paragraph, a sub-paragraph and a caption saying the same thing; FAQ, testimonials and a newsletter block nobody asked for. Cut until every line is needed.

## Motion

13. **Fade-up on scroll as the only motion:** every block slides 20px up and fades in; nothing else moves.
14. **Crossfades instead of animation:** scenes swap by fading one picture into the next; the thing the page is about never moves through the frame.
15. **A first screen that just sits there:** the motion starts on scroll or after a delay, so the first impression is a still slide.

## Structure

16. **The landing template:** hero (headline, paragraph, two buttons) → logo strip → three features → testimonial → pricing → FAQ → big footer CTA.
17. **Phone screens as shrunk desktop:** no bottom bar, the main action at the top, a long page where a sheet should open.

## How to use it

- **Critics:** before scoring, go down the list on the 1440 and 390 shots and write down every number you can point to. Two numbers cap the build at 2, one at 3 (agents/critic-bar.md, step 0b).
- **Builders:** read it before the first line of code and again before handover. Replace a pattern with a decision from the brief (a real photo, a colour the brand owns, one motion idea carried all the way), never with a tidier version of the same pattern.
- **Refine and Fix:** the job is to **remove** the patterns the start page has, not to tidy them. A Refine that keeps the card grid, the pill chips and the default palette and only aligns them is still "typical ai patterns" and scores 2. List the start page's patterns first, then show in the handover which ones are gone.
