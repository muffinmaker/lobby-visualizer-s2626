# Lobby Visualizer — improvement backlog

A side project. Each item should fit in one short session (30–60 min) unless marked **(big)**.
When you ask *“what should we work on?”*, pick from **Up next**, or say *“do P2 #13”*.

**Status key:** `[ ]` todo · `[~]` started · `[x]` done · `[?]` check before working on it

---

## Up next (good spare-time picks)

1. **Merge `cursor/menu-gestures-7b1a` into `main` and deploy.** It is 47 commits ahead of `main` (Oct–Nov work).
2. **Smoke-test the live site** after that deploy (P0 #1, #2).
3. **Share preset via URL** (P2 #13).

---

## P0 — Bugs & reliability

| # | Item | Notes |
|---|------|--------|
| 1 | `[?]` **Flow Field white blowout** | Fixed in June; Flow Field was reworked again in Oct–Nov (boot, larger points, particle caps). Check it on the live site after the next deploy and close it. |
| 2 | `[?]` **Spiro on production** | Spirograph and Spiro Flow changed a lot since June. Smoke-test on Netlify after the next deploy. |
| 3 | `[ ]` **Netlify ↔ GitHub continuous deploy** | Site is still CLI-deployed. Link `muffinmaker/lobby-visualizer-s2626` in the Netlify UI and choose which branch builds. |
| 4 | `[x]` **Refresh `gh` auth** | Checked 2026-12-15: `gh` is signed in as `muffinmaker` (keyring, scopes `repo`, `read:org`, `gist`), has admin on the repo, and `gh pr list` works. No refresh needed. |
| 32 | `[ ]` **Merge working branch into `main`** | `viz.sh` and `push.sh` both target `cursor/menu-gestures-7b1a`; `main` stops at 2026-10-03. Merge, then decide which branch the scripts and Netlify use. |
| 34 | `[?]` **Star Spin blank in the quality check** | `npm run qa` shows Star Spin as a black screen when it is reached after the other shaders, but it draws fine when opened on its own. Find out whether it is a real bug or a test artefact. |

---

## P1 — Shader & visual quality

| # | Item | Notes |
|---|------|--------|
| 7 | `[ ]` **Metaballs & Ribbons tuning** | Ribbons got shapes and angle spread in Nov; Metaballs untouched. Look for “dead” slider ranges. |
| 8 | `[x]` **New shader ideas** | Added since June: Wormhole, Ripple Layers, Orb, Tunnel, Chamber, Star Spin. Dec 2026: **Spectrum** (64 log bands from Music Mode, idle bars when no audio; Bars, Mirror, Radial and Wave layouts, peak caps), **Mandala** (mirrored petal rings turning in alternating directions) and **Reaction** (Gray-Scott reaction-diffusion on a small half-float ping-pong grid, 300 rows or 180 in Lite, freed when not on screen; six patterns, seed drops and beat seeds). Each has presets and works as a mixer layer. Branch `claude/new-shaders-rd`, not merged yet. |
| 9 | `[x]` **Palette system** | Shared palettes in `paletteGlsl.js`, five neon palettes on every mode, per-preset colors. |

---

## P2 — Controls & UX

| # | Item | Notes |
|---|------|--------|
| 11 | `[~]` **Saved presets UX** | Save with name works. Still todo: list, rename and delete saved presets in the menu. |
| 12 | `[x]` **Export / import presets** | Download and upload of preset JSON (`SavedPresetStore.js`). |
| 13 | `[ ]` **Share preset via URL** | Encode preset + mode in the URL hash for one-link lobby setups. |
| 14 | `[x]` **Logo overlay controls** | Logo choice, packs, scale and opacity are in the menu. Corner position could still be added. |
| 15 | `[x]` **Kiosk / lobby mode** | Done 2026-12-15 on branch `claude/project-thread-3nuv2p` (built on `claude/wake-lock`, so merge that first). Pointer hides after 3 still seconds over the picture. K key / Kiosk button / `?kiosk` URL: fullscreen + Performance + menu hidden + Pause when not active off (wake lock stays on); K again restores everything. |
| 16 | `[~]` **Keyboard shortcut sheet** | Full list is in the README. Still todo: show it in the in-app tutorial. |
| 17 | `[~]` **Settings panel on small screens** | Phones and tablets now get their own bottom bar and gestures. Check the full settings menu on a tablet. |

---

## P3 — Music Mode

| # | Item | Notes |
|---|------|--------|
| 18 | `[~]` **Per-shader music mappings** | Channels (kick, hihat, bass, mid, high, beat, bpm) can drive settings. Showing which sliders are driven in the menu is still open. |
| 19 | `[~]` **Sensitivity profiles** | One Sensitivity slider exists. Chill / Normal / Aggressive presets still todo. |
| 20 | `[x]` **Beat / onset detection** | Beat and BPM channels, BPM drive, beat punch in Post FX. Dec 2026: beats come from sudden rises in kick and bass (not overall loudness), the same at any FPS; BPM uses the middle gap folded into 88–176; each band auto-levels so a far mic still moves fully; BPM drive is off by default and only starts after 4 s of quiet. |
| 21 | `[ ]` **Music + Auto Cycle** | Advance preset on phrase boundaries, or timed + audio hybrid. |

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
| 31 | `[ ]` **CHANGELOG** | Could be generated from the git log; commit messages are already readable. |
| 33 | `[ ]` **Split the biggest files** **(big)** | `SettingsPanel.js` is 2,855 lines and `PresetManager.js` 2,204. Do one folder or one preset group at a time. |

---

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

---

*Last updated: 2026-12-15 (full review against the code and git log)*
