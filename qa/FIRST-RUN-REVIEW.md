# First-run review: ten new users

December 2026. Ten imagined first-time users, each opening the site cold. The walkthrough used
the real app (desktop browser, then the phone layout in the code). For each person: what they
try, where they get stuck, and what changed on branch `claude/first-run-ux`.

## The ten users

| # | Who | What they came to do | Where they got stuck | Fixed on this branch |
| --- | --- | --- | --- | --- |
| 1 | **Office manager** setting up the lobby TV | Make it run full screen, unattended | Kiosk is the 10th button in a dense menu; nothing on screen says it exists | Welcome card: **Start the lobby show** is the first choice. Hint bar names **K · lobby show** |
| 2 | **Curious visitor** who sat down at the lobby PC | Find out what this is | Only a picture and tiny unlabeled icons; the hint bar did not mention Space | Hint bar now starts **Space · menu  \|  ? · help**. Welcome card explains it in one sentence |
| 3 | **Event planner** (party, launch) | Something festive | Effects exist but nothing says "celebration" | New **Weather & Sparkle** section: confetti, snow, twinkles, floating lights, light leaks |
| 4 | **Retro gamer / designer** | A distinctive style | Post Effects had scanlines and pixelate but no full "look" | New **Retro & TV** section: Game Boy, green/amber screen, heat camera, night vision, curved old TV, tape wobble, static, old film, dither |
| 5 | **Keyboard user** | Use it without a mouse | Hint said **M · MIDI**, but M moves the menu | Hint corrected; tutorial lists **M** |
| 6 | **Tinkerer** who moves every slider | Play | Broke the look, didn't know how to get back; on/off settings were 0–1 sliders that felt broken between 0 and 1 | Every choice and switch **clicks to the next value, double-click resets**; switches show **Off / On**; tutorial explains ↻ and Ctrl+Z |
| 7 | **Person confused by the squares** | Understand the menu | The blank square left of each slider is unexplained; the tutorial called it "↻", but ↻ is the section reset | Square has a tooltip ("Drift: let this setting wander…") and a screen-reader name; tutorial describes it correctly |
| 8 | **Non-technical admin** | Adjust Flow Field | Labels like *Trail Alpha*, *Particle Count*, *Field Scale*, *Iterations* | Plain names: *Trail strength*, *Number of dots*, *Flow size*, *Flow detail*, *Number of shapes*, *Random widths/heights* |
| 9 | **Visual artist** | Push one visual further | Each visual had only a handful of its own controls | 6–7 new controls on **every** visual (110 in total), all off by default |
| 10 | **Phone user** at an event | Try it on a phone | Phone bar works, but a first visit gives no orientation | Welcome card works on phone widths (bottom-left, narrow); the phone hint stays |

## What people will expect to find (prediction)

Users bring expectations from screensavers, music players, VJ apps and phone filters. In rough
order of how often they'd look for it, with where it now lives:

| They expect | Where it is now |
| --- | --- |
| Kaleidoscope, mirror | Kaleidoscope visual; Mirroring & Pattern |
| Starfield / warp speed | Wormhole → **Star streaks** (new); Star Spin |
| Snow, rain, confetti, sparkles | **Weather & Sparkle** (new) |
| Plasma / lava lamp / blobs | Metaballs (+ **Jelly wobble**, **Shiny highlight**, new) |
| Tunnel, 3D shapes | Tunnel (+ **Tunnel shape**, **Ring lights**, **Speed lines**, new), 3D Effects |
| Audio bars that bounce | Spectrum (+ **Bar style**, **Rising sparks**, **Shiny floor**, new) |
| Planets, space | Orb (+ **Planet rings**, **Moons**, **Surface pattern**, new) |
| Old TV / VHS / film | **Retro & TV** (new) |
| Glitch, RGB split | Post Effects (Glitch, Chromatic) |
| Game of Life, "cells" | Life, Cyclic, Reaction (+ cell shapes, bevel, grid lines, new) |
| Fireworks | Not yet. Closest: Star Spin **Burst** (new) + Confetti |
| Aurora / northern lights | Not yet as a visual. Closest: Ribbons + Light leaks |
| Matrix code rain | Not yet |
| Fluid / smoke | Not yet |
| Text, logo, clock | Text Overlay, Logo Overlay |

The four "not yet" rows are the best candidates for new visuals.

## Still open (needs a decision or more work)

- **Frame-rate line at the top left** ("49 fps · 20 ms · particle level 35 …") is technical text on a lobby screen. H hides it together with the menu. Hiding it by default is a one-line change, left for Captain J to decide.
- **Toolbar icons** (∿ ⟳ ↑ i ?) have tooltips but no visible words; on a touch screen the tooltips never show.
- **Kiosk exit by mouse:** the lobby show is left with K. Someone with only a mouse or touch screen has no visible way out.
- **Some new controls only show when zoomed out:** Orb's Planet rings, Moons and Halo, and Chamber's Floor shine and Floating lamp sit outside the default view.
- **Ribbons is very bright at its default**, so its Shimmer and Sparkles are hard to see until Glow or the ribbon count is lowered.
- **Star Spin's Point shape list** offers 10 shapes but draws only 3 (older issue, found during this work).
