# What changed

Made from the git history by `npm run changelog`. Newest first.

## 28 December 2026

- Beta test with ten made-up users, and the improvements from it.
- Tablets held sideways get the finger-sized bar; the bar fits the narrowest phones.
- Palettes: their numbers are worked out once per frame instead of for every line of every pixel (same picture, Ribbons and Mandala about twice as light).
- Explain Auto quality and Phone motion in the README, tutorial, key list and rules.
- Phones: no squashed picture after turning, a taller menu when held sideways, a plain menu background; quality checks for phone motion and Auto quality.
- Auto quality, a pixel limit for Spirograph, lazy mixer buffers, and phone motion (tilt, swing, shake).
- Menu in 8 groups, visuals in families, and five new visuals: Northern Lights, Fireworks, Rainy Window, Jellyfish, Clockwork.

## 27 December 2026

- Ready-made Launchkey Mini MK3 layout: pads open sections, knobs follow them, keys and strips play the picture.
- Emerald Columns: green instead of gold.
- MIDI: knobs reach every slider, rows can be added and removed, and a turned knob shows in the fps line and the menu.
- Add Crystal 2D and Crystal 3D: crystals that grow by nature's rules, 15 settings each, 14 presets.
- Remove Chamber. Saved looks that used it stay in the file but are not shown; old links and mixer layers fall back safely.
- Add Spiro Knot, Spiro Lace and Spiro Marble: three relatives of Spiro Flow, five presets each.
- Three relatives of Chamber: Mirror Room, Block Hall and Crystal Cave, with five presets each.
- Smooth changes: picking a preset ends whatever was still on its way.
- Drift all and Smooth changes: both names fit on one row.
- Smooth changes per section: sliders glide, palettes mix, choices blend; fade length beside Smooth transitions; solid Close all sections button.

## 25 December 2026

- Add ?background: only the picture, for behind another website.
- Cyclic: the normal look costs nothing extra; quality check for the new choices.
- Cyclic: choose how new squares appear (grow, pop in, bounce, fade in, grow and fade), and Smoother steps.

## 24 December 2026

- Put the Mac's QA baseline back, so cloud frame rates don't replace it.
- Improvements list: showcase presets done, add the Auto spin tilt bug.
- Add eight showcase presets for the filters, mirror, fisheye and camera moves.
- QA baseline for the 2026-12-24 nightly run (cloud machine, software graphics).
- Swipe to turn on phones, two fingers move; mouse drag turns the Orb and Optical Illusions and follows the hand on every visual.
- Tunnel: a glossy sci-fi wormhole instead of Reaction's pattern on the walls.
- Spiro Flow and Tunnel open on their preset look; Tunnel's living pattern starts fresh.
- Phone: Mix and Pause swap rows, Hide hides the fps line, faster pinch zoom, drag that follows the finger; smooth transitions off by default.

## 23 December 2026

- Spiro Flow and Tunnel: glossy, organic looks like Reaction.
- Toolbar: Reset to defaults button, and a visual name that steps on a click and opens a list.
- Faster first load: ship the extra visuals in the main file and cache three.js separately.
- QA: ripple and edge checks look when and where there is something to see.
- Ripples: speed, length, 1-5 per click, colors, light only, trail while dragging, rain amount, beat from the middle.
- Trails: fade slider from a moment to forever, seven overlap choices, faint leftovers switch.
- Weather & Sparkle: ten settings shared by all effects (direction, speed, size, population, randomness, softness, visibility, glow, swirl, color).
- Cyclic: much slower low speeds, and a Drop shape choice for the fresh bursts of cells.
- Colors: 25 new palettes and 6 new Color along patterns (rings, spiral, side to side, top to bottom, checkers, marble).
- Menu: line up reset, lock, sliders and choices in fixed columns; thinner menu (292 -> 256 px).

## 22 December 2026

- Cyclic: new squares grow to full size between steps; Cyclic and Life zoom in 2x further.
- Add Fractals: eight fractal types that dive in and out, with nine presets.
- Add Optical Illusions visual: eight illusions, one preset each, and a slider that shows what is really there.

## 21 December 2026

- Mixer faders can be reached and moved with the arrow keys; Enter turns a layer on or off.
- Nightly 2026-12-21: FPS baseline on the Mac before the mixer keyboard work.
- Click effects: Strength is how far they reach, Size how big the pieces are, new Brightness slider.
- Hint line names the key list; QA leaves the logo out of the preset check.
- Make the merged features work together, and write the behavior rules down.
- Mouse sensitivity slider in Camera & Motion; dragging and scrolling glide instead of jumping.
- Click effects: a short animation on whatever you press in the menu, toolbar or phone bar.
- Mixer starts with the active visual and sits third in the menu; bigger toolbar buttons.
- Auto mouse in Camera & Motion: the picture moves by itself in patterns.
- Fixes from reviewing the branch: keep the frame rate, keep random looks calm, steadier clicks.
- Write up the ten-user first-run review and add its open items to the improvements list.
- Spirograph: keep its frame rate when the new looks are off.
- First-run help: a one-time welcome card, a hint bar with the right keys, plainer labels.
- Choices click through: one click picks the next choice, a double-click puts back the default.
- Add 6–7 new controls to every visual, and Weather & Sparkle and Retro & TV sections.
- Add ripple styles, a / key list of every key and button, and Instrument mode (I).
- Save presets to presets/saved-presets.json (kept in git), and reset every other setting when picking a preset.
- Make the whole Zoom slider work on every visual.
- Add Life and Cyclic simulation modes, and a Population slider for them and Reaction.

## 20 December 2026

- Text Overlay: more options and better existing ones.
- Add Mirroring & Pattern and 3D Effects sections, and Ctrl+Z undo for menu sliders.
- Stop allocating depth buffers nobody reads: saves GPU memory on every visual, most on Spirograph.
- Nightly 2026-12-20: FPS baseline on the Mac before the performance pass.
- Add Mirroring & Pattern and 3D Effects menu sections.
- Add a pause / play button to the menu bar (desktop and phone).

## 17 December 2026

- Music Feel presets (Chill / Normal / Aggressive) and a Calm switch for quiet lobbies.
- Saved presets: star them in the list, add Rename and Delete buttons.
- Add Copy link to this look: share mode, preset and sliders as one link.

## 16 December 2026

- Improvements list: mark merged work done, add further improvements from the overnight review.
- Distinct presets and calmer motion, lighter menu refresh, README guide.
- QA: check every menu button, sweep all 217 controls, and test keyboard-only menu use.
- Cleaner menu: clearer section and button names, calm headers, arrow-key navigation.
- Fix the phone bar, add 8 post effects, a Camera & Motion section and tap ripples.
- QA baseline for the overnight run.

## 15 December 2026

- Add Kiosk mode (K, button, ?kiosk) and hide the mouse pointer when idle.
- Keep the screen awake with the Wake Lock API during lobby runs.
- Nightly runs skip items already being built in other threads (Wake Lock, pause when inactive).
- Add "Pause when not active": stop drawing while the window is in the background.
- Pre-approve routine commands in .claude/settings.json; keep pushes to main, force pushes and deploys on ask.
- Ribbons: keep Copper Lines and Ice Threads, add 8 presets, 5 new shapes and 5 shape sliders.
- Music Mode: detect beats from kick and bass, auto-level bands, quiet BPM drive.
- Add rules for the nightly scheduled run, and save FPS baselines even with a known failure.
- Add npm run qa: build, shader, FPS, shortcut, MIDI and Performance mode checks.
- Add Spectrum, Mandala and Reaction shader modes.
- Trigger first Netlify build from main.
- Trigger Netlify build to check the repo link.
- Pin Node 22 for Netlify builds.
- Baseline: compact menu, faster startup, MIDI mapping cleanup and DJ mixer.

## 16 November 2026

- Show section reset as a clockwise arrow and restore the Drift all label.

## 13 November 2026

- Keep one Reset on section headers and step pack symbols.
- Restore section sliders and add a minus on extra shader headers.
- Add header switches and make Shader Mixer a top-level menu.

## 12 November 2026

- Add a Shader Mixer and polish the settings menu.

## 11 November 2026

- Give Post Effects its own category and color the folder headers.

## 8 November 2026

- Add ribbon shapes, angle spread, and farther zoom, and restore look gestures.

## 7 November 2026

- Keep manual colors and sliders working while Music Mode is on.

## 6 November 2026

- Add Flow Field boot, Spiro Flow motion, Chamber forms, and BPM drive.

## 31 October 2026

- Add Star Spin, post FX, color-along modes, and viz.sh.

## 30 October 2026

- Add Chamber and Tunnel, richer presets, and phone-safe zoom.
- Add overlay, performance, MIDI, Orb, and phone layout.
- Give each preset its own colors and let folders ignore presets.
- Keep an Invert checkbox at the top of Colors for every mode.
- Show Invert in Colors for every mode.
- Make Drift all a full-width control and keep row checkboxes small.
- Move drift checkboxes to the left of each control.
- Add an Invert toggle that flips the finished picture.
- Show one decimal and add a Controls folder.
- Add a preset upload next to save.
- Toggle the FPS line with H, and fix Spiro Flow presets.

## 27 October 2026

- Document mobile use, the module map, and a first-time local setup.
- Group colors in their own folder and extend zoom-out.
- Add directional drift limits and use 0–100 sliders.
- Let Spiro Flow paint, and tighten the menu with hover help.
- Show Spirograph again and start each preset from a clear frame.

## 26 October 2026

- Keep Flow Field as many particles at the usual point size.
- Give Flow Field larger points, field shapes, and waveform motion.
- Let Trail Decay at 100 hold the frame with no fade.
- Brighten motion and color across the other modes.
- Give Kaleidoscope a livelier folded pattern.
- Reset Look to center whenever a preset is applied.
- Remove menu search and keep the phone bar off desktop.
- Restore the earlier Ribbons glow and expand Ripple Layers.
- Restore Ribbons and keep Ripple Layers separate.
- Add a Ripple Layers mode that stacks patterns.
- Use the Spiro Flow palette on every mode.
- Surface a Colors dropdown and add a kaleidoscope mirror array.
- Add menu search and a live performance readout.
- Slow Speed to a full stop and space Kaleidoscope lines.
- Scale Ribbons globally and route music through channels.
- Animate the text overlay and let it drift.
- Add five neon palettes to every mode.
- Name stroke width Line thickness on every line mode.
- Pan by dragging and widen zoom, speed, and color controls.
- Widen Kaleidoscope lines and enlarge overlay text.
- Open the menu with a double-tap and expand Spiro Flow.

## 3 October 2026

- Make the phone menu bar hideable.
- Restyle the phone bar to match the desktop sliders menu.
- Remap touch gestures to rotate, speed, zoom, and look-around.
- Use separate phone and desktop menus with clearer mobile controls.
- Add a phone menu bar with swipe and pinch controls.

## 26 June 2026

- Improve Spirograph and Spiro Flow visuals with shapes, trails, and resolution.

## 24 June 2026

- Expand logo/text overlays and add flow logo collider interactions.

## 17 June 2026

- Restore Spirograph rendering and improve lobby menu UX.

## 15 June 2026

- Move Display, Drift, and shader settings to top of options menu.

## 13 June 2026

- Add wormhole fly-through shader with trail stamps and drift-all toolbar.

## 10 June 2026

- Add lite mode, party burst, and gamepad menu folder collapse.
- Replace Spocks with Spirograph and improve lobby controls.

## 9 June 2026

- Save gamepad chaos checkpoint before user-control experiments.

## 3 June 2026

- Initial commit: lobby visualizer with shaders, presets, and music mode.
