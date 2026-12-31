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

`./viz.sh` does the last two steps in one go: it installs the libraries and starts the dev server for the version you have open.

To make a production build:

```bash
npm run build
npm run preview
```

## Trying a new version (test page)

The test page is one address that always shows the version being tried out. Start it once and leave its Terminal window open:

```bash
cd /Users/s21/lobby-visualizer-s2626/.worktrees/test-tools
node test-page.mjs serve
```

- **On the Mac:** http://localhost:5173
- **On a phone on the same Wi-Fi:** the `https://…:5443` address it prints. The phone warns once about the certificate, because the Mac made it itself: choose to show details and visit the website anyway. It is https because phones only share tilt and shake with secure pages. Others on the same Wi-Fi can open this address too while the test page runs.
- **Away from home:** https://test--s2626.netlify.app, when a version was also sent there (`--online`).

When a new version is put on the page, open pages reload by themselves after a second or two. Presets saved on the page are copied to `.worktrees/test-data/` before the next version comes.

For Claude threads: commit, then run this in your own folder.

```bash
node /Users/s21/lobby-visualizer-s2626/.worktrees/test-tools/test-page.mjs show "what to try"
```

It refuses while another branch is still being tried. `done` frees the page once Captain J is finished, `status` says what is on it. The script is `scripts/test-page.mjs`; the copy in `.worktrees/test-tools` is there so it works from every branch, so copy it again after changing it.

## Quality check

`npm run qa` builds the site, opens it in headless Chrome and checks that:

- every shader loads with no console errors and draws a picture (one screenshot each),
- FPS per shader is no more than 20% below the saved baseline in `qa/baseline.json`,
- the keyboard shortcuts, MIDI (with a fake controller), Performance, Kiosk, Calm and Instrument mode still work,
- every menu button and control works, and picking a preset leaves nothing over from the look before.

The report and screenshots go to `qa-output/<time>/` (not committed). Exit code 0 means everything passed.
`node scripts/saved-looks.mjs` draws the looks of an older version in both versions and lists the ones that changed.
`node scripts/frame-time.mjs` compares two builds: how long one frame takes (fps stops at 60, so it can't show
that something got lighter) and whether both draw the same picture. How to use it is at the top of the file.
`node scripts/audit.mjs --set presets` (or `sliders`, `effects`) measures whether every preset and slider really does something, and which
presets look alike. The list that came out of it is [qa/FINDINGS.md](qa/FINDINGS.md).

`npm run qa:gpu` does the check of `npm run qa` with the computer's own graphics chip instead of software drawing, so dots and lines look
as they do on a real screen. Its speeds have their own baseline, `qa/baseline-gpu.json`.

`npm run qa -- --update-baseline` saves this run's FPS as the new baseline. FPS is only comparable on the
same machine, so the baseline notes where it was recorded. First time on a computer: `npm install`.
The page exposes a small test hook (`window.__lobbyQA`) only when opened with `?qa`.

`node scripts/sound-check.mjs` measures the visualizer's own sound: it plays every soundscape and every click faster
than real time and fails when one is silent, too loud or distorted. `--wav folder` also saves them, to listen to.

## Deploy

Netlify builds the live site (https://s2626.netlify.app/) from the `main` branch by itself: every push to `main` on GitHub goes live a minute or so later. Pushing any other branch changes nothing on the live site.

`netlify.toml` tells Netlify to run `npm run build` and publish the `dist` folder. After a push to `main`, check the build in Netlify's **Deploys** tab, then open the live site and look at Spirograph, Spiro Flow, and Flow Field on a phone and on a computer.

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
| `src/trailOverlap.js` | The "When trails overlap" choices: how a new mark combines with an older one. |
| `src/liquidTrails.js` | Spiro Flow's **Melt together** and **Wet shine**: turns the finished trails into rounded, glossy liquid. |
| `src/shaders/index.js` | Built-in modes: Spirograph, Spiro Flow, Kaleidoscope, Flow Field, Metaballs, Wormhole, Ripple Layers. |
| `src/shaders/custom/` | Extra modes loaded at startup: Ribbons, Orb, Tunnel, Mirror Room, Block Hall, Crystal Cave, Star Spin, Spectrum, Mandala, Reaction, Life, Cyclic, Fractals, Optical Illusions, Spiro Knot, Spiro Lace, Spiro Marble, Crystal 2D, Crystal 3D, Aurora, Fireworks, Particles, Landscape, City, Water, Rainy Window, Jellyfish, Clockwork, Code Rain, and Smoke. The list's families are in `VISUAL_GROUPS` in `src/shaders/index.js`. |
| `src/ownColors.js` | Which presets always keep their own colors, for Surprise me and the Kiosk playlists. |
| `src/surprise.js` | Surprise me: picks another visual, one of its presets and new colors (looks named after a color keep theirs). |
| `src/dayShow.js` | Follow the time of day: what a show plays from dawn to night (`DAY_PARTS`), the weather of each season, and the preview of a whole day. |
| `src/lifeCycle.js` | Grow & change: the clock of a life, the story of every visual (`STORIES`), and the shader parts that let things grow. |
| `src/endlessZoom.js` | Endless zoom: the visuals in the mixer lie in each other and the view sinks into them. |
| `src/seed.js` | Seed: other versions of the same look. The slider steps for every visual, and the random numbers the simulations start from. |
| `src/presetLayers.js` | The layers a preset can hold: reading them from presets, files and links. |
| `src/crystalSims.js` | How the crystals grow: freezing water for Crystal 2D, mineral faces for Crystal 3D. |
| `src/particleSim.js` | How the particles of Particles move, and how a push reaches them. |
| `src/galaxies.js` | The galaxies of Particles: where each star belongs, and how the camera stands. |
| `src/textOverlay.js` | Your words on the picture. The looks and ready-made styles are in `src/textLooks.js`, the bent lines in `src/textShapes.js`. |
| `src/logoFx.js` | Moves the logo: bounce, jiggle, glitch, shatter. The packs' drawings are in `src/logoPackArt.js`. |
| `src/rhythm.js`, `src/pieceMoves.js` | What moving text and logos share: when the music hits, and how pieces fly and wobble. |
| `src/colorRows.js` | One row with a color picker for every red, green, blue trio. |
| `src/idleRows.js` | Dims menu rows that wait for another setting, and says which one. |
| `src/menuModes.js` | The Simple and the Pro menu: which ten settings Simple shows, and the headings that keep Pro two clicks deep. |
| `src/menuSearch.js` | The **Find a setting** box at the top of the menu. |
| `src/vibes.js` | The moods of a Kiosk show, which presets they play, and the playlist. |
| `src/kioskSetup.js` | The questions before Kiosk starts. |
| `src/fewAtATime.js` | Auto, a few at a time: sliders that take turns. |
| `src/kioskExit.js` | The button that leaves Kiosk without a keyboard. |
| `src/launchkey.js` | The ready-made Launchkey Mini MK3 layout: pads, knobs, strips, keys and pad lights. |
| `src/minilogue.js` | The ready-made Korg minilogue xd layout: which setting each knob and switch moves, joystick and keys. |
| `src/midiPlay.js` | What both layouts share: a knob that moves a slider without a jump, and keys that play on top of the picture. |
| `src/midiInput.js` | Web MIDI. The map in MIDI controller setup points knobs at settings and pads at actions. |
| `src/uniformSpecs.js` | Slider ranges and defaults. Most sliders are 0–100. Counts and color channels keep their own units. |
| `src/uniformMap.js` | Turns those slider numbers into the values the shaders use. |
| `src/paletteGlsl.js` | Shared color palettes, including whiteness and blackness. Three-color palettes such as Sunrise are listed in `BLEND_PALETTES` in `src/uniformSpecs.js`. |
| `src/SettingsPanel.js` | The menu. Display is first. Colors has its own folder. Folders start closed. |
| `src/PresetManager.js` | Loading presets, and smooth changes between them. |
| `src/presetList.js` | Every built-in preset. A new one goes here. |
| `src/store.js` | What the browser remembers: reading and saving a setting. |
| `src/shaders/common.js` | Shader pieces that several visuals share. |
| `src/barButtons.js` | The buttons that the toolbar and the phone bar share. |
| `slimBuild.js` | Makes the built app smaller: shaders and styles without comments and spaces, and only the used parts of three.js. |
| `src/rangeDrift.js`, `src/rangeDriftRows.js` | The Drift button: sliders that move between their two handles, and those handles in the menu. |
| `src/turning.js` | What the mouse, a finger or a tilted phone turns in each visual, in 3D or flat. |
| `src/echo.js` | Echo: copies of the picture that grow, turn and fade. |
| `src/tapTempo.js`, `src/secondScreen.js`, `src/clipRecorder.js` | Tapping the beat, the window for a second screen, and recording a clip. |
| `src/sliderArrows.js` | The arrows beside the sliders: one click and a slider creeps that way. |
| `src/DriftManager.js` | Slow motion of sliders: random, left to right, right to left, or ping-pong, with a 1–5 limit. |
| `src/smoothChanges.js` | Smooth changes: sliders that glide, and blending from the old picture to the new one. |
| `src/MusicMode.js` | Microphone or tab audio, bands, and channels that can drive settings. |
| `src/TransportBar.js` | Desktop toolbar: mode, preset, pause, reset, save, tutorial, and help. |
| `src/visualPicker.js` | The visual's name in the toolbar and phone bar: click for the next one, ↕ for the list. |
| `src/helpMode.js` | After you click ?, hovering a control shows what it does. |
| `src/MobileBar.js` and `src/touchGestures.js` | Phone bar and touch controls. |
| `src/autoMouse.js` | The invisible hand that moves the picture in patterns. |
| `src/keyboardHelp.js` and `src/instrumentMode.js` | The list of every key and button (/), and playing presets from the keyboard (I). |
| `src/backgroundMode.js` | `?background`: only the picture, for behind another website. |
| `src/calmMode.js` | The limits Calm puts on speed, flashes and motion. |
| `src/autoQuality.js` | Auto quality: draws fewer pixels when the device can't keep up, and more again when it can. |
| `src/phoneMotion.js` | Phone motion: tilting, moving and shaking a phone or tablet. |
| `src/surface.js` | Surface & Texture: shine, bumps and wear, and how a visual puts a material on its own shapes. |
| `src/surfaceMaps.js` | Paints the eight materials (stone, wood, bricks…), once, when one is picked. |
| `src/sound/ownSound.js` | The visualizer's own sound: the switch, the volumes, when it must be silent, and when the voice speaks. |
| `src/sound/showSound.js` | The sound of a show: what each mood and energy does to the music, how one look flows into the next, and the soft notes when Auto brings something in. |
| `src/sound/soundscapes.js` | One recipe for each visual (mood, chords, instruments, the sounds of the place), and the composer that plays it. |
| `src/sound/galaxySounds.js` | What each kind of galaxy changes in that music. |
| `src/sound/sceneSounds.js`, `src/sound/pictureNow.js` | Sounds for what starts by itself in a picture (towers, jellyfish, the endless zoom), and what the picture shows at this moment. |
| `src/sound/clickSounds.js` | What a click sounds like in each visual. |
| `src/sound/instruments.js`, `src/sound/notes.js`, `src/sound/SoundEngine.js` | The instruments, made from plain waves and noise; which notes fit together; and the mixing desk with the limiter. |
| `src/sound/speaker.js`, `src/sound/spokenLines.js` | The spoken voice and what it says. |
| `src/taps.js` | What a click on the picture sets off inside a visual, and how to add that to another one. |
| `src/lookAhead.js` | A tiny first picture that tells Crystal Cave how much empty air every part of the screen looks through, so the real picture can skip it. |
| `src/clickEffects.js` | The short animation on whatever you press in the menu, toolbar or phone bar. |
| `src/GamepadController.js` | Gamepad menu, playback and camera (the sticks). |
| `src/beatWait.js` | **Change on the beat**: a preset change that is due waits for the next group of 8 beats. |

## Using it

Open the menu with **Space**: the first press shows the toolbar, the second opens every setting, the third hides it. Press Space twice quickly to move the menu to another corner. On a phone, tap **Settings** on the bottom bar (or double-tap the picture).

The menu comes in two sizes:

- **Simple** is what you see the first time: ten controls. The visual, its preset, colors, speed, zoom, the two settings that change this visual the most, Mirror, Wrap onto (3D) and Listen to music. The small stripe beside a row has the color of the section it belongs to.
- **Pro** is the whole menu. The button at the top (**Pro menu: show everything**) opens it, and **Simple** in the same place goes back. This browser remembers which one you use. Search (**G**) and the pads of a Launchkey open Pro by themselves, because they need the sections.

In Pro every setting is at most two clicks away: a colored section, then a section inside it. In there, headings such as *Snow settings* divide the list. The section colors are the same as the pad colors on a Launchkey. Pro starts with only Visual Settings & Layers open:

| Section | What's in it |
| --- | --- |
| **Visual & Presets** | Pick the visual and a preset, **Surprise me** (another visual, a preset and new colors with one press; Ctrl/⌘+Z goes back, locked sections stay), save your own, Performance (hands-free), Kiosk (lobby screen: asks for a mood and makes a playlist), MIDI, Instrument mode, the list of keys, and *Slideshow* (step through presets on a timer; **Change on the beat** makes each change wait for the music). |
| **Display & Quality** | Quality (Full, Balanced, Lite), **Auto quality**, FPS lock, resolution, trails, menu size and position, **Picture on a second screen**, **Record a clip**, and **Click effects**. |
| **Visual Settings & Layers** | The mixer: one fader for each visual in the picture. The first is the main visual, and **+** lays up to four more on top. Where a layer is dark and empty, the visuals below show through, so all of them can be at full strength (**Blend** also has Cover, Add and Multiply). Below the faders are the main visual's own sliders, then a section with each layer's own settings. Ribbons has **Swirl** (bends the ribbons into slow whirlpools), **Softness** (veils instead of bright lines) and **Randomness** (how differently the ribbons move) there. |
| **Look & Colors** | *Overall Look*: speed, scale, complexity, brightness, bloom and panning, for every visual, and **Seed** (0 is the look as it was made; every other number is another version of it, with other shapes and places in the same colors, and the same number always gives the same one). *Colors*: 56 palettes (the last one, Custom, uses your own three colors), where the colors change across the picture (**Color along**: rings, spiral, side to side, checkers, marble and more), invert and color tweaks. |
| **Movement** | *Camera & Motion*: camera zoom and angle, Keep turning, Zoom pulse, Orbit drift, Sway, Follow pointer, ripples, **Mouse sensitivity**, and **Invisible hand** (the picture moves by itself in a pattern). *Endless zoom*: sinks into the picture for ever. *Grow & change*: lets the visual grow, bloom, get old and start again. *Drift Timing (slow change)*: how often and how slowly drifting sliders wander. |
| **Effects** | Six kinds, each works on every visual. *Mirroring & Pattern*: mirrors, kaleidoscope slices, repeat as a grid or bricks. *3D Effects*: wrap the picture onto a globe, column, tunnel, floor, turning cube, donut or diamond, the walls of a room, or a relative of the donut (knot, rope ring, twisted ring, Möbius ring, linked rings, coil ring). With **Flow into the next** the donut and its relatives slowly melt into each other, and **Each shape stays** sets how long each one rests; **Stand out in 3D** (blocks, thick shapes or paper layers made from the bright parts), waving cloth, a shiny floor that mirrors the picture, tilt, depth, fisheye, red/blue glasses. *Post Effects*: vignette, grain, contrast, hue, soft glow, edge glow, pixelate, halftone dots, wave warp, glitch, **Echo** (everything that moves leaves copies behind that grow or sink away, turn into a spiral and change color) and more. *Weather & Sparkle*: snow, rain, confetti, twinkles, floating lights, light leaks and lightning, with **Depth** (0 is flat; higher adds tiny ones far behind the bright parts and big blurry ones close by), **Falls** (down the screen, towards you as if you lie on the ground and look up, or away from you; with **Lands on you** for how much settles on the screen and melts), eleven shared settings such as wind gusts under **Settings for all of them**, and a folder for each effect with its own color (twelve choices, with **My color** for any color you pick), size, population, speed and shape: ice crystals, petals or leaves instead of snow dots, snow on the ground, splashes and **drops on the glass** for rain, streamers and foil for confetti, soap bubbles, sun rays and lightning bolts (Calm keeps lightning off). *Retro & TV*: Game Boy, green or amber screen, sepia, heat camera, dither, a curved old TV, static and old film. *Surface & Texture*: **Shine** (100 is normal, 0 is matte like chalk), and **Texture** makes the surfaces stone, hammered or brushed metal, leather, wood, cloth, cracked clay or bricks, with a bump height, a size and **Wear** (0 is brand new; higher rubs the color off and leaves dirt in the hollows). The ↻ on Effects puts all six back to normal. |
| **Music & Sound** | *Own sound & voices*: music, click sounds, singing and a spoken voice that the visualizer makes itself (see [Sound](#sound)). *Listen to music* (Music Mode): the picture follows the microphone, a browser tab's sound, a beat you tap (**T**), or its own sound. *Paint with sounds*: the row of colors at the bottom of the menu stays in sight while you scroll. Each color is a sound (hi-hats are red). Click a color, then click the settings that sound should move: they take its color. The same color again, or **Erase**, takes the paint off, and Esc puts the brush down. The louder that sound, the further the setting goes; *Sensitivity* says how far. Your slider stays where it is. *Quick setups* paints a few settings for you, or wipes all paint. |
| **Text & Logo** | *Text Overlay*: your own words on top of the picture, with font, color, outline, glow, background box, position, animations (including ticker and typewriter), rotating messages, and a live clock with `{time}`, `{day}` and `{date}`. **Ready-made style** sets it all in one click (Neon club, Broken glass, On fire, Secret code and more); **Look** makes the letters chrome, gold, fire, ice or a sound meter; **Shape** bends the line into an arch, circle or wave; **Move with the Music** lets a beat, the bass or the voice drive the animation. *Logo Overlay*: your own image or a logo from a **Pack** (Pride, Music, Party, Space, Pixel Arcade, Mind Benders, Nature, Shout-outs) in white, black or color. **Movement & Music** makes any logo bounce, jiggle, hop around, glitch, shatter and more, up to 12 at once. |

**Find a setting** (the box at the top of the menu) searches every section, setting, visual and preset. Type part of a word, such as snow or neon, and press Enter or click a result: the visual or preset opens, or the right section unfolds and the row lights up. **G** puts the cursor in the box, and after a search the arrow keys start from the row it found.

A closed section says what is inside, and has a colored **dot** while something in it is on. Settings that can't do anything yet are folded away: *Snow settings* appears when it snows, *Box color* when there is a box. **Show … more settings** at the end of a section shows them all.

**Undo** (the bent arrow in the toolbar, or Ctrl/⌘ + Z) takes back the last thing you did: a slider, Reset, a random look, another preset or another visual. It remembers the last 30 steps.

Each section header has **↻** (reset the section to its defaults) and **🔓/🔒** (lock: keep the section as it is when a preset loads). Picking a preset puts every unlocked section back to normal first, so mirrors, filters or camera moves from the look before don't carry over.

**Choices** (boxes with ↕ at the end, and on/off switches) click through: one click moves to the next choice, a double-click puts the normal setting back, and the ↕ end opens the whole list. The small square left of a slider is its **drift** switch.

**Drift** (the button at the top of the menu) makes sliders move slowly from one side to the other and back. While it is on, every slider has a line with two handles under it: drag them to the lowest and the highest value, and that slider starts to move. The numbers at the end of the line switch it off and on. **Drift speed** sets the pace for all of them, from 5 minutes (0) through about 24 seconds (50) to 2 seconds (100) from side to side. It works on every visual, and a slider that visuals share, such as Zoom, keeps its handles when you go to another one. Press Drift again and everything stands still. This browser remembers the handles; the button itself is off when the page starts.

**The arrows** ◀ ▶ beside a slider move it slowly by itself: one click and it creeps that way, about 24 seconds for a whole slider, and stays where it ends up. Click the same arrow again to stop it on the way, or the other one to turn it around. **Drift speed** sets the pace here too, and while Drift is on the two handles are the ends. The sliders of layers have them as well.

**Smooth changes** (at the top of each section, on until you turn it off) makes every change there gradual, as if you dragged the slider slowly: sliders glide, colors mix from one palette into the next, mirror slices are added one at a time, and shapes blend over. **Change speed** under it goes from one step every 0.1 seconds (0) to at once (100). For whole presets and visuals, **Smooth transitions** in Visual & Presets does the same (also on until you turn it off), and **Fade length (s)** under it sets how long it takes. This browser remembers all of them.

Every visual has its own extra sliders at the end of its settings (for example Glow, Sparkle, Wobble, Rainbow, Spin, Planet rings, Rising sparks, Grid lines). They all start off, so saved presets look the same until you move them.

The first time someone opens the site, a small card in the corner offers **Start the lobby show**, **Play with it** and **Show me around**. It shows once per browser and never in Kiosk mode.

**Visuals** are the pictures. Each one's settings start with the sliders its preset uses; **Show … more looks** at the bottom unfolds the extra ones. Orb, Tunnel, Mirror Room, Block Hall, Crystal Cave, Spiro Knot, and Crystal 3D are the 3D ones. Drag with the mouse to move the picture, turn the scroll wheel to zoom, and press the scroll wheel and drag sideways to turn it (without a scroll wheel: hold Shift and drag). **Orb, Spiro Knot, Crystal 3D and Particles** turn in 3D that way, all the way round and also over the top, so you can look at them from behind; **Tunnel** turns your head, so you can look back where you came from. In **Mirror Room, Block Hall and Crystal Cave** a plain drag already looks round, 360 degrees. Any other visual turns in 3D too once it is wrapped onto a shape (Effects → 3D Effects → **Wrap onto**: globe, cube, donut and more), and flat ones turn as a whole picture (**Camera angle**). The sliders are **Turn** and **Keep turning** (or **Keep looking round**), under **Show … more looks**; for a shape **Turn the shape** and **Tip the shape**. On a phone, swipe with one finger. Star Spin draws moving stars and spiro shapes. Spectrum shows audio bars from Music Mode (gentle idle bars when no audio is on). Mandala draws turning rings of petals. Reaction grows coral, cell and maze patterns that keep changing. Life runs Game of Life style cells, and Cyclic makes waves of color that chase each other, each new square growing to full size (**New squares** picks how: grow, pop in, bounce, fade in, or grow and fade; **Smoother steps** gives each one more time; **Drop shape** makes its fresh bursts land as stars, hearts, rings and more); in both, the last quarter of **Zoom** goes in until a few cells fill the screen; **Population** sets how full Life, Cyclic and Reaction are. Optical Illusions has eight tricks for the eye, picked with **Illusion**; slide **Illusion strength** to 0 to see what is really there, or turn up **Show the secret** to let it reveal itself now and then.

**Mirror Room**, **Block Hall** and **Crystal Cave** are places you stand inside.

- **Mirror Room**: a few lights in a room of mirrors become hundreds. **Lights** picks globes, paper lanterns, cubes or rings; **Mirror fade** sets how endless it looks.
- **Block Hall**: a hall whose floor, walls and ceiling are blocks that slide in and out. **Movement** picks how: swell, pistons, rings, stairs or city; **Push** sets how far.
- **Crystal Cave**: glowing crystals around a still lake in a dark cave. **Crystals**, **Hanging stone** and **Lake waves** shape it; veins, beams of light, fireflies, mist and drips start off.

**The two crystal generators** grow crystals with the rules nature uses. A crystal grows, stays for a while, melts, and a new, different one starts. They have 15 and 16 settings of their own (besides colors and zoom) and open on their own preset.

- **Crystal 2D** freezes water on a flat grid (Kobayashi's model of freezing, from 1993). Freezing gives off heat, and a tip that sticks out into the cold gets rid of it fastest, so it runs ahead and becomes an arm. Settings: Arms, Crystals, Branches, Straight arms, Wildness, Mixed directions, Growth speed, Stay time, Facets, Glow, and the extras Growth rings, Clear ice, Glowing tips, Heat map and Sparkle.
- **Crystal 3D** grows Quartz, Emerald, Topaz, Calcite, Fluorite, Diamond or Garnet with the face angles of the real stone. Every face moves outward at its own speed, and the slow ones end up biggest (Wulff's rule, from 1901). **Keep growing** makes the growth last up to 12 times as long, with new crystals coming in between: its presets grow for about three and a half minutes. Settings: Mineral, Crystals, Length, Corner faces, Uneven faces, Big and small, Spread, Growth speed, Keep growing, Stay time, Clearness, Spin, Inner light, and the extras Ghost layers, Growth lines and Rainbow fire.

**Fractals** draws patterns that repeat themselves smaller and smaller. Pick one with **Fractal**: Julia, Mandelbrot, Burning Ship, Newton, Triangles, Snowflake, Bubbles or Crystal. **Dive** sets how deep it slowly zooms in before it comes back out (0 stays at the surface), **Morph** how much the shape changes over time, **Arms** how many arms or corners it has, and **Complexity** how fine the detail is. Light threads, Raised look, Map lines and Light waves are extra looks that start off.

**Three relatives of Spiro Flow** use the same spirograph loops in other ways. Like Spiro Flow, each one opens on its own preset, and each has five:

- **Spiro Knot**: the loop as one glossy cord in 3D that slowly turns. **Loops** and **Windings** together choose the knot, **Petals** bends it into a flower. Extras: Running light, Rope, Oil colors, Beads, Second cord and Stardust.
- **Spiro Lace**: rings of fine threads woven over and under each other, like the patterns on banknotes. **Petals**, **Rings** and **Threads** set the weave, **Swirl** winds it into a spiral. Extras: Shimmer, Beads, Flower shape, Cloth waves, Colored glass and Gold thread.
- **Spiro Marble**: sticks run on spirograph loops through a screen full of wet paint and drag it into swirls. **Paint** picks how it was poured, **Stirring sticks**, **Stirring** and **Swirl size** how it is mixed. Extras: Gold lines, Comb, Bubbles, Pearl, Neon edges and Ragged edges.

**Eight scenes** are unlike anything else in the list. Each opens on its own preset:

- **Aurora** (called Northern Lights before): slow, soft curtains of light in an empty sky. **Direction** turns which way the light streams, **Drift** sets how fast the curtains glide and to which side, and **Blending** how much they melt into each other. A moon and shooting stars are extras.
- **Fireworks**: rockets that climb and burst into real particles. **Shooting speed**, **Explosion speed**, **Gravity** and **Trail length** change how they fly. **Second explosions** and **Third explosions** let the sparks burst again, **Smoke** leaves puffs that catch the light, and **Wind** blows everything sideways.
- **Particles**: up to 65,000 particles that each remember where they were, so they can be pushed away and find their way back. **What they do** picks currents, a galaxy, a fountain, a tornado, shapes (ball, ring, heart, cube, knot) or a sea. **Look** makes them dots, stars, bubbles or hearts. **Energy**, **Turbulence** and **Hold together** change how they move. The extras **Mouse pull**, **Bursts** and **Jump on the beat** start off. With What they do on Galaxy, **Galaxy** picks one of eleven kinds: the Spiral, a grand spiral, a barred spiral like our own Milky Way, a feathery one, a ring, a wheel with spokes, a sombrero seen from the side, a ball of stars, two galaxies that meet, one with jets from its middle, and a loose star cloud. Taking turns goes from one to the next. **Arms**, **Winding** and **Seen from** shape it, and **Real star colors**, **Glowing clouds**, **Dark dust** and **Far stars** make it look like a photo from space; at 0 they are off.
- **Rainy Window**: drops that gather and run down the glass in front of blurred city lights.
- **Jellyfish**: glowing jellyfish that pulse and swim up through deep water. When one leaves at the top, a new one comes up from below. **Rising** sets how fast (0 = they stay), and **Different kinds** mixes moon jellies, sea nettles, box jellies, lion's manes, cauliflower and fried egg jellies, small and big.
- **Clockwork**: gear wheels that really mesh, each turning the next, in metal or bright toy colors. **Big and small** mixes the sizes, **Planet gears** adds rings with teeth inside and small gears that travel round in them, **Oval gears** adds pairs that are not round and still fit, and **Straight gears** adds long bars with teeth that slide along (a rack and pinion). **Drawn as** changes what they look like: **Plain** is flat color without texture, **CAD model** looks like a 3D design program, and **CAD drawing**, **Blueprint** and **Ink drawing** are technical drawings with center lines and sizes. **Line thickness**, **Measurements** and **Paper** belong to those; Paper at 0 leaves only the lines, for a layer over another visual. **Draws itself** lets the lines of such a drawing (or CAD model) appear one after another, as if someone draws them. Then the gears start to turn, and later a new drawing begins (preset **Drawing Board**).
- **Code Rain**: streams of made-up letters running down the screen. **Streams**, **Stream length** and **Mixed speeds** shape the rain; Sway, Stray letters, Scan line and Color by column are extras.
- **Smoke**: slow colored smoke as **Clouds**, a **Rising column** or **Low fog**. **Thickness**, **Curls** and **Fine wisps** shape it; Light beams, Embers, Second color and Silver edges are extras.

**Three solarpunk visuals**, where nature and clean technology live together. Each has seven presets, one of them living (🌱):

- **Sky Gardens**: islands float over a sea of clouds, with woods, waterfalls, greenhouses, garden towers and windmills. **Time of day** goes from night with lit windows, through a golden evening, to a clear day. **Homes & windmills**, **Trees & vines** and **Waterfalls** set what is on them. Birds, Airships and Floating seeds are extras.
- **Sun Window**: a stained-glass window with a sunflower, vines and hills. The sun wanders behind it, so other pieces of glass light up all the time. **Petals**, **Rays** and **Curves** change the drawing, **Lead lines** the metal between the glass. Extras: Shimmer, Sun panels (the petals become solar cells) and Border.
- **Garden Town**: a green town seen from the air, with vegetable beds, orchards, corn, ponds, fields of sun panels and round homes with green roofs. **Town plan** is Open country, which slides by, or Round town, whose rings you sink into without ever landing. Little lights travel along the paths. Extras: Blossom, Clouds and Balloons.

**Natural colors** on all three goes from real greens and golds to only the colors of the palette.

**Scenery to put on top**: **Landscape** (quiet hills), **City** (a skyline with lit windows) and **Water** (mirrors the picture above it). They are see-through where there is nothing, so they are meant as layers: open Visual Settings & Layers, press **+ Add a layer** and pick one as its Visual. Put Water last, so it mirrors the other layers too. Performance and random picks leave them out.

**City** can be plain houses or a city of the future. **Buildings** picks a **Desert skyline** (needles, sails, twisted towers, as in Dubai), a **Planet city** (domes, discs and spires) or a **Sci-fi mix**. With **Grow with music** and Music Mode on, the bass slowly raises the big towers at the back, voices and melody the middle row, and hi-hats the slim ones in front; when a sound goes away, its buildings sink again. **Growing speed** sets how slowly. **Number of windows**, **Lit windows**, **Number of lights** and **Flying traffic** fill it with light. Skyline of Sound, Desert Skyline and Planet City are ready-made. Cities you saved before this keep their houses.

On their own they stand before a sky of their own: **Own sky** turns it on, and **Time of day** goes from deep night with a moon, through sunset, to a clear day. As a layer they start without it, because the picture below is their sky.

**Scenes**: a preset can bring its own layers. City under Northern Lights and Cabin by the Lake (Aurora), Harbor Fireworks (Fireworks), Fireflies in the Valley (Particles), Giant Planet Rising (Orb) and Flower Sun at Sea (Mandala) are ready-made. **Save as my own preset** keeps the layers you have on, and so do a preset file and **Copy link to this look**. The next preset without layers puts your own layers back as they were. Presets you saved before this have none and leave your layers alone.

**Endless zoom** (in Movement) puts the next picture in the middle of this one, and the view sinks into it, on and on. With one visual, that visual lies in itself. With layers, every visual gets its turn, and after the last one the first comes back. **Rise out** goes the other way. **Zoom speed**, **Distance apart**, **Window** (round, frame, diamond, flower, cloud, or melting in), **Soft edge**, **Twist** and **Shadow at the edge** change how it looks. **What sinks in** on All together keeps the layers on top of each other and lays that whole picture in itself. Landscape, City and Water always stay with the main visual. Presets that use it: Endless Petals (Mandala), Kaleidoscope without End (Kaleidoscope), Paint in Paint (Spiro Marble), Worlds within Worlds (Orb), and Through the Wormhole and Back (Wormhole). Calm slows it down.

The visual list is sorted into families: Lines & threads, Patterns, Places to travel through, Nature & scenes, Solarpunk, Scenery to put on top, Liquid & living, Objects & crystals, and Music.

**Clicks inside a visual**: click or tap the picture and the visual itself does something at that spot. A drag does not count as a click.

- **Fireworks**: a rocket flies there and bursts. **Life**: a seed bomb, with four gliders flying out of it when the rule is Conway or HighLife. **Cyclic** and **Reaction**: a new pattern starts there. **Crystal 2D**: a new crystal grows there, or the ice melts first if there is no water left.
- **Flow Field**: blows the dots away. **Metaballs**: one more ball. **Particles**: pushes the particles away; they find their way back. **Spiro Marble**: a drop of paint. **Aurora**: a shooting star. **Water**: a stone (click below the shore). **Rainy Window**: a big drop that runs down. **Jellyfish**: bubbles, and the ones nearby swim off a little. **Code Rain**: a wave of light runs through the letters. **Smoke**: a fresh puff.
- It works on layers too, and with zoom, mirrors and 3D shapes. **Click action** (Camera & Motion → Clicks & ripples) sets how big it is; 0 turns it off. Calm makes it slower and ignores a quick row of clicks.

Every click also sends a ripple out from that spot, on every visual (Camera & Motion → Clicks & ripples → Tap ripples sets how strong; 0 turns it off). **Ripple style** changes its look: rings, splash, swirl, shockwave, jelly or bubble, with **Ripple size** and **Ripple glow**. **Ripples by themselves** sends them by itself: on the beat of the music at random spots, on the beat from the middle, or like rain (**Rain amount** sets how much).

More ripple options, all at today's normal look until you move them:

- **Ripple speed** and **Ripple length**: slow motion to quick, and how long one keeps going.
- **Ripples per click**: 1 to 5 following each other from the same spot.
- **Ripple color**: rainbow, a new color each time, gold, blue, pink, green or violet.
- **Ripples do**: bend the picture, or only light it up.
- **Ripples while dragging**: leaves a trail behind the mouse or finger. 0 is off.

**Instrument mode** (the I key, or the button in Visual & Presets) lets you play the picture like a keyboard: every letter and number jumps to a preset of the current visual and sends a ripple from that key's spot. I or Esc stops it. Lock Camera & Motion first if you want to keep your own ripple style while you play. Starting Kiosk turns it off.

**Mouse sensitivity** (in Camera & Motion) sets how far the picture moves, turns or zooms when you drag, swipe or scroll on it. At 50 it moves as far as your hand does, on every visual. Lower is slower and finer, higher is faster. It is remembered in this browser and is not part of presets or shared links.

**Grow & change** (in Movement) gives every visual a life instead of the same motion for ever. **Life cycle** above 0 turns it on: the visual starts as a seed, grows, blooms, gets old, rests, and a new one starts that looks a little different. Each visual has its own story: a mandala opens ring by ring and drops its petals, a city is built house by house and goes to sleep, a machine is put together and rusts, drizzle becomes a downpour and clears up. The line at the bottom of the section tells what is happening now.

Presets with a 🌱 in front of their name live. Every visual has at least one, such as **Bud to Seed** (Mandala), **From Spark to Smoke** (Smoke) or **Winter Window** (Crystal 2D), and there are living scenes: **City under Northern Lights**, **Fire in the Woods**, **World over the Sea** and **Fireworks over the Hills**. Every new life has other colors and another layout than the one before; **New each time** sets how much.

- **Length of a life**: half a minute to half an hour, 4 minutes at 50. **New each time**: how different the next one is (the first is always the look you picked).
- **Clicks feed it**: young ones grow faster and old ones bloom once more. In Jellyfish, Metaballs, Aurora, Water, Spiro Marble and Sky Gardens something new grows where you click: a jellyfish egg, an island, a drop, a star, a water lily, a drop of paint. It stays until that life ends.
- **Go to the next stage** and **Start a new life** save you the waiting.
- It is off in every look, so presets look as they always did, except eight new ones that are made for it: Bud to Seed, Jelly Nursery, Crystal Season, Birth of a World, The Machine, Passing Storm, Fireworks Evening, and One Drop, Many Drops.
- In Performance, Kiosk and the website background each visual lives one life while it is on. **Shows grow and change** (Visual & Presets → Performance & kiosk options) turns that off. Looks you saved yourself stay just as you saved them.

**Invisible hand** (in Movement → Camera & Motion, at the bottom) moves the picture as if someone dragged it with the mouse. Pick a **Pattern**: circle, figure eight, side to side, spiral, flower, loops, star, straight sides, heart, bounce or scribble. Set its speed, size, shape and direction, and turn the whole pattern slowly for spirograph-like drawings. **Speed changes** makes the speed vary in smooth waves, at random, or in stop and go. It can also shake like a real hand, zoom in and out, and tap for ripples. On visuals with trails (Spirograph, Spiro Flow, Flow Field, Star Spin), **Drag the picture** draws the pattern on screen; **Glide the camera** moves the finished picture instead. It works at Speed 0 too. Picking a preset turns it off unless you lock the Invisible hand section.

**Performance (hands-free show)** (the P key, or the button in Visual & Presets) cycles presets on its own, goes on to the next visual after every third one (and to other presets of a visual when it comes round again), and drifts a few sliders, so the picture can run without hands.

**Playing it live**, like a VJ:

- **Tap the beat** (the T key, or the button in Music & Sound): press it in time with the music, four times or more. Whatever follows the music then follows that beat, without a microphone. Tap again to put it back in step. It is the choice **A beat you tap** under Source; **BPM** shows the speed.
- **Picture on a second screen** (Display & Quality): opens a window with only the picture, its text and logo, for a projector or a second screen; the menu stays on the laptop. Drag it there and double-click it. Keep the page with the menu open and in sight, because that one draws the picture.
- **Record a clip** (Display & Quality): saves the moving picture as a video in Downloads, up to 3 minutes. Without menu, sound, text and logo. Nothing leaves the computer.

**Follow the time of day** (Visual & Presets → Performance & kiosk options, off until you turn it on) gives a show a reason for what it plays and when. Performance, Kiosk and the website background then go by the clock of the computer:

| Time | What it shows |
| --- | --- |
| Dawn, from 6 | Everything wakes up: sunrise over water, buds, the first jellyfish. Slow, in soft colors. |
| Morning, from 9 | Light and calm: marble, lace, coral, a forest that grows. |
| Midday, from 11:30 | Bright and busy: a city under a blue sky, clockwork, kaleidoscopes. |
| Afternoon, from 14 | Lively: music bars, candy colors, a little faster. |
| Evening, from 17:30 | Warm: sunset, lanterns, campfire, fireworks, gold and copper. |
| Night, from 22 | Stars and galaxies, northern lights and moonlight. The spiral galaxy keeps coming back. |

- In winter the evening starts earlier and in summer later. Outdoor pictures get a little snow in winter, cherry petals in spring, floating lights in summer and leaves in autumn. December has Holiday Lights, and New Year's Eve has fireworks around midnight.
- The sky of the landscape, the city and the water stands where the sun is at that hour. The other looks wear colors that suit the time of day, and every round and every day has other shapes (Seed).
- **Preview a whole day** plays it all in two and a half minutes, with the time at the bottom of the screen, and then puts your own look back.
- For a screen that starts by itself, add `day` to the address: `https://s2626.netlify.app/?kiosk&day` (or `?background&day`).
- It only plays built-in looks. Presets you saved are never played by it or changed.

**Click effects** (at the bottom of Display & Quality) is the short animation on whatever you press: a glow around the box (the default), blink, sparkles, particle burst, ripple ring, shine, running light, confetti, a random one each time, or Off. **Strength** sets how far it reaches, **Size** how big the pieces are and **Brightness** how see-through it is. Length, number of particles and color (the section's color, white, rainbow or your own) can be changed, and **Try it** shows the result. They are remembered in this browser and are not part of presets or shared links. Calm, or a device set to reduce motion, keeps them gentle: no blinking.

**Pause / Play** (the button after the preset number in the menu bar) freezes the picture and starts it again. Changing a setting or preset also starts it again, so you can see the change. The browser may let the screen sleep while paused.

**Kiosk (lobby screen)** (the K key, or the button in Visual & Presets) is one switch for a lobby screen. First it asks **What should the show feel like?** (see below). Then it goes fullscreen, turns on Performance mode, hides the menu, turns off Pause when not active (so the screen stays awake), and hides the mouse pointer when it stops moving. Press K again to put everything back. Without a keyboard: move the mouse or touch the screen, then hold **Hold to leave the show** at the top right for a second and a half (a short tap does nothing, so passers-by don't stop the show). The FPS line is hidden too. Opening the site as https://s2626.netlify.app/?kiosk starts in Kiosk mode right away, with the answers of last time; fullscreen then begins at the first click or key press, because browsers only allow fullscreen after one.

**The vibe of a Kiosk show.** K opens four questions, with your last answers already picked, so K and then Enter (or K twice) starts the same show again:

- **Mood**: one or more of Calm & dreamy, Nature, Space, Cozy evening, Elegant, Fresh & hopeful, Playful, Party, Futuristic and Hypnotic, or My own presets. The presets of those moods become a playlist, and moods take turns. **A bit of everything** plays every visual, and **By the time of day** follows the clock.
- **Energy**: how fast things move and how long each look stays (Slow is about 40 seconds, Lively about 20; Seconds per preset stretches all of them).
- **Colors**: as the presets are, or warm, cool, soft, bright or gold. Looks that only make sense in their own colors, such as brass gears, keep them.
- **Sliders play by themselves**: off, a few at a time, or more.

With the sound on (S), the music fits the answers: Calm & dreamy is slow and soft with more singing and no beat, Party is bright and busy, and Slow or Lively change the tempo. One look's music flows into the next, and now and then a few soft notes tell that a slider came in or went back. Your own sound sliders stay where they are.

The line at the bottom says how long the playlist is. After the last look it starts again in another order, with other shapes.

**Auto, a few at a time** (Visual & Presets, under Auto) does the same for the look you are on, without a show. Sliders play like instruments: one comes in, then another, and then the first goes back to where the preset had it. Soft guests, such as floating lights or twinkles, come and go too. Auto moves every slider at once; this moves about three. It leaves alone what you move yourself and what is locked. Switch it off and everything is back where the preset had it.

**Background of a website**: https://s2626.netlify.app/?background shows only the picture, with no menu, messages, keys or gestures, and plays the hands-free show. Add `&calm` for a slow one, or a look from **Copy link to this look** (`?background#look=…`) to stay on one picture. The website is its own project and shows this address in an `<iframe>` behind its content, so either can change without touching the other's code. It draws at 65% resolution to go easy on visitors' computers.

**Calm (slow, no flashes)** (in Visual & Presets → Performance & kiosk options) is for lobbies where people stand still a long time. It keeps Speed low, turns off Beat punch, Glitch, Zoom pulse, lightning, TV static, ripple glow, light-only ripples and ripples on the beat, keeps ripples slow and few, fades plainly from one preset to the next, and slows camera spin, sway and Invisible hand. Your sliders keep their values, so turning Calm off brings the full look back. Open the site with `?calm` (or `?kiosk&calm`) to start that way.

<a id="sound"></a>**Sound** (the S key, the loudspeaker button, or Music & Sound → Own sound & voices) lets the visualizer make its own sound. A page always starts silent, whatever was on last time. Open the site with `?sound` (or `?kiosk&sound`) to start with sound; most browsers then wait for the first click or key.

- **Soundscape**: each visual has its own mood, chords, instruments, moving patterns and place: waves at the lake, crickets under the fireworks, drops in the cave. Nothing is a recording or a loop: it is made up while it plays. It starts with a few notes and grows for the first minutes, or together with the visual when that grows, blooms and gets old. **Mood** keeps one soundscape whatever is on the screen, **Liveliness** sets how much goes on, and **Singing** how much a choir joins in.
- **Clockwork** sounds the way it is drawn: heavy metal for real gears, a wooden wind-up toy for Plain, a drawing machine for the CAD looks, and pencil and paper for Blueprint and Ink drawing. Jewels glitter.
- **3D shapes that melt** (Flow into the next): three soft notes bend into three others while one shape becomes the next.
- **Galaxies**: Particles sound like space while they make a galaxy, and every kind has its own sound: a ring goes round you, jets rush up and down, two that meet call and answer. On the Galaxy Tour one tune travels along, and every galaxy plays it on its own instrument.
- **It follows the picture**: towers of the sci-fi city climb in notes while they rise and go down when they sink, every new jellyfish sings as it comes up (big ones low, small ones high), planet, oval and straight gears each have their own movement, and Sky Gardens, Sun Window and Garden Town change with the time of day, the water and the wind: birds by day, crickets by night.
- **Endless zoom**: stairs of notes that go down for ever and never get lower, or up when it rises out. With layers, each visual plays the tune when you arrive in it.
- **Seed**: every number of the Seed slider also has its own tune, always the same one.
- **Clicks**: higher on the screen is a higher note, left and right are left and right, and all notes fit together. Where a click does something in the visual it sounds like it: a rocket, a stone in the water, cracking ice. The soundscape remembers what people play and uses it in its tunes.
- **Weather**: rain, wind, thunder, snow, confetti, twinkles and floating lights, when Weather & Sparkle shows them. Thunder follows the flash. When it **Falls** towards you it is close and all around, and you softly hear it land; away from you it fades into the distance.
- **What happens on top**: text and logos that break, glitch, hop or type are heard, clearly at first and then only now and then. So is the change to another look, and every stage when a visual grows, blooms and rests. In a scene with several visuals the main one makes the music; the others add their birds, waves or cars, and play a tune now and then.
- **Spoken voice** (off until you pick what it says): a welcome and invitations for visitors, what is happening on the screen (a visual in full bloom, the first rain, a tune somebody played), the name of the visual, your own text, or the time every hour. It uses the voices of the device itself, so no words go over the internet.
- While **Listen to music** is on, its own sound is silent, or the microphone would hear it (**While it listens** changes that). The other way around, **Source: Its own sound** makes the picture move to the soundscape, without a microphone.
- Pause, and a hidden tab, are silent too. Calm keeps everything soft: no bangs, thunder or beats. An iPhone's mute switch or button also mutes this.

**Copy link to this look** (in Visual & Presets) copies a web link that opens the same mode, preset and slider settings on any computer or phone. Send it to the lobby PC and open it there. To also start in Kiosk mode, put `?kiosk` before the `#`, like `https://s2626.netlify.app/?kiosk#look=…`.

The mouse pointer hides by itself after 3 still seconds over the picture, in any mode. Move the mouse to bring it back. Over the menu it stays visible.

**MIDI** (the MIDI button in Visual & Presets; it reads MIDI · on / off) listens for a controller. Visual & Presets → MIDI controller setup has two lists: Knobs & faders (CC numbers) and Pads & keys (note numbers). Each row shows the knob or pad on the left and what it does in the dropdown. To move a row to a different knob or pad, press Learn and then touch it; Learn turns MIDI on if needed. Last heard shows what your controller just sent. Turning a knob shows its setting and value for a few seconds in the fps line (the small text at the top left), and an open menu goes to that slider and lights it up; while MIDI controller setup is open the menu stays there. A knob can move any slider or choice of the visual on screen, except the number of dots; a row whose setting only another visual has waits until that visual is back. + Add a knob and + Add a pad or key make a new row that is already learning, and × removes a row. Any other pad says what pads and keys without a row do: the next preset, or nothing. Reset to defaults restores the Launchkey Mini, minilogue xd and DDJ-FLX4 layouts.

**Launchkey Mini MK3:** with MIDI on, a ready-made layout is used (MIDI controller setup → Launchkey layout turns it off; then the two lists decide). Pads open menu sections, the knobs move the first 8 sliders of the open section, and Stop/Solo/Mute goes to the next 8. White keys push a setting up or down while held, black keys pop an effect. The whole list is in Keys & buttons (`/`). Octave and Transpose are handled inside the keyboard and never reach the browser. Knobs in the keyboard's own Custom mode, and pads in Drum or Custom mode, still follow the two lists.

**Korg minilogue xd:** connect it by USB (Korg asks you to install its free USB-MIDI driver first) and turn MIDI on. The synth keeps playing its own sound while its panel moves the picture: the mixer mixes the layers, Cutoff and Resonance are brightness and bloom, LFO Rate is speed, and the VCO knobs move the first sliders of the visual itself. The switches pick mirrors, textures and retro colors. The joystick and the keys play on top of the picture and never change a setting. The whole list is in Keys & buttons (`/`). On the synth, MIDI Tx CC has to be on (EDIT MODE, GLOBAL, button 7) or the knobs send nothing. A knob or key you give another job in the two lists does that instead, and MIDI controller setup → Minilogue xd layout turns the ready-made layout off. It is recognized by its USB name, so through a MIDI cable and another interface only the two lists work.

**Saved presets** (Save as my own preset) show with a ★. When you run the project on your computer with `npm run dev`, they are written to `presets/saved-presets.json`, so they can be kept in git. On the live site they stay in that browser and you also get a file to keep.

**Liquid looks:** Spiro Flow and Tunnel have extra sliders that make them glossy and alive. All of them are off at 0, and every built-in preset of the two visuals uses them. Like every visual, they open on a preset, and when you switch away and back they look as you left them. (To carry your colors or zoom along to the next visual, lock that section with 🔒.)

- Spiro Flow: **Melt together** (trails run into each other like drops), **Wet shine** (glossy reflections) and **Flowing trails** (trails drift away like ink in water).
- Tunnel: **Wormhole** (glossy streams of light and stars race past you towards a bright exit, like space travel in the movies; the built-in presets use it), **Living walls** (Reaction's growing pattern on the walls; **Living pattern** picks which one), **Wet shine** and **Organic shape** (the tunnel winds and swells softly).

**Trails** are the marks left by Spirograph, Spiro Flow, Flow Field, and Star Spin. Each of them has three trail settings:

- **Trails stay for** sets how long marks stay: 100 is forever, 99 about 5 minutes, 90 about a minute, 80 about 9 seconds, 0 gone in a moment. (It used to be called Trail decay. There 80 and up was all "forever", so older presets and links with 80 or more open at 100.)
- **Faint leftovers** keeps a faint shadow of faded marks. Off lets them disappear completely. Older presets with fading trails have it on, because they always looked that way.
- **When trails overlap** sets what happens where a new mark crosses an older one:

| Choice | What it does |
| --- | --- |
| Normal | The new mark covers the old one. |
| Glow | Light adds up, so crossings get brighter. White spots start over, so the screen never stays white. |
| Color shift | Crossings move on around the color wheel. |
| Deepen | Crossings get darker and richer. Almost black spots start over. |
| Invert | The new mark is painted in its opposite color. Calm uses Color shift instead. |
| Lighten | The brighter color wins. |
| Multiply | Colors mix like ink. |

In Display & Quality, **Motion trails** is the master switch (0 is no trails, Lite turns them off) and **Trails always stay** keeps marks forever on every visual.

## Keyboard shortcuts

These work on a computer when the notepad is closed.

| Key | What it does |
| --- | --- |
| **Space** | Open or close the menu. Press it twice quickly to move the menu to another corner. |
| **M** | Move the menu to another corner. |
| **H** | Three steps: hide the menu and the FPS line, bring them back with a history of your latest changes (such as Bloom 40 → 65), hide the history. |
| **N** | The whole menu in columns, with every section open. Press it again to put the menu back as it was. |
| **G** | Go to a setting: opens the menu with the cursor in **Find a setting**. Type part of a word, press Enter, and **← / →** change what it found. |
| **F** | Fullscreen on or off. |
| **S** | Its own [sound](#sound) on or off. |
| **T** | Tap the beat: press it in time with the music, four times or more, and the picture follows that beat. No microphone needed. |
| **P** | Performance mode on or off (cycles presets on its own). |
| **K** | Kiosk: asks what the show should feel like, and K or Enter starts it. K again leaves. fullscreen, Performance, menu hidden, never pauses. |
| **I** | Instrument mode on or off: letters and numbers play presets, so the other letter keys below wait until it is off. |
| **/** | Open or close the list of every key and button (Shift + 7 on a Finnish keyboard). |
| **?** | Open or close the tutorial. |
| **Ctrl + Z** (**⌘ Z** on a Mac) | Undo the last slider change, Reset, random look, preset or visual. |
| **Esc** | Close the tutorial, the key list or the notepad, stop Instrument mode, or fold the menu. |
| **↑ / ↓** | Zoom in or out on the current visual (while the full menu is closed). |
| **← / →** | Change the visual's main count (for example orbits, mirrors, particles, or blobs). |
| **Z** | Random motion: speed, bloom, and trails. |
| **C** | Random colors. |
| **X** | Random shapes: segments, morph, and zoom. |
| **B** | Party burst: motion, colors, and shapes at once. |
| **R**, **V**, or **Y** | Jump to another preset of the same mode. |
| **[ / ]** | Previous or next logo pack. |

Double-click the picture to open the menu. The toolbar ◀ and ▶ buttons step to the previous or next visual. Click the visual's name for the next one, or the ↕ beside it to pick from the list. **Reset** puts every setting of the picture back to normal (locked sections, logo, text and display settings stay as they are). **Reset all**, at the top of the menu, puts everything back to how the visualizer starts: also Auto, layers, display, logo and text style. It leaves locked sections, saved presets, the words you typed, MIDI, Calm and the menu's own place and size alone. Ctrl/⌘ + Z takes either one back.

### Using the menu with only the keyboard

Press **Space** until the full menu is open. Then:

| Key | What it does |
| --- | --- |
| **↑ / ↓** | Move between rows and section headers (a blue outline shows where you are). |
| **← / →** | Change the value, or move a mixer fader. On a section header: open or close it. On a button: → presses it. |
| **Shift + ← / →** | Ten steps at a time. |
| **Enter** | Press a button, flip a switch, turn a mixer layer on or off, or open/close a section. |
| **Home / End** | Jump to the first or last row. |
| **Esc** | Fold the menu back to the toolbar; the arrows then move the picture again. |

## On a phone

Phones and touch tablets get a bar at the bottom: ◀ ▶ change the visual, the number steps through presets, **Settings** opens the menu (ten controls; **Pro menu** at its top shows every option), and the row below has Auto (every slider slowly wanders), slideshow (⟳), sound (the speaker), Phone motion (the leaning phone), undo, help (?), pause / play and **Hide**. Where the screen is wide enough it also has smooth fades (∿), save, load and the tutorial (i); on a narrow phone those four are in Settings → Visual & Presets, so every button is big enough for a thumb. Hide also takes the FPS line away; after it, tap **Menu** to bring the bar back. On the picture: swipe with one finger to make it keep turning (a longer swipe is faster, right is clockwise, left the other way, back to the start stops it; the Orb rolls the way you swipe), drag with two fingers to move it, pinch to zoom (fingers apart zooms in), tap for a ripple, double-tap for Settings. An iPhone can't hide Safari's address bar for a web page: use Share → Add to Home Screen and open it from there (the **Full screen** button explains this). A computer keeps the desktop menu.

**Phone motion** (the leaning-phone button, or Settings → Movement → Camera & Motion → Phone motion) uses the phone's gyroscope and accelerometer. An iPhone asks once per visit if the site may use them: choose Allow.

- **Tilt moves** and **Tilt in 3D**: tilt the phone and you look around in the picture, like through a window. The Orb turns instead. However you hold the phone becomes the new middle after a few seconds.
- **Swing**: move the phone quickly and the picture swings after it, as if it hung on a spring.
- **Stay level**: turn the phone like a steering wheel and the picture stays upright.
- **Shake**: a good shake gives the next preset, new colors, ripples, or nothing.

These are about your hand, not the look: they are remembered on that phone and are not part of presets or shared links. Calm makes tilting gentle and turns swing and shake off.

**Copy link to this look** opens the phone's own share sheet.

## On a slower computer

**Auto quality** (Display & Quality, on by default) watches the speed. When a visual can't reach about 50 frames a second it is drawn a little less sharp, in small steps, and every now and then it tries to go sharper again. The look, the trails and the Resolution slider stay as they are; the fps line says `auto quality 72%` while it is helping. If fewer pixels turn out not to help (a TV or battery saver that runs at 30), it goes back to sharp. **Lite** is still there for very weak machines: it also leaves out trails and heavy settings.

## Lobby setup checklist

For a screen that runs on its own for hours:

1. Use a computer connected to power. The page asks the browser to keep the screen awake while it runs (Chrome, Edge and Safari support this on https), but turning off sleep and the screensaver in the system settings is still the safest backup.
2. Open https://s2626.netlify.app/ in Chrome or Edge on the lobby screen. With a projector or second monitor, drag the window to that screen first.
3. Pick a mode and preset. **Auto quality** keeps a weaker machine smooth by itself; if that is not enough, set **Quality** to Balanced or Lite.
4. Add the logo in the menu and set its size and opacity.
5. If you want the screen to make its own [sound](#sound): press S and set the volume in the room. For a screen that starts by itself, open it with `?kiosk&sound` and click once, because browsers keep a page silent until someone touches it.
6. If you want it to react to music: open Music & Sound, turn on Listen to music, allow the microphone, and check that the picture reacts.
7. Press **K** for Kiosk mode. That one key does fullscreen, Performance mode, hides the menu, keeps the screen awake, and the mouse pointer hides once you stop moving it. (Or bookmark https://s2626.netlify.app/?kiosk and click once after it opens.)
8. To leave the show without a keyboard, touch the screen or move the mouse and hold the button at the top right.
9. Watch it for a few minutes to make sure it stays smooth, then leave it running.

## Roadmap

See [IMPROVEMENTS.md](./IMPROVEMENTS.md) for the prioritized backlog.
