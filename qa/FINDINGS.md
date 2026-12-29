# Findings: what a power user and a designer would say

A ranked list from going through the whole app on 29 December 2026: all 235 presets, every slider of the
visuals (Crystal 2D and Spectrum only partly), the shared effects, the menu, the toolbar and the phone view. Most of it was measured with
`scripts/audit.mjs`, which draws every setting with the clock stopped and compares the pictures.
The top of each list matters most. When something is done, move it to **Done** with one line.

There was no graphics card on the machine that did this, so anything about speed still has to be measured
on a real one (marked "speed: to be measured").

## Open: bigger things

| # | What is wrong | Why it matters | Suggested fix |
|---|---|---|---|
| 1 | **Landscape, City and Water are almost black on their own.** They were made as layers and have no sky. | Someone who picks "City" from the list sees a dark screen and thinks it is broken. | Give each a sky of its own when it is the main visual (dusk colors, a moon, slow clouds), and ship ready-made scenes that stack them, such as Aurora + City + Water. A preset cannot hold layers yet, so that comes first. |
| 2 | **Bright colors turn white.** In Metaballs, Ripple Layers, Wormhole, Ribbons and Star Spin the brightness goes past the top, and pink, gold or blue ends up pure white, yellow or cyan. | Palettes with careful colors all look the same; a big white area is harsh in a dim lobby. | Let highlights keep their color (Kaleidoscope already does this). It changes how older presets look, so Captain J should see before and after pictures first. |
| 3 | **Presets are only colors and numbers, not moments.** Nothing builds, arrives or ends; an hour later the screen looks like the first minute. | "Everything should have a purpose and grow" is the goal. | Looks that develop over minutes, with a start, a high point and a rest. The thread on growing visuals works on this. |
| 4 | **577 rows in the menu**, and about 130 of them are the music links, nearly all "Off". | It takes long to find the few that matter. | Show a link only once it is added ("+ Add a link: this sound moves that setting"). A "Simple / Everything" switch at the top, with the 5 to 8 best sliders of each visual in Simple. |
| 5 | **A color is three sliders** (red, green, blue) for the background, the tint and the palette stops. | Nobody thinks in red, green and blue amounts. | One row with a color swatch that opens the color picker. Drift and MIDI can keep the three numbers underneath. |
| 6 | **"Auto" means six different things**: Auto, Auto-play, Auto for this section, Auto quality, Auto mouse, Auto ripples. "Performance" means a show, but sounds like speed. | People press Auto expecting a slideshow and get wandering sliders. | Call them by what they do: *Wander* (sliders), *Slideshow* (presets), *Adjust quality by itself*, *Invisible hand*, *Ripples by themselves*, *Show*. Names appear in many places, so do it in one go. |
| 7 | **Look-alikes.** These pairs are hard to tell apart: J04 Spocks and Rainbow Thread; Neon Kaleido and Hex Morph; Liquid Merge and Solix Pulse; New Year and Chain Reaction; Brass Works and Fine Watch; Endless Lanterns and Mirror Globes; Neon Deep and Nursery; and Calm Orbits, Trill Bloom, Deep Velvet and Printed Ink. | A longer list that isn't more choice. | Give one of each pair its own idea (another palette, shape or pace) instead of deleting it, so saved links keep working. |
| 8 | **Thin visuals.** Life and Cyclic have few presets, and Code Rain and Smoke don't react to a click. | They feel unfinished next to the rest. | 3 or 4 presets each; a click makes the code burst apart, and blows a puff into the smoke (`src/taps.js`). |
| 9 | **The toolbar is only signs.** ∿ ⟳ ↑ and the disk have no words. | You have to hover over each one, and a touch screen has no hovering. | Words under the signs on wide screens, or keep only the five used most and move the rest into the menu. |
| 10 | **Editing a preset changes it for the slideshow too**, until the page is loaded again. | A lobby screen can keep showing a half-finished experiment. | Performance and Kiosk use the original presets, unless one was saved. |

## Open: smaller things

| # | What is wrong | Suggested fix |
|---|---|---|
| 11 | Lobby Safe and Negative Threads are very dark. The heart and diamond presets of Flow Field don't read as a heart or a diamond. | Brighten the first two; more and smaller dots for the shapes. |
| 12 | On a phone the opening picture (Flow Field) is a few big blurry dots. | Open phones on a visual that fits a tall screen, or make the dots smaller there. |
| 13 | The three Tint sliders barely change anything (they are evened out against each other). | Goes away with the color picker (5). |
| 14 | Star Spin and Spiro Flow squash their shapes sideways on wide screens. | Same fix as Flow Field got, but it changes older looks, so show pictures first. |
| 15 | Fireworks with 1 or 2 rockets is an empty sky for seconds at a time. | Never leave the sky empty for more than about two seconds. |
| 16 | The fps line shows to everyone, on phones over the picture too. | Off until someone turns it on, or only while the menu is open. |
| 17 | Moving far left, right, up or down can lose the picture altogether, most easily on the Orb. | Stop at the point where a little of it still shows. |
| 18 | Metaballs: Edge glow does nothing while the balls fill the whole screen. | Fine with small balls; say so in its help text, or leave it. |

## Done in this round

- **Every visual opens on a preset.** Before, about half kept the sliders of the visual before it, while the menu named a preset that wasn't the one on screen. To carry colors or zoom along, lock that section (🔒).
- **Metaballs** opens on the new Lava Lamp instead of a mostly white picture. The noise in the middle of the balls is gone, and there is a Ball size slider and a second new preset, Neon Drops.
- **Rows that wait for another setting are dimmed**, and hovering over one says what it waits for (84 rows on Kaleidoscope).
- **Presets named after a color have that color** (Violet Gate, Gold Tunnel, Copper Lines, Forest Ripple, Ice Spokes and others), with five new palettes: Gold, Copper, Violet, Forest, Ice. Older palettes have names that say what they look like.
- **Sliders that did nothing now work:** Color spread (Spiro Flow, Star Spin), Center strength and Dark lines (Kaleidoscope), Spirograph loops (Spiro Flow).
- **Stars are stars** in Spirograph, Spiro Flow and Star Spin; they were lumpy pentagons. Flow Field's ring is round.
- **Reaction: Cell Split** no longer dies out.
- **Phone:** the bottom row has 7 buttons of thumb size instead of 11 narrow ones; "Mix" is now "Settings". The other four are in Settings → Visual & Presets.
- **Words:** "visual" instead of "shader", a kinder message when a file can't be read, and a welcome hint made for phones.

## Looks broken, but isn't

- Spectrum's flat line, Seed drops, Bursts, Lightning and shooting stars show as "nothing" in the measurement, because they depend on sound or on the moment.
- Crystal 3D starts small and grows; it fills the screen after about half a minute.
- Tunnel's Living walls do nothing while Wormhole is at 100, because the wormhole covers them. Both rows are dimmed then.
