# Findings: what a power user and a designer would say

A ranked list from going through the whole app on 29 December 2026: every preset, every slider of the
visuals (Crystal 2D and Spectrum only partly), the shared effects, the menu, the toolbar and the phone view. Most of it was measured with
`scripts/audit.mjs`, which draws every setting with the clock stopped and compares the pictures.
The top of each list matters most. When something is done, move it to **Done** with one line.

There was no graphics card on the machine that did this, so anything about speed still has to be measured
on a real one (marked "speed: to be measured").

## Open: bigger things

| # | What is wrong | Why it matters | Suggested fix |
|---|---|---|---|
| 2 | The Simple menu shows none of the newest things: Endless zoom, Drift, Echo. | Someone new never finds out they exist. | One row "Surprise me" or Endless zoom in place of Wrap onto. Captain J chooses. |

## Open: smaller things

| # | What is wrong | Suggested fix |
|---|---|---|
| 5 | In Mirror Room, Block Hall and Crystal Cave, Shift and drag tips the whole room over; looking round is a plain drag. | Let both look round, and leave tipping to the slider. |

- **Leaving Kiosk stays on the last look of the show**, as Performance does. Someone who was working on a look may expect it back.

## Done in this round

- **Plain Gears, CAD Assembly and Gear Blueprint** each have their own gears; they were the same ones, drawn differently.
- **Measurements in gear drawings** are taken at different places (tips of the teeth, pitch circle, inner circle), so they no longer all say ø40.
- **The rim of the ring shapes** (Wrap onto, Knot and further) is clean; fine patterns had loose colored dots there.
- **Silk Rope** has no black points any more.
- **Drawing Board** has its first lines while it is still fading in, so nothing was changed there.
- **CAD Lines and Inventor's Sketch** have thicker lines that can be seen across a room, and their own gears instead of the ones in Gear Blueprint.
- **Clockwork Band** is lighter; its gears were lost in the dark.
- **Lotus Mandala** (where a phone starts) is darker and calmer, with thinner white rings.
- **The line with keys at the start** has a dark background, so it can be read on clouds, and waits until the welcome card is closed.
- **Tiny Jellyfish** is the new name of Nursery (Jellyfish), which was easy to mix up with Jelly Nursery.
- **One Aurora over the city** instead of two that looked the same: City under Northern Lights stays, because it also lives. Lights over the City is gone.
- **Keep trail color** (Spirograph) is gone: it gave the same picture as Trails stay for at 100. A look saved with it on opens with Trails stay for at 100.
- **Trail strength** (Flow Field) is gone. It did nothing any more: Trails stay for does its job.
- **A computer starts on Sky Gardens** instead of Flow Field's large, blurry dots. Another one: change `COMPUTER_STARTS_ON` in `src/main.js`. The background of a website still starts on Flow Field.
- **Every visual opens on a preset.** Before, about half kept the sliders of the visual before it, while the menu named a preset that wasn't the one on screen. To carry colors or zoom along, lock that section (🔒).
- **Metaballs** opens on the new Lava Lamp instead of a mostly white picture. The noise in the middle of the balls is gone, and there is a Ball size slider and a second new preset, Neon Drops.
- **Rows that wait for another setting are dimmed**, and hovering over one says what it waits for (84 rows on Kaleidoscope).
- **Presets named after a color have that color** (Violet Gate, Gold Tunnel, Copper Lines, Forest Ripple, Ice Spokes and others), with five new palettes: Gold, Copper, Violet, Forest, Ice. Older palettes have names that say what they look like.
- **Sliders that did nothing now work:** Color spread (Spiro Flow, Star Spin), Center strength and Dark lines (Kaleidoscope), Spirograph loops (Spiro Flow).
- **Stars are stars** in Spirograph, Spiro Flow and Star Spin; they were lumpy pentagons. Flow Field's ring is round.
- **Reaction: Cell Split** no longer dies out.
- **Phone:** the bottom row has 7 buttons of thumb size instead of 11 narrow ones; "Mix" is now "Settings". The other four are in Settings → Visual & Presets.
- **Words:** "visual" instead of "shader", a kinder message when a file can't be read, and a welcome hint made for phones.

- **Phones held upright:** the Orb, Spiro Knot and Fireworks fit the width instead of being cut off at both sides.
- **Lobby Safe** can be seen now (it was nearly black).
- **Undo my changes to this preset** did nothing on the built-in presets, because the originals were changed along with them. It works now.
- **A color is one row with a color picker**; ▸ unfolds its red, green and blue for drift and MIDI.
- **Clearer names:** Slideshow (was Auto-play), Invisible hand (Auto mouse), Keep turning (Auto spin), Ripples by themselves (Auto ripples), Drift speed from the music (Auto drift speed). Auto stays the button that lets sliders wander.
- **Look-alikes have their own idea now:** Rainbow Thread is triangles, Hex Morph a blue whirl, Solix Pulse contour lines, Chain Reaction crackles in autumn colors, Fine Watch is many small gears, Mirror Globes three big violet lamps, Tiny Jellyfish (then Nursery) small ones in light water, Trill Bloom glowing rings, Printed Ink paper tubes. Saved looks and links keep the look they were saved with.
- **Life and Cyclic** have six more presets; **Code Rain and Smoke** react to a click.
- **Performance and Kiosk play the presets as they were made**, not with someone's half-finished changes.

### From using it as a lobby, a DJ and a first-time phone visitor

- **The menu is much shorter.** Settings that wait for another one are folded away in Look & Colors, Effects and Text & Logo until they work; **Show … more settings** unfolds them. A closed section says what is inside, and has a dot while something in it is on.
- **Shows cut things off.** A visual played four presets and a glimpse of a fifth, and its life ended too early: Mandala was a nearly black screen for 20 seconds. Now each visual gets three presets for their full time and one life that lasts just as long.
- **Shows always played the same presets.** When a visual comes round again it goes on with its next ones, so a lobby sees them all in a day.
- **Calm wasn't calm between looks.** Going from one preset to the next sent rings and patterns racing past for 5 seconds. Now it is a plain fade, with about a fifth of the movement. Fractals, Life and Particles also move more quietly there.
- **No preset flickers dangerously.** `scripts/flicker.mjs` counts how often parts of the picture go from dark to light; more than 3 times a second over a quarter of it is unsafe, and the busiest preset (Helix Tunnel) has 1.2.
- **Ripple Layers turned nearly white in full bloom.** It keeps its colors now.
- **Phone:** words under the signs, buttons of thumb height, Help reads out what you tap, a section opened at the bottom moves into sight, the notepad fits when the phone lies on its side, and messages no longer cover the fps line.
- **Text without words:** switching on Show the text opens the notepad, instead of showing nothing.
- **Bright colors keep their color** in Metaballs, Ripple Layers, Wormhole, Ribbons and Star Spin (Captain J: "Keep it easy on the eyes"). Pink, gold and blue used to end up pure white, yellow or cyan. Saved looks on these five get calmer too.
- **Mercury Pool** was the only one of 288 presets with a large white area (two thirds of the screen). It is silver now.
- **The text effect Shatter is lighter:** its splinters have no soft shadow any more, which cost a 4K screen up to 14 pictures a second.
- **A phone starts on Mandala** (Lotus Mandala) instead of Flow Field, whose dots are large and blurry there. Mandala is sharp, fills an upright screen and is light to draw. Another one: change `PHONE_STARTS_ON` in `src/main.js`; `'flow'` puts back how it was, and Jellyfish (`'jelly'`) looks great too but is heavier.
- **Crystal 2D opens on Window Frost**, which fills the screen with stars within half a minute. Snow Star, one small star on a dark screen, is second now.
- **Mirror Donut is never black.** The donut has a hole where a young flower stands, so on a donut a life starts half grown.
- **Metaballs' Edge glow** says in its help text that there is no rim to light up while the balls fill the whole screen. It draws the same, so saved looks don't change.
- **As a DJ:** 545 random keys, pads, knobs, notes and clicks with music on gave no errors, and the menu always named the look on screen.

### Purpose check: does everything do something, and can people find it?

- **Search knows everyday words:** galaxies, alive, colour, slower, voice, dark and bigger find the right row, and a search without a result suggests other words.
- **Eight presets looked like another one** and have colors of their own now: The Machine, Passing Storm, Jelly Nursery, Stardust, Life of a Galaxy, Silk Under Water, Underwater Pond, City under Northern Lights.
- **Scale, Complexity, Background, Bloom and Color along** step aside on visuals that have no use for them (`scripts/audit.mjs --set shared` measured which).
- **Reset** on Landscape, City and Water left a black screen. It keeps their own sky on now.
- **More rows say what they wait for:** the trail settings, and Color speed and Round shapes on Flow Field. The tutorial explains Seed.
- **Day show:** Spiro Flow in the morning and Spectrum in the afternoon turned large and white in the palettes of the hour; they keep their own colors. All its looks were checked for flashes, New Year's Eve included: at most 1.3 times a second (`scripts/flicker.mjs --day 12-31`).

### Second look at the new things: Simple and Pro, drift, endless zoom, 3D, echo, city, jellyfish, solarpunk

- **The arrow keys threw you out of Simple:** they started on the Pro button, so → opened Pro. They start on the first setting now.
- **City in the Simple menu** has Buildings and Grow with music; it showed two older sliders.
- **The Big One** (Jellyfish) left the screen empty while its giant swam away. There are four now.
- **A City Is Born** is a sci-fi city. It still had the plain houses.
- **Phones:** the preset count is right from the start (it said 1/8 on Mandala); on small ones Settings stays in the top line; sideways the welcome card fits; the hint no longer lies under the menu.
- **Search** knows solarpunk, nature, skyscraper, sci-fi, gears, infinite, ghost, feedback, tempo, gif, range and fader.
- The welcome card says that Undo takes a change back; it pointed to a sign that Simple doesn't have. Messages no longer cover the fps line.
- **A phone held sideways** has its bar on one line, so the menu shows more rows and more of the picture is left. Smooth, Save, Load and Tutorial are in the menu there, and on narrower phones Auto and Slides too.
- **Endless zoom** drew a gray ring around the opening on bright pictures. The shadow is a deeper shade of the picture's own color now.

### Kiosk with a mood, and Auto, a few at a time: a show of over two hours, sped up

- **Looks that didn't fit their mood** are out (cartoon stars in Space, a blue lump in Cozy, harsh rainbows in Elegant and Fresh), and better ones are in.
- **A look came back after four others** when a new round started. Now the last half of a round waits, no look is skipped, and no visual comes twice after each other.
- **Seconds of black before a change:** some visuals were gone before the next one came. The next one comes while the old one is fading.
- **Game of Life flashed** when the cell size changed. A fresh board blends in.
- **Auto mostly changed brightness and color** (about half of what came in). Now four of five are a shape or a guest.
- **Tunnel and Star Spin raced** on the way from one look to the next. They blend over.
- Memory levels off, no errors, and every look gets its full time.

### Which visuals hardly change? 34 older ones, four minutes each

- **Code Rain, Flow Field and Spiro Flow** looked the same after four minutes, also while they lived a life. Each has a slow story of its own now, as a setting that is off in older looks, and a preset that shows it: Pictures in the Rain, Swarm of Figures, Flower of Pens.
- Next in line, if more is wanted: Spirograph (squares), Rain on Glass and Jellyfish.

## Looks broken, but isn't

- Fireworks with 1 or 2 rockets has an empty sky now and then: that is what 1 rocket means.
- Flow Field's dots look big and blurry in a test window the size of a phone; a real phone has two or three times as many pixels, so they are smaller there.
- Spectrum's flat line, Seed drops, Bursts, Lightning and shooting stars show as "nothing" in the measurement, because they depend on sound or on the moment.
- Crystal 3D starts small and grows; it fills the screen after about half a minute.
- Tunnel's Living walls do nothing while Wormhole is at 100, because the wormhole covers them. Both rows are dimmed then.
- **Shorter menu:** *What the music moves* shows only the links you added (it had about 130 rows, nearly all Off), and each visual starts with the sliders its preset uses; **Show … more looks** unfolds the rest.
- **Landscape, City and Water** have a sky of their own, presets can hold layers, and there are six scenes.
- **Grow & change:** every visual can live a life, Code Rain and Smoke included.
- **Every visual has a preset that lives**, marked 🌱 in the list (41 with the scenes; there were eight). New lives no longer look like the one before: other colors that fit the story and another layout. Dull stages have something to see: smoke climbs from an ember, light comes through the tunnel, bars join in from the middle, dust flies apart from one pinch.
- **Better first looks:** Orb opens on Ringed Planet, Ribbons on Moonlight Silk, Spectrum on Sound Wave, Life on Petri Dish, Ripple Layers on Ice Spokes; they were flat cyan, yellow or a grid of dots. Ice Threads and Ocean Spiral have the colors in their names (both were yellow), and Negative Threads is brighter.
- **The fps line fades** after 6 seconds without a move, touch or key. A lobby screen stays clean without Kiosk.
- **The Orb, Spiro Knot, Mandala, Crystal 3D and Spiro Lace can't be dragged off the screen**; a part always stays in sight. The Pan sliders still go all the way.
- **Tint strength** (Spiro Flow, Wormhole) makes Tint as strong as you like; it was always weak.
- **The toolbar has words** under its signs: Undo, Sound, Slides, Smooth, Save, Load, Tutorial, Help.
- **Looks you saved keep their old picture.** Every preset of the version from before this round, and 100 other looks, were drawn in both versions. Metaballs, Star Spin, Spiro Flow, Flow Field and Kaleidoscope drew some of them differently. Older looks now open with the old drawing, and it is a choice for new ones too: **Fine stripes** (Metaballs), **Splash** as a point shape (Star Spin), **Heavy ink** (Kaleidoscope), **Round shapes** (Flow Field). Only shapes that were plainly wrong stay corrected, such as stars that were lumps.
- **Launchkey pads let go in time on a slow computer.** Below about 10 pictures a second an effect hung on for longer than it should.
- **Tunnel is lighter, with every shape.** A ray skips the ribs until it is near the wall, and takes longer steps down the middle. On a 4K screen Tunnel draws 5 million pixels instead of 8.3.
- **Spiro Flow and Star Spin are round on wide screens.** Looks you saved keep their squeezed shapes; move the new **Round shapes** to 100 to round them.
- **Flow Field's shapes are what their names say.** The heart was upside down, the star lay on its side, the triangle too, and Diamond was a square. Ink Field is a heart now and Neon Dust a star.
- **Star Spin starts well.** All stars began in one clump in a corner; now they are spread out from the first second, further from the camera, and it opens on Hexagon Lights.
- **Reaction stayed an empty screen** when a preset followed Chemical Waves, also in the slideshow and in Performance. Every new pattern starts fresh now.
