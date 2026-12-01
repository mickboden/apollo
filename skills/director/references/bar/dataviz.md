# Data visualisation · the bar

The best data pieces lead with one unmistakable visual claim, then let the reader dig: a headline chart readable in five seconds, direct labels on the marks instead of legends, and a restrained palette where colour encodes exactly one variable. Text and chart share one typographic system (small 11-14px sans labels, a stronger face for titles), axes and gridlines are hairline-grey, and interaction (time scrubbing, search, hover) answers the obvious next question rather than decorating.

**Weak versions do:** a grid of default library charts in rainbow categorical colours; legends far from the data; heavy gridlines, 3D or donut charts with no takeaway title; dark "dashboard" glow styling for a story chart; tooltips as the only way to read values.

## Reuters Graphics · Drowning in plastic
<https://www.reuters.com/graphics/ENVIRONMENT-PLASTIC/0100B275155/>

- **Type:** Reuters' Knowledge face for headlines and labels with Source Sans Pro for body (both in the page CSS); headline around 3.5rem, body 1-1.25rem at 1.5.
- **Grid:** A Bootstrap-style 1140px container for text, interrupted by full-width scrollytelling scenes and image-led graphics that break the column.
- **Density:** One number and one picture per screen; short captions drive the scroll, with the dense material (a Sankey of where bottles end up) saved for late.
- **Imagery:** Rendered piles of plastic bottles sized to the real cumulative count for an hour, a day, a month and a year, set beside the Eiffel Tower and Manhattan for scale; opens with a video.
- **Colour:** Warm off-white sections (#f4f1ee) and white with charcoal ink and greys; the bottles provide the only real colour.
- **Ground:** light
- **Motion:** Scroll-stepped progression where each time frame replaces the last and the pile visibly outgrows the landmark.
- **Signature move:** Turning an abstract rate (about a million bottles a minute) into a physical pile next to a landmark everyone knows.
- **Borrow:** Express a big number as accumulated physical stuff beside a familiar reference object, stepping up the time frame on scroll.

## Our World in Data · Grapher
<https://ourworldindata.org/grapher/life-expectancy>

- **Type:** Playfair Display for titles and Lato for everything else, including axes and labels (verified); UI text mostly 12-14px at 1.33-1.5.
- **Grid:** A self-contained chart frame: title and subtitle on top, Table / Chart / Map tabs, the plot, a time slider, then sources and download in a footer row.
- **Density:** One chart per page, but dense in function: entity picker, log/linear toggle, time range and map view all live inside the frame.
- **Imagery:** None beyond the chart and choropleth map.
- **Colour:** White ground, deep navy ink (#1d3d63) with steel blues (#426591, #577291) for UI; a categorical palette for lines and a sequential ramp for the map; a single red (#ce261e) for emphasis.
- **Ground:** light
- **Motion:** A play button animates the time slider; transitions between chart and map are quick and functional.
- **Signature move:** Line ends carry direct country labels and the title states the measure in plain words, so there is almost never a legend to decode.
- **Borrow:** Package every chart as a portable unit (plain-language title, subtitle with units, chart, source line) and label the marks directly.

## earth :: wind, weather and ocean map
<https://earth.nullschool.net/>

- **Type:** Noto Sans with M PLUS 1 (verified), used tiny (about 10-13px) for a collapsible control menu and a readout of the value under the cursor.
- **Grid:** No page layout at all: the globe fills the viewport and controls sit in a corner menu.
- **Density:** One image carries millions of data points; text is reduced to a few lines.
- **Imagery:** An orthographic or flat projection of the earth with thousands of animated particle trails showing wind or ocean currents over a coloured scalar field.
- **Colour:** Near-black ground (#000005); white particle streaks over a perceptual ramp for the chosen variable (wind speed, temperature, pollution).
- **Ground:** dark
- **Motion:** Continuous particle flow that encodes direction and speed; drag to rotate, scroll to zoom.
- **Signature move:** Motion is the data: you read wind direction and strength from the flow before reading any number.
- **Borrow:** When the data is a field, animate it as flow on a dark ground and hide every control until asked for.

## The Pudding · Film dialogue by gender
<https://pudding.cool/2017/03/film-dialogue/>

- **Type:** Futura PT for titles and labels with Merriweather for body (loaded via Typekit); chart annotation is small, 9-13px, often uppercase.
- **Grid:** A narrow essay column that alternates with full-width charts and an interactive film explorer.
- **Density:** Very high in the charts (around 2,000 screenplays plotted as individual marks), low in the prose between them.
- **Imagery:** No photos; histograms and dot distributions of films by share of dialogue, plus a searchable per-film breakdown.
- **Colour:** Near-white ground (#f7f7f7) with dark grey ink; a single blue (rgb 0,145,230) and a single teal-green (#00deaa) carry the two genders throughout every chart.
- **Ground:** light
- **Motion:** Charts rebuild on scroll and filter; hovering a mark reveals the film.
- **Signature move:** Every film is one mark, so the reader can find their favourite film inside the distribution that makes the argument.
- **Borrow:** Plot the full population as individual marks and add search, so the reader locates themselves (or something they know) in the data.

## Gapminder Tools · Bubbles
<https://www.gapminder.org/tools/>

- **Type:** A humanist sans (Lucida Sans Unicode / Lucida Grande stack in the Vizabi CSS); axis labels and the indicator pickers sit directly on the axes.
- **Grid:** Chart fills the frame; indicator selectors on the axes, a colour/region legend and search on the right, play and timeline along the bottom.
- **Density:** Some 200 countries as bubbles at once, encoding four variables (x, y, size, colour) plus time.
- **Imagery:** None; the bubble chart is the image, with a small world-region map doubling as the colour legend.
- **Colour:** White ground; Gapminder's four world-region hues (cyan, lime, coral-red, yellow) as the only colour, so geography reads at a glance.
- **Ground:** light
- **Motion:** Pressing play animates two centuries of change, bubbles drifting across the log axis; trails can be switched on for chosen countries.
- **Signature move:** A huge pale year number sits behind the plot, so time is always legible while the bubbles move.
- **Borrow:** Put the current state of the controlling variable (year, phase, filter) as a giant faint watermark behind the chart.
