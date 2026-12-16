# Lobby Visualizer

Fullscreen WebGL picture for a lobby screen. It is being built for phones and tablets as well as desktop. The first use is a lobby, and the same picture can also run an interactive installation or a music visualizer.

Built with [Three.js](https://threejs.org/) and [Vite](https://vitejs.dev/). The live site is https://s2626.netlify.app/.

## Run locally

You need two free programs: **Git** (to download the project) and **Node.js** (it includes `npm`, which installs the project’s libraries).

### Install Git and Node.js

**macOS**

1. Install Git: open Terminal and run `git --version`. If Git is missing, macOS offers to install the command-line tools. You can also install it from https://git-scm.com/download/mac.
2. Install Node.js from https://nodejs.org/ (the LTS download). The installer includes `npm`.

**Windows**

1. Install Git from https://git-scm.com/download/win. Keep the default options.
2. Install Node.js from https://nodejs.org/ (the LTS download). The installer includes `npm`.
3. Use **Git Bash** or **PowerShell** for the commands below.

**Linux**

```bash
# Debian, Ubuntu, and similar
sudo apt update
sudo apt install git
# Then install Node.js LTS from https://nodejs.org/
# or, if your distro’s package is recent enough:
sudo apt install nodejs npm
```

Check that both tools answer:

```bash
git --version
node --version
npm --version
```

### Download the project and start it

```bash
git clone https://github.com/muffinmaker/lobby-visualizer-s2626.git
cd lobby-visualizer-s2626
npm install
npm run dev
```

`npm install` downloads the libraries the project needs. You only run it again after the project’s dependencies change.

`npm run dev` starts a local site. Open http://localhost:5173/ in a browser. Leave that terminal window open while you use it. Press Ctrl+C in the terminal when you want to stop.

From anywhere, `./viz.sh` (or the full path to that file) checks out `cursor/menu-gestures-7b1a`, pulls it, installs, and starts the dev server.

To make a production build:

```bash
npm run build
npm run preview
```

## Quality check

`npm run qa` builds the site, opens it in headless Chrome and checks that:

- every shader loads with no console errors and draws a picture (one screenshot each),
- FPS per shader is no more than 20% below the saved baseline in `qa/baseline.json`,
- the keyboard shortcuts, MIDI (with a fake controller) and Performance mode still work.

The report and screenshots go to `qa-output/<time>/` (not committed). Exit code 0 means everything passed.
`npm run qa -- --update-baseline` saves this run's FPS as the new baseline. FPS is only comparable on the
same machine, so the baseline notes where it was recorded. First time on a computer: `npm install`.
The page exposes a small test hook (`window.__lobbyQA`) only when opened with `?qa`.

## Deploy

The live site (https://s2626.netlify.app/) is deployed by hand with the Netlify command-line tool. Pushing to GitHub does not update it yet.

The first time on a computer:

```bash
npm install -g netlify-cli
netlify login      # opens the browser to sign in
netlify link       # pick the existing site s2626
```

Every deploy after that:

```bash
netlify deploy --build            # builds, then gives you a draft URL to check
netlify deploy --build --prod     # publishes to https://s2626.netlify.app/
```

`netlify.toml` tells Netlify to run `npm run build` and publish the `dist` folder. Deploy from the branch you have checked out, so check `git status` and the branch name first. After a production deploy, open the live site and look at Spirograph, Spiro Flow, and Flow Field on a phone and on a computer.

## Code structure

`index.html` is the page. Vite serves it and loads `src/main.js`, which wires the picture, the menu, and input together.

```mermaid
flowchart TD
  html[index.html]
  main[src/main.js]
  viz[Visualizer]
  shaders[shaders/index.js]
  custom[shaders/custom]
  settings[SettingsPanel]
  presets[PresetManager]
  specs[uniformSpecs.js]
  map[uniformMap.js]
  music[MusicMode]
  drift[DriftManager]
  phone[MobileBar and touchGestures]
  desk[TransportBar and helpMode]

  html --> main
  main --> viz
  main --> settings
  main --> presets
  main --> music
  main --> drift
  main --> phone
  main --> desk
  viz --> shaders
  shaders --> custom
  settings --> specs
  settings --> map
  viz --> map
  presets --> specs
  music --> viz
```

| Piece | What it does |
| --- | --- |
| `src/main.js` | Starts the app, connects the menu, presets, music, gamepad, logos, and gestures. |
| `src/Visualizer.js` | Three.js renderer, trail buffer, and the draw loop. |
| `src/shaders/index.js` | Built-in modes: Spirograph, Spiro Flow, Kaleidoscope, Flow Field, Metaballs, Wormhole, Ripple Layers. |
| `src/shaders/custom/` | Extra modes loaded at startup: Ribbons, Orb, Tunnel, Chamber, Star Spin, Spectrum, Mandala, and Reaction. |
| `src/midiInput.js` | Web MIDI. The map in Controls can point a knob or pad at a slider. |
| `src/uniformSpecs.js` | Slider ranges and defaults. Most sliders are 0–100. Counts and color channels keep their own units. |
| `src/uniformMap.js` | Turns those slider numbers into the values the shaders use. |
| `src/paletteGlsl.js` | Shared color palettes, including whiteness and blackness. |
| `src/SettingsPanel.js` | The menu. Display is first. Colors has its own folder. Folders start closed. |
| `src/PresetManager.js` | Built-in presets and smooth changes between them. |
| `src/DriftManager.js` | Slow motion of sliders: random, left to right, right to left, or ping-pong, with a 1–5 limit. |
| `src/MusicMode.js` | Microphone or tab audio, bands, and channels that can drive settings. |
| `src/TransportBar.js` | Desktop toolbar: mode, preset, save, tutorial, and help. |
| `src/helpMode.js` | After you click ?, hovering a control shows what it does. |
| `src/MobileBar.js` and `src/touchGestures.js` | Phone bar and touch controls. |
| `src/textOverlay.js` | On-screen text and the notepad. |
| `src/GamepadController.js` | Gamepad menu and playback. |

## Using it

Open the menu with **Space** (press it again to close). A second tap quickly after the first moves the menu to another corner. On a phone, double-tap the picture.

**Display** holds the everyday controls:

- **Quality** is Full, Balanced, or Lite. Lite is easier on a phone.
- **FPS lock** lowers resolution, then Quality, if the picture falls under the target (30 by default).
- **Ease (s)** is how long a slider change takes to arrive. 0 is instant. 10 seconds is very slow.
- **Post FX** is a filter on the finished picture: vignette, grain, chromatic fringing, contrast, hue, scanlines, posterize, and beat punch. Beat punch follows the music when capture is on.

**Modes** are the pictures. Orb, Tunnel, and Chamber are the 3D ones. Look around with drag, a trackpad scroll, or Look X/Y. Star Spin draws moving stars and spiro shapes, with a Noise slider like several of the other modes. Spectrum shows audio bars from Music Mode (gentle idle bars when no audio is on). Mandala draws turning rings of petals. Reaction grows coral, cell and maze patterns that keep changing.

**Overlay** puts a second mode on top of the current one. Mix, Add, and Multiply change how they combine. Swap A and B trades which one is in front.

**Performance** (the P key, or the button in Controls) cycles presets on its own and drifts a few sliders, so the picture can run without hands.

**Kiosk (lobby start)** (the K key, or the button in Controls) is one switch for a lobby screen. It goes fullscreen, turns on Performance mode, hides the menu, turns off Pause when not active (so the screen stays awake), and hides the mouse pointer when it stops moving. Press K again to put everything back. Opening the site as https://s2626.netlify.app/?kiosk starts in Kiosk mode; fullscreen then begins at the first click or key press, because browsers only allow fullscreen after one.

The mouse pointer hides by itself after 3 still seconds over the picture, in any mode. Move the mouse to bring it back. Over the menu it stays visible.

**MIDI** (the MIDI button in Controls; it reads MIDI · on / off) listens for a controller. Controls → MIDI mapping has two lists: Knobs & faders (CC numbers) and Pads & keys (note numbers). Each row shows the knob or pad on the left and what it does in the dropdown. To move a row to a different knob or pad, press Learn and then touch it; Learn turns MIDI on if needed. Last heard shows what your controller just sent. Pads not in the list go to the next preset. Reset to defaults restores the Launchkey Mini and DDJ-FLX4 layout.

**Trails** are the marks left by Spirograph, Spiro Flow, Flow Field, and Star Spin. Trail Decay at 100 keeps the color instead of fading it.

## Keyboard shortcuts

These work on a computer when the notepad is closed.

| Key | What it does |
| --- | --- |
| **Space** | Open or close the menu. Press it twice quickly to move the menu to another corner. |
| **M** | Move the menu to another corner. |
| **H** | Hide or show the menu and the FPS line together. |
| **F** | Fullscreen on or off. |
| **P** | Performance mode on or off (cycles presets on its own). |
| **K** | Kiosk mode on or off: fullscreen, Performance, menu hidden, never pauses. |
| **?** (Shift + /) | Open or close the tutorial. |
| **Esc** | Close the tutorial or the notepad. |
| **↑ / ↓** | Zoom in or out on the current mode. |
| **← / →** | Change the mode's main count (for example orbits, mirrors, particles, or blobs). |
| **Z** | Random motion: speed, bloom, and trails. |
| **C** | Random colors. |
| **X** | Random shapes: segments, morph, and zoom. |
| **B** | Party burst: motion, colors, and shapes at once. |
| **R**, **V**, or **Y** | Jump to another preset of the same mode. |
| **[ / ]** | Previous or next logo pack. |

Double-click the picture to open the menu. The toolbar ◀ and ▶ buttons step to the previous or next mode.

## On a phone

Phones and touch tablets get a bottom bar. A computer keeps the lobby menu. Double-tap the picture, or double-click on a computer, to open settings. Tap the preset number to cycle presets. Drag to look around, and pinch to zoom.

## Lobby setup checklist

For a screen that runs on its own for hours:

1. Use a computer connected to power. The page asks the browser to keep the screen awake while it runs (Chrome, Edge and Safari support this on https), but turning off sleep and the screensaver in the system settings is still the safest backup.
2. Open https://s2626.netlify.app/ in Chrome or Edge on the lobby screen. With a projector or second monitor, drag the window to that screen first.
3. Pick a mode and preset. Set **Quality** to Balanced or Lite on a weaker machine, and turn on **FPS lock**.
4. Add the logo in the menu and set its size and opacity.
5. If you want music: turn on Music Mode, allow the microphone, and check that the picture reacts.
6. Press **K** for Kiosk mode. That one key does fullscreen, Performance mode, hides the menu, keeps the screen awake, and the mouse pointer hides once you stop moving it. (Or bookmark https://s2626.netlify.app/?kiosk and click once after it opens.)
7. Press **H** if you also want the FPS line gone.
8. Watch it for a few minutes to make sure it stays smooth, then leave it running.

## Roadmap

See [IMPROVEMENTS.md](./IMPROVEMENTS.md) for the prioritized backlog.
