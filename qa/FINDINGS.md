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
| 1 | **Landscape, City and Water are almost black on their own.** They were made as layers and have no sky. | Someone who picks "City" from the list sees a dark screen and thinks it is broken. | Give each a sky of its own when it is the main visual (dusk colors, a moon, slow clouds), and ship ready-made scenes that stack them, such as Aurora + City + Water. A preset cannot hold layers yet, so that comes first. |
| 2 | **Bright colors turn white.** In Metaballs, Ripple Layers, Wormhole, Ribbons and Star Spin the brightness goes past the top, and pink, gold or blue ends up pure white, yellow or cyan. | Palettes with careful colors all look the same; a big white area is harsh in a dim lobby. | Let highlights keep their color (Kaleidoscope already does this). It changes how older presets look, so Captain J picks. The fix is ready: before-and-after pictures and `bright-colors.patch` are in the project's files. |
| 3 | **Presets are only colors and numbers, not moments.** Nothing builds, arrives or ends; an hour later the screen looks like the first minute. | "Everything should have a purpose and grow" is the goal. | Looks that develop over minutes, with a start, a high point and a rest. The thread on growing visuals works on this. |
| 4 | **The menu is still long.** Music links and unused looks are folded away now, but Look & Colors, Effects and Text & Logo show everything at once. | It takes long to find the few that matter. | See how the short lists feel first; then do the same for the shared effects. |
| 9 | **The toolbar is only signs.** ∿ ⟳ ↑ and the disk have no words. | You have to hover over each one, and a touch screen has no hovering. | Words under the signs on wide screens, or keep only the five used most and move the rest into the menu. |

## Open: smaller things

| # | What is wrong | Suggested fix |
|---|---|---|
| 13 | Tint barely changes anything, because its red, green and blue are evened out against each other. | Let it pull harder at its far ends; it has a color picker now. |
| 14 | Star Spin and Spiro Flow squash their shapes sideways on wide screens. | Same fix as Flow Field got, but it changes older looks, so show pictures first. |
| 16 | The fps line shows to everyone, on phones over the picture too. | Off until someone turns it on, or only while the menu is open. |
| 17 | Moving far left, right, up or down can lose the picture altogether, most easily on the Orb. | Stop at the point where a little of it still shows. |
| 18 | Metaballs: Edge glow does nothing while the balls fill the whole screen. | Fine with small balls; say so in its help text, or leave it. |
| 19 | Negative Threads is very dark. | Brighten it, as Lobby Safe was. |
| 20 | The heart and diamond presets of Flow Field don't read as a heart or a diamond. | More and smaller dots for the shapes. |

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

- **Phones held upright:** the Orb, Spiro Knot and Fireworks fit the width instead of being cut off at both sides.
- **Lobby Safe** can be seen now (it was nearly black).
- **Undo my changes to this preset** did nothing on the built-in presets, because the originals were changed along with them. It works now.
- **A color is one row with a color picker**; ▸ unfolds its red, green and blue for drift and MIDI.
- **Clearer names:** Slideshow (was Auto-play), Invisible hand (Auto mouse), Keep turning (Auto spin), Ripples by themselves (Auto ripples), Drift speed from the music (Auto drift speed). Auto stays the button that lets sliders wander.
- **Look-alikes have their own idea now:** Rainbow Thread is triangles, Hex Morph a blue whirl, Solix Pulse contour lines, Chain Reaction crackles in autumn colors, Fine Watch is many small gears, Mirror Globes three big violet lamps, Nursery tiny jellyfish in light water, Trill Bloom glowing rings, Printed Ink paper tubes. Saved looks and links keep the look they were saved with.
- **Life and Cyclic** have six more presets; **Code Rain and Smoke** react to a click.
- **Performance and Kiosk play the presets as they were made**, not with someone's half-finished changes.

## Looks broken, but isn't

- Fireworks with 1 or 2 rockets has an empty sky now and then: that is what 1 rocket means.
- Flow Field's dots look big and blurry in a test window the size of a phone; a real phone has two or three times as many pixels, so they are smaller there.
- Spectrum's flat line, Seed drops, Bursts, Lightning and shooting stars show as "nothing" in the measurement, because they depend on sound or on the moment.
- Crystal 3D starts small and grows; it fills the screen after about half a minute.
- Tunnel's Living walls do nothing while Wormhole is at 100, because the wormhole covers them. Both rows are dimmed then.
- **Shorter menu:** *What the music moves* shows only the links you added (it had about 130 rows, nearly all Off), and each visual starts with the sliders its preset uses; **Show … more looks** unfolds the rest.
