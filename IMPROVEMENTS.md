# Lobby Visualizer — improvement backlog

A side project. Each item should fit in one short session (30–60 min) unless marked **(big)**.
When you ask *“what should we work on?”*, pick from **Up next**, or say *“do P2 #13”*.

**Status key:** `[ ]` todo · `[~]` started · `[x]` done · `[?]` check before working on it

---

## Up next (good spare-time picks)

1. **Smoke-test the live site** (P0 #1, #2), on a laptop and a phone. Everything up to 2026-12-17 is live on `main`.
2. Pick from **Further improvements** below.

---

## P0 — Bugs & reliability

| # | Item | Notes |
|---|------|--------|
| 1 | `[?]` **Flow Field white blowout** | Fixed in June; Flow Field was reworked again in Oct–Nov (boot, larger points, particle caps). Check it on the live site after the next deploy and close it. |
| 2 | `[?]` **Spiro on production** | Spirograph and Spiro Flow changed a lot since June. Smoke-test on Netlify after the next deploy. |
| 3 | `[x]` **Netlify ↔ GitHub continuous deploy** | Done 2026-12-15: Netlify builds `main` on every push. |
| 4 | `[x]` **Refresh `gh` auth** | Checked 2026-12-15: `gh` is signed in as `muffinmaker` (keyring, scopes `repo`, `read:org`, `gist`), has admin on the repo, and `gh pr list` works. No refresh needed. |
| 32 | `[x]` **Merge working branch into `main`** | Done 2026-12-17: all finished work is on `main` and live. |
| 34 | `[x]` **Star Spin blank after other visuals** | Done 2026-12-28. It was real: Star Spin kept the zoom of the visual before it, which could put every star off the screen. It now opens on its own preset. |

---

## P1 — Shader & visual quality

| # | Item | Notes |
|---|------|--------|
| 7 | `[~]` **Metaballs & Ribbons tuning** | Ribbons got shapes and angle spread in Nov; Metaballs untouched. Look for “dead” slider ranges. Metaballs measured 2026-12-29 by comparing pictures: every slider changes the picture over its whole range, except Edge glow, which hardly changes from 80 to 100 because it is already at full white. Stretching it would change the presets that use it, so that is left for a yes. |
| 8 | `[x]` **New shader ideas** | Added since June: Wormhole, Ripple Layers, Orb, Tunnel, Star Spin (and Chamber, removed Dec 2026 in favor of **Mirror Room**, **Block Hall** and **Crystal Cave**). Dec 2026: **Spectrum** (64 log bands from Music Mode, idle bars when no audio; Bars, Mirror, Radial and Wave layouts, peak caps), **Mandala** (mirrored petal rings turning in alternating directions), three relatives of Spiro Flow (**Spiro Knot**, **Spiro Lace**, **Spiro Marble**), and **Reaction** (Gray-Scott reaction-diffusion on a small half-float ping-pong grid, 300 rows or 180 in Lite, freed when not on screen; six patterns, seed drops and beat seeds). Each has presets and works as a mixer layer. Merged into `claude/project-thread-lz3sot` on 2026-12-16. |
| 9 | `[x]` **Palette system** | Shared palettes in `paletteGlsl.js`, five neon palettes on every mode, per-preset colors. |

---

## P2 — Controls & UX

| # | Item | Notes |
|---|------|--------|
| 11 | `[x]` **Saved presets UX** | Done 2026-12-17: your own presets show with a ★ in the Preset list; **Rename my preset…** and **Delete my preset** appear while one of yours is on screen. |
| 12 | `[x]` **Export / import presets** | Download and upload of preset JSON (`SavedPresetStore.js`). |
| 13 | `[x]` **Share preset via URL** | Done 2026-12-17: **Copy link to this look** button; the link (`#look=…`) carries mode, preset and every slider. Works with `?kiosk`. QA opens a copied link in a new tab and checks it. |
| 14 | `[x]` **Logo overlay controls** | Logo choice, packs, scale and opacity are in the menu. Corner position could still be added. |
| 15 | `[x]` **Kiosk / lobby mode** | Done 2026-12-15 on branch `claude/project-thread-3nuv2p` (built on `claude/wake-lock`, so merge that first). Pointer hides after 3 still seconds over the picture. K key / Kiosk button / `?kiosk` URL: fullscreen + Performance + menu hidden + Pause when not active off (wake lock stays on); K again restores everything. |
| 16 | `[x]` **Keyboard shortcut sheet** | In the README and, since 2026-12-16, in the tutorial ("Using only the keyboard"). |
| 17 | `[~]` **Settings panel on small screens** | Phones and tablets now get their own bottom bar and gestures. Check the full settings menu on a tablet. |

---

## P3 — Music Mode

| # | Item | Notes |
|---|------|--------|
| 18 | `[~]` **Per-shader music mappings** | Channels (kick, hihat, bass, mid, high, beat, bpm) can drive settings. Showing which sliders are driven in the menu is still open. Looked into 2026-12-29: since 2026-11-07 music moves no slider directly, it only sets the speed and direction of drifting sliders. So there is nothing to mark yet; see #54. |
| 19 | `[x]` **Sensitivity profiles** | Done 2026-12-17: **Feel** dropdown in Music Reactive (Chill / Normal / Aggressive) sets Sensitivity and Response together; shows Custom when you move them yourself. |
| 20 | `[x]` **Beat / onset detection** | Beat and BPM channels, BPM drive, beat punch in Post FX. Dec 2026: beats come from sudden rises in kick and bass (not overall loudness), the same at any FPS; BPM uses the middle gap folded into 88–176; each band auto-levels so a far mic still moves fully; BPM drive is off by default and only starts after 4 s of quiet. |
| 21 | `[x]` **Music + Auto Cycle** | Advance preset on phrase boundaries, or timed + audio hybrid. Done 2026-12-29: **Change on the beat** in Auto-play Presets. With Music Reactive on, a change that is due waits up to 8 seconds for the start of the next 8 beats. Off at first. |

---

## P4 — Performance & display

| # | Item | Notes |
|---|------|--------|
| 22 | `[x]` **Adaptive resolution** | FPS lock lowers resolution, then Quality, below the target. |
| 23 | `[x]` **Shader-specific quality caps** | Flow Field has particle caps for normal and Lite. |
| 24 | `[x]` **Wake Lock API** | Done 2026-12-15 (`src/wakeLock.js`): holds a screen wake lock while the page is visible and asks again when the tab comes back. Skipped quietly where unsupported. Lets go of the lock while "Pause when not active" has the picture paused. |
| 25 | `[x]` **Multi-monitor hint** | Covered in the README lobby setup checklist. |

---

## P5 — Content & presets

| # | Item | Notes |
|---|------|--------|
| 27 | `[ ]` **Preset tags or folders** | Group by event, client or mood. |
| 28 | `[?]` **J04 reference fidelity** | Spocks was replaced by Spirograph in June; drop this unless the J04 look still matters. |

---

## P6 — Docs & project hygiene

| # | Item | Notes |
|---|------|--------|
| 29 | `[x]` **README expansion** | Setup, module map, phone use, Netlify link, deploy steps, keyboard shortcuts and a lobby setup checklist. |
| 30 | `[x]` **`.gitignore` cleanup** | `.netlify` is ignored. |
| 31 | `[x]` **CHANGELOG** | Could be generated from the git log; commit messages are already readable. Done 2026-12-29: `npm run changelog` writes `CHANGELOG.md` from the git log. |
| 33 | `[ ]` **Split the biggest files** **(big)** | `SettingsPanel.js` is 2,855 lines and `PresetManager.js` 2,204. Do one folder or one preset group at a time. |

---

## Further improvements (from the 2026-12-16 overnight review)

Found while testing every button, preset and screen size. Roughly most useful first.

| # | Item | Notes |
|---|------|--------|
| 35 | `[x]` **Mixer faders by keyboard** | Done 2026-12-21 on branch `nightly/2026-12-21-mixer-keyboard`: ↑ ↓ stop at each layer fader, ← → move it (Shift = ten steps), Enter turns the layer on or off. The game controller's menu buttons work on them too. Opening a layer's section no longer jumps to another layer that shows the same visual. |
| 36 | `[x]` **Presets that use the new effects** | Done 2026-12-28 on branch `nightly/2026-12-28-showcase-presets`: Comic Dots (Metaballs), Pixel Arcade (Kaleidoscope), Mandala Globe, Silk Under Water (Ribbons), Fisheye Mosaic (Ripple Layers) and Orb Choir. Glitch is still unused, because it flickers. Also eight more from 2026-12-24: Comic Mandala, Arcade Bars, Neon Outline, Silk Kaleidoscope, Lens Dive, Underwater Pond, Lost Signal and Dream Fractal. |
| 37 | `[?]` **Phone sheet polish** | The phone Settings sheet works but is long. Add a "jump to section" row at the top. Since then the menu became 8 folded sections with a search box on top, which may already be enough. Check on a phone and close it. |
| 38 | `[ ]` **Tablet check** | Look at the full menu and the phone bar on an iPad, portrait and landscape. |
| 39 | `[ ]` **Preview thumbnails** | Show a small picture of each preset in the preset dropdown so you can pick by look. |
| 40 | `[~]` **Look-alike presets** | Flow Field and Spiro Flow presets are still close to each other in shape (mostly color changes). Give each a different motion or field shape. 2026-12-29: Flow Field presets now have their own shape and movement (ring, breathing circle, waves, diamond, heart, star). Spiro Flow is still open. |
| 41 | `[x]` **Gamepad / remote for camera** | Map a gamepad stick or MIDI knobs to Camera zoom and pan for live shows. Done 2026-12-29: on controllers with two sticks the left one moves the picture and the right one zooms and turns the camera. MIDI knobs already reach the camera. Tested with a made-up controller, not yet with a real one. |
| 42 | `[x]` **"Calm" switch** | Done 2026-12-17: **Calm (slow, no flashes)** in Performance & kiosk options, or `?calm`. Caps Speed at 20, turns off Beat punch, Glitch and Zoom pulse, limits spin, sway, orbit and wave warp. Sliders keep their values. |
| 43 | `[x]` **Undo for menu changes** | Done 2026-12-20: Ctrl+Z / Cmd+Z. |
| 44 | `[x]` **Load time** | Done 2026-12-23: the 12 extra visuals used to load one after another (12 network round trips); they now ship in the main file. three.js and lil-gui sit in their own cached `vendor` file. First picture on simulated Wi-Fi (60 ms, 20 Mbit/s): 1.2 s → 0.4 s, 14 → 3 downloads. Splitting MIDI or the tutorial would save under 10 KB, so it was left. |
| 45 | `[~]` **Quality check on a real GPU** | `npm run qa` runs on a software GPU, so point-based shaders (Flow Field, Spiro, Spirograph) look blurrier there than on a real screen. Add an optional run with the GPU on. 2026-12-29: `npm run qa:gpu` added. Still to try on the Mac: it needs a real graphics chip. |
| 46 | `[~]` **Hide the frame-rate line by default** | The "49 fps · 20 ms · particle level…" line at the top left is technical text on a lobby screen. H hides it with the menu. See qa/FIRST-RUN-REVIEW.md. Since 2026-12-28 Kiosk hides it; outside Kiosk it still shows. |
| 47 | `[x]` **Leave Kiosk without a keyboard** | The lobby show is left with K only; add a visible way out for mouse and touch screens (e.g. a long press or a corner button that appears on movement). Done 2026-12-28: move or touch, then hold the corner button. |
| 48 | `[ ]` **Words on the toolbar icons** | ∿ ⟳ ↑ i ? have tooltips only, which never show on touch screens. |
| 49 | `[x]` **New visuals people expect** | Fireworks, aurora, Matrix-style code rain, fluid/smoke (see the prediction table in qa/FIRST-RUN-REVIEW.md). Fireworks and aurora done 2026-12-28. Code rain and smoke are still open. Code Rain and Smoke added 2026-12-29, five presets each. |
| 50 | `[x]` **Star Spin point shapes** | The Point shape list offers 10 shapes but Star Spin draws only circle, square and star; the rest show as circles. Done 2026-12-29: all 10 shapes are drawn. Circle, square and star are unchanged. |
| 51 | `[x]` **Show off the new controls** | Orb rings/moons sit outside the default zoom; Ribbons is so bright that Shimmer and Sparkles barely show. A few presets that use them would help. Done 2026-12-29: Ringed Planet and Lava World (Orb), Moonlight Silk (Ribbons). |
| 52 | `[x]` **Presets that use the trail overlaps** | Glow, Color shift, Deepen, Invert, Lighten and Multiply are off in every built-in preset. A few showcase presets would help people find them. Done 2026-12-29, one for each way: Light Painting (Glow), Rainbow Thread (Color shift), Deep Velvet (Deepen), Negative Threads (Invert), Hexagon Lights (Lighten), Printed Ink (Multiply). |
| 53 | `[x]` **Auto spin leaves the picture tilted** | After a preset or slider uses Auto spin, the angle it reached stays on when the next preset opens (`spinAngle` in `src/Visualizer.js` is never set back). This breaks the "nothing is left over" rule in `CLAUDE.md`. The fix has to work with cross-fades, Calm (no sudden turn) and a locked Camera section. Fixed on `main` 2026-12-28 (`straighten()`); checked 2026-12-29. |
| 54 | `[?]` **"What the music moves" does nothing** | The menu in Music Reactive still lets you link channels to sliders, but since 2026-11-07 ("Keep manual colors and sliders working while Music Mode is on") `getModulatedValues` in `src/MusicMode.js` is never called. Decide: make links that a person picks work again, or take the menu away. |

## Ideas to test (from the 2026-12-28 beta test)

Each line is one small experiment: what to try, and how you know it worked. The report is in `qa/BETA-TEST.md` (its ten users are made up, so try the top ones with real people first).

**Easier to use**

- [ ] **Try it with 3 real people.** Ask each to add snow, leave Kiosk and undo a random look, without help. Worked if all three finish each task in under 30 seconds.
- [ ] **Words under the toolbar icons** (#48). Worked if someone new can say what ∿ and ⟳ do without pointing at them.
- [ ] **Simple / Everything switch** for the menu: Simple shows about 20 settings. Worked if a new user never has to open Everything in the first five minutes.
- [ ] **Favorites**: a star on a row puts it in a short list at the top. Worked if you use it more than the search box.
- [ ] **Small pictures of the presets** (#39). Worked if people pick by looking instead of trying each one.
- [x] **A key for the search box**, so the keyboard alone gets to any setting quickly. It took about 30 presses to reach Effects. Done 2026-12-29 on branch `nightly/2026-12-29-search-key`: G opens the menu with the cursor in the box, and after a search ← → change the row it found.

**Smoother**

- [ ] **Get the next visual ready in advance.** The first opening can stutter for 0.1 to 0.2 seconds (Spirograph, Spiro Flow, Crystal 2D, Reaction). Worked if no frame takes longer than 50 ms.
- [ ] **Blend from one visual to the next** instead of a cut. Worked if a show looks like one long film.
- [ ] **Rainy Window on a 4K wall**: draws fewer pixels now, still the heaviest new one. Try it on the real screen.
- [ ] **Leave the show on for a night** and compare fps and memory in the morning.

**More fun**

- [x] **Surprise me**: one button for a random visual, preset and colors together. Done 2026-12-30 on branch `claude/surprise-me`: Visual & Presets → Surprise me. Locked sections stay, one Ctrl+Z goes back, and ten visuals go by before one comes back.
- [ ] **Fireworks on the beat**: one rocket per kick drum. Try it with real music.
- [ ] **Draw on the wet window** with a finger in Rainy Window.
- [ ] **Touch a jellyfish** and it swims away.
- [ ] **Seasons**: the show picks snow in winter and fireworks on New Year's Eve by the date.
- [ ] **Countdown clock** in Text Overlay for events, ending in fireworks.

**More visuals to try**

- [ ] Code rain, smoke or ink in water, origami that folds itself, a city at night seen from above, sand drawings, a flock of birds.

## Icebox (nice someday)

- OSC / sACN for lighting desk integration (MIDI is done)
- Second display “control only” view (settings on laptop, clean output on projector)
- Custom shader hot-reload from `shaders/custom/` without rebuild
- PWA install + offline cached assets
- iPad kiosk wrapper: a small Xcode app with a WKWebView pointed at the site
- Screenshot / record short clip for social previews

---

## Done (archive)

| # | Item | Done |
|---|------|------|
| — | Spiro particle geometry fix, in-view orbits, pen-orbit rewrite | 2026-06-03 |
| 5 | Spocks GPU budget — Lobby Safe preset (Spocks later replaced by Spirograph) | 2026-06-08 |
| 6 | Kaleidoscope polish — Jade Carousel, Ember Fold, Crystal Swap | 2026-06-08 |
| 26 | More built-in presets, then per-preset colors | 2026-06 / 2026-10 |
| 10 | Transport bar ◀ ▶ now step previous / next shader | by 2026-10 |
| — | Lite mode, Wormhole, logo/text overlays, logo collider | 2026-06 |
| — | Phone bar, touch gestures, double-tap menu | 2026-10-03 |
| — | Ripple Layers, palettes, drift limits, 0–100 sliders, Invert, hover help | 2026-10-26 – 10-30 |
| — | Overlay, Performance, MIDI, Orb, Chamber, Tunnel, Star Spin, Post FX | 2026-10-30 – 10-31 |
| — | Flow Field boot, Spiro Flow motion, BPM drive, ribbon shapes | 2026-11-06 – 11-08 |
| — | Post FX category, Shader Mixer, header switches, section resets | 2026-11-11 – 11-16 |
| 9, 12, 14, 20, 22, 23, 30 | Marked done in the Dec 2026 review | 2026-12-15 |
| — | First-run review (10 users): welcome card, hint bar, plain labels, click-through choices with double-click reset, 6–7 new controls on every visual, Weather & Sparkle and Retro & TV sections (branch `claude/first-run-ux`) | 2026-12-21 |
| — | Active visual always first in the mixer, mixer moved to third in the menu, toolbar buttons as big as menu buttons (branch `claude/mixer-toolbar`) | 2026-12 |
| — | Auto mouse in Camera & Motion: 11 patterns that drag the picture or glide the camera at fixed or changing speed (branch `claude/auto-mouse`) | 2026-12 |
| — | Mouse sensitivity slider in Camera & Motion; dragging and scrolling glide instead of jumping (branch `claude/project-thread-3m1aw3`) | 2026-12 |
| — | Click effects in Display & Quality: 8 short animations plus Random on anything pressed in the menu, toolbar or phone bar, with strength, size, length, particles and color (branch `claude/click-effects`) | 2026-12-21 |
| — | Merged everything since 2026-12-17 into one version: undo, Mirroring & Pattern, 3D Effects, bigger text overlay, Life and Cyclic, full-range Zoom, presets saved to a file and clean preset switching, pause button, ripple styles, key list, Instrument mode, first-run help, auto mouse, mixer and toolbar, click effects, mouse sensitivity. Behavior rules are in `CLAUDE.md` | 2026-12-21 |
| — | Trail options: fade slider from a moment to forever, seven overlap choices, faint leftovers switch (branch `claude/trail-modes`) | 2026-12-21 |
| — | More ripple options in Camera & Motion → Ripples: speed, length, 1–5 per click, colors and rainbow, light only, trail while dragging, rain amount, on the beat from the middle (branch `claude/ripple-options`) | 2026-12-21 |
| 8, 15, 20, 24 | Merged new shaders, music mode, ribbons, pause when inactive, wake lock, kiosk into one branch | 2026-12-16 |
| — | Overnight pass: phone bar fix, 8 post effects, Camera & Motion section, tap ripples, clearer menu names, arrow-key menu, distinct presets, QA checks every button and control | 2026-12-16 |

---

*Last updated: 2026-12-28 (menu groups, search, undo for whole looks, five new visuals)*
