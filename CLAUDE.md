# Lobby Visualizer: rules for working on it

Fullscreen WebGL picture for lobby screens (Three.js, lil-gui, Vite). README.md explains the features and the files; this page is the short list of rules that every change must keep true. If a change makes a rule wrong, update the rule in the same commit.

## Working together

- Captain J is new to coding: explain in plain words. When they need to run something, give one copy-paste Terminal block that starts with `cd /Users/s21/lobby-visualizer-s2626`.
- `main` is the live site: Netlify publishes every push to it. Never push to `main` without Captain J's OK. Other branches don't go live.
- Start new work from `main`, on its own branch. Several threads share this folder, so commit named files only (never `git commit -a` or `git add -A`) and leave other people's uncommitted changes alone.
- To let Captain J try a version, put it on the test page (README, "Trying a new version"): commit, then `node /Users/s21/lobby-visualizer-s2626/.worktrees/test-tools/test-page.mjs show "what to try"` in your own folder. Send a version to the phone test address (`--online`, the `test` branch) only when Captain J asks for it. If it refuses, another version is still being tried: wait, and use `--replace` only when Captain J says so. When they are finished with yours, run `done`. Never edit files in `.worktrees/test`.
- Before saying something is done: `npm run qa`. On this Mac it needs Edge: `QA_CHROME="/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" npm run qa`.

## How the visualizer must behave

**Presets**
- Opening a visual starts on its first preset, or on the one it was on before (`openVisual` in `src/SettingsPanel.js`), so the name in the menu is always the look on screen. A computer starts on Flow Field, a phone on Mandala (`PHONE_STARTS_ON` in `src/main.js`). The first preset is what people judge a visual by: put its best one there.
- Easy on the eyes (Captain J's words): no large white areas in a preset. A shader whose brightness can go past the top ends with `keepColor(col)` (`src/paletteGlsl.js`), so gold stays gold instead of turning white.
- Picking a preset starts every setting from its normal value first: visual sliders, camera, ripples, Invisible hand, mirroring, 3D, filters, weather, retro. Nothing is left over from the look before.
- A locked section (🔒) keeps its values. Logo, text overlay, click effects, its own sound, Mouse sensitivity, Phone motion, Calm and the display settings are not part of a preset.
- A look that was saved before a setting changed its normal value must still open as it was saved: `upgradeSavedLook` in `src/uniformMap.js` fills in the old value (such as Round shapes 0). The same goes for a visual that is drawn differently: the old drawing stays as a setting. Saved presets, preset files, links and layers go through it. `node scripts/saved-looks.mjs` draws old looks in two versions and compares them.
- Saved presets go to `presets/saved-presets.json` when running `npm run dev`; on the live site they stay in that browser.

- A preset can hold layers (`layers`, and `main` for the main visual's fader): a scene. `src/presetLayers.js` is the one place that reads them. Such a preset brings its layers and the next preset without layers puts back the ones someone made by hand (`applyScene` in `src/SettingsPanel.js`). A preset without layers never touches layers that a person put there, so older saved presets open as they always did. A locked Visual Settings & Layers keeps its layers.

**Settings**
- The toolbar's Reset puts every look setting of the current visual to its normal value (only Own sky goes to 100, or Landscape, City and Water would be a black screen). It leaves alone what a preset leaves alone (locked sections, logo, text, display), and one Ctrl/⌘+Z brings everything back.
- **Reset all** (top of the menu, `resetAll` in `src/SettingsPanel.js`) puts everything back to how the visualizer starts, except locked sections, saved presets, typed words, MIDI, Calm, Smooth changes and the menu's place and size. One Ctrl/⌘+Z brings it back. A new setting that isn't part of the look goes in `RESET_ALL_NORMAL`.
- A new effect is off at its normal value, so older presets look the same. Declare its spec in `src/uniformSpecs.js` (or the visual's `uniforms`), so presets, reset, undo, share links, drift and MIDI pick it up by themselves.
- Sliders run 0–100, with less on the left and more on the right (Quality too: Full is 100), and must do something visible over the whole range. Counts and colors keep their own units.
- A choice list has `kind: 'options'`: one click is the next choice, a double-click is the normal value, ↕ opens the list. The visual's name in the toolbar works the same way (it has no normal value). Choices have nothing in between, so they jump and never drift; with Smooth changes on, the palette mixes in the shader and other choices blend over from a still of the old picture.
- Menu rows share fixed columns: name, box (drift square or checkbox), ◀, slider or choice, ▶, value. Section headers have one column for ↻ and one for 🔒, left empty when a section lacks one. Sizes come from the variables on `.lil-gui` in `index.html` (`--check-size`, `--arrow-size`, `--value-width`, `--head-icon`, `--menu-width`), so Menu size scales them. Names that don't fit go on to a second line, never cut off. A section inside a section is indented by `--folder-indent`. Icons come from `src/menuIcons.js`, all `--icon-size` big, and a menu row that does the same as a toolbar button has the same icon. Every sign in the toolbar has its word under it (`data-word`, at most eight letters).
- A color is three settings (red, green, blue) underneath and one row with a color picker in the menu; ▸ unfolds the three. A new trio is one line in `ROWS` in `src/colorRows.js`.
- The menu has two modes (`src/menuModes.js`). **Simple** shows ten controls, and is what someone gets who never chose; **Pro** is the whole menu. Simple is not a second menu: its rows are Pro's own rows, lifted out of their sections by the style sheet (`.simple-row`, `.menu-simple`), so whatever a row can do works in both. Keep it at ten. A new visual gets a line with its two best settings in `SIMPLE_OWN`; without one it shows its first two. Search, a Launchkey pad and anything else that goes to a section switches to Pro for that visit (`openMidiSection`); a turned knob doesn't. `?qa` starts in Pro.
- In Pro, everything is at most two clicks away: a top section, then a section in it. A folder made inside that one becomes a heading that can't fold, by itself (`makeHeading`).
- At the start of Pro only Visual Settings & Layers is open, and Menu opacity is 30.
- The menu has 8 top sections, one for each Launchkey pad (`buildGroups` in `src/SettingsPanel.js`), each with the color of its pad (`SECTION_HUES` there, `SECTION_COLORS` in `src/launchkey.js`). A new section goes inside one of them, not beside them.
- Every visual is in one family in `VISUAL_GROUPS` (`src/shaders/index.js`).
- Scenery (`SCENERY` in `src/shaders/index.js`: Landscape, City, Water) lies on top of other visuals as a layer. Shows and random picks use `SHOW_IDS()`, which leaves it out. On its own it stands before its own sky (`src/shaders/ownSky.js`, on in its built-in presets); as a layer that sky starts at 0. It writes how solid each pixel is as alpha, with the color already multiplied by it (`ownAlpha: true`), and its slider names are its own, because visuals share values by name.
- City: which buildings are up is counted in `src/cityGrowth.js` (12 plots each for bass, voices and hi-hats), and comes in seconds, never in jumps. A visual that wants to hear the music gets a `hear(uniforms, dt, spectrum)` function, called once a frame while it is on screen. The rows are drawn from front to back and stop where nothing behind is left to see.
- Solarpunk (`skygarden`, `sunwindow`, `gardentown`): what they share is in `src/shaders/solarpunk.js`. Every color in them goes through `dye()`, so Natural colors can fade it into the palette. Sky Gardens and Garden Town have their own `uDayHour`; a show that follows the time of day sets it (`HAS_HOUR` in `src/dayShow.js`).
- Particles (`src/particleSim.js`) moves its particles on the graphics card and only remembers them there. Whatever pushes them goes through `poke()`; a click arrives as `tap()`. Speeds that multiply its clocks are whole hundredths, so nothing jumps when a clock starts over. Its galaxies are in `src/galaxies.js`: a new one goes at the end of `GALAXIES` (saved looks store the number) and gets a branch in `galaxyAt` and a place in `TURNS`. Spiral, the first, must keep its look.
- Clockwork (`src/shaders/custom/gears.js`): every tooth is equally big, so a wheel with radius R has 2 × R × Teeth of them. A new kind of gear fills a block of 3 × 3 small gears (`blockAt`) and must fit the small gears around it. Jellyfish: a new kind is one line of numbers in `pickKind`.
- A visual's `frame()` counts along with the clock. Use it for a slider that sets a speed: multiplying `uTime` by a slider makes the picture jump when it moves.
- Find a setting (`src/menuSearch.js`) reads the menu itself, so new controls are found by their name and help text.
- Weather & Sparkle: a setting all effects share goes in `WEATHER_SHARED_UNIFORMS`, one for a single effect in its folder in `WEATHER_OWN_SECTIONS` (`src/uniformSpecs.js`). They are built into the shader only while that weather is on. Each effect counts its own time (`uWxTimes`), so a speed slider never makes it jump. An effect is drawn in two places in `src/Visualizer.js`: `fallWeather` (down the screen) and `flyWeather` (Falls: towards or away from you). Its colors go through its own tint function (`snowTint`), and a new weather color goes at the end of `WEATHER_COLORS`.
- **Drift** (top of the menu, `src/rangeDrift.js`) moves sliders between two handles, on every visual. Off when a page starts, and off means nothing of it shows or moves (only Drift speed stays, because the arrows beside the sliders use it too). Ranges are kept by setting name in this browser, never in presets or links. It sees by itself that something else changed a value, rests and goes on from there. It rests during a transition, wins from a drift square on the same slider, and Calm limits its pace (`CALM_SWEEP_SECONDS`). Layers' own sliders have no handles.
- **The arrows beside a slider** (`src/sliderArrows.js`), on every look slider and on a layer's own: one click and it creeps that way at Drift speed, then stays at the end (at the handle, while Drift is on). Whatever else moves that slider ends it, and so does a new look. It wins from Drift and the drift square and switches them off for that slider; one undo brings all of it back. A new kind of look row calls `addSliderArrows`.
- Undo also covers whole looks: whatever a person does that replaces the look (preset, visual, random) calls `settings.rememberLook(label)` first. Shows that run by themselves don't.
- Each control needs a help text (`help` in the spec, or `src/helpTips.js`).
- A setting that can't do anything until another one is on gets a line in `src/idleRows.js`: its row is dimmed and says what it waits for. A slider in Look & Colors that a visual has no use for (Scale on Mandala) is listed there too (`notOn`); `scripts/audit.mjs --set shared` measures which. In Look & Colors, Movement, Effects and Text & Logo such rows are folded away until they work (`src/menuFolding.js`), and a section where everything waits is folded away whole. Search, MIDI and the columns menu unfold them.
- A section in those four says in a few words what is inside while it is closed (`HINTS`, one line), and has a dot while something in it is on. Auto, Smooth changes and Change speed come after a section's own rows (class `section-tool`).
- `scripts/audit.mjs` measures whether every preset and slider does something. What it and people found is in `qa/FINDINGS.md`, ranked: move an item to Done there when it is fixed.
- **Smooth changes** (`src/smoothChanges.js`, one switch per section) only slows what a person changes in the menu, and is on until someone turns it off. Presets, drift, music and a hand dragging the picture are not slowed. A new section of look settings calls `addSmoothControls`. A new `kind` that has in-between values goes in `NUMBER_KINDS` there.
- **Smooth transitions** (on until turned off; always on in Performance and Calm): nothing may jump when a preset, visual or layer changes. Numbers glide; whatever has nothing in between changes at the start, under a still of the old picture that fades out (`visualizer.dissolve`). `npm run qa` measures this.
- **Layers** (`src/mixerFaders.js`, `presentMix` in `src/Visualizer.js`): a new layer's blend is See-through, where the brighter a pixel is, the more it covers what is below. Things that are dark but really there need `ownAlpha: true` on the visual: its alpha is then how solid a pixel is, and its color must already be multiplied by it. A visual with `uniform sampler2D uBelow;` gets the picture under it (for reflections; black when it is the main visual). Each layer keeps its own settings in `slot.values`; colors, speed and position come from the main visual. The main visual's fader is not saved: a page always starts with it in full.
- **Surface & Texture** (`src/surface.js`): visuals with real surfaces have `surface: true` and put the texture on their own shapes; on all others the final pass prints the finished picture on it, never both. A new visual with reflections or highlights multiplies them by `uSurfShine` (`surfShine` when it has `surface: true`). The materials (`src/surfaceMaps.js`) are painted once, when picked, so detail goes there and not in the shaders that run every frame. They should look used, not like a clean repeating pattern.
- Extra sliders of one visual have `extra: true`: Randomize and Auto (`driftAll` in the code) leave them alone. While the preset doesn't use them they are folded behind **Show … more looks** (`markSpareRows` in `src/SettingsPanel.js`): the row gets `is-spare`, and search, MIDI and the columns menu unfold it.
- *What the music moves* has a row only for links that exist (`rebuildAudioLinks`).

**Grow & change** (`src/lifeCycle.js`)
- A visual that runs has a life: seed, growing, in bloom, old, resting, then a new one. A new visual needs a story in `STORIES` (with a reason for every stage, in plain words), and should also grow in its own shader with `lifePart()`.
- It is off at its normal value (Life cycle 0): the shader parts are then built in as "fully grown", so looks and speed stay the same. Built-in presets keep it off, unless they are made for it.
- A show gives every visual three presets for their full time and one life that lasts just as long, then the next visual. When a visual comes round again it goes on with its next presets (`nextPerformanceVisual` in `src/main.js`).
- Shows (Performance, Kiosk, `?background`) turn it on for the time they run (`visualizer.lifeShow`), but never for a preset someone saved, and no slider moves.
- **Follow the time of day** (`src/dayShow.js`, off at its normal value) plans a show by the clock and the season: one line in `DAY_PARTS` is one visual with its looks and one life. It only plays built-in looks, by name: rename one there too. What the hour adds (pace, sky, colors, Seed, a little weather) goes in `dress()`, never in the presets. Look at a new line in all palettes of its part, and keep the same visual off two lines after each other. A preview puts back what was there.
- Every visual has at least one built-in preset that lives (`uLifeAmount` 100); the preset list marks those with 🌱 (`lives` in `src/PresetManager.js`). Look at a new one as a seed, half grown, in bloom and old, and at its next lives.
- Lives that follow each other must look different: `vary()` steps the genes so that they always lie far apart, `uPalette` in `genes` lists the palettes that suit the story, and a shader adds `uLifeKind` to whatever decides where things stand (0 in the first life). Landscape-like visuals keep `uGlobalHue` small, or the sun turns green. A visual that grows by its own simulation follows `life.growth()`.
- A story moves settings on top of the sliders, never a setting that the shader multiplies by the time (the picture would swing round). What changes in jumps (counts, choices) goes in `genes`, which change only between two lives, under a still of the old picture.
- The seed must not leave the screen empty for long, and nothing in it may flash.
- `visualizer.life.on(fn)` tells what happens (`stage`, `fed`, `planted`, `born`), for sound and other things that want to follow along.

**Seed** (`uVariant`, `src/seed.js`, in Overall Look)
- Every number is another version of the same look, the same number always gives the same one, and 0 is the look as it was made. It changes shapes and places, never colors or choices, and no slider moves.
- It uses what a new life uses: `uLifeKind` in the shaders is the life's number plus the seed. A new visual must differ with it: add `uLifeKind` to whatever decides where things stand, and give it a line in `SEED_STEPS` for sliders that may move a bit. A simulation takes its random numbers from `this.random` (`seededRandom`) and starts over in `plant(seed)`.

**Endless zoom** (`src/endlessZoom.js`, `presentDeep` in `src/Visualizer.js`)
- The visuals in the mixer are its pages and take turns; with one visual it lies in itself. Scenery is never a page of its own.
- Everything a page shows must follow from its depth alone, or the picture jumps when the next page takes over (`npm run qa` measures this). At most two visuals are drawn a frame, and the main one is skipped while it is out of sight.
- It works on the finished mix, before the final pass, so camera, mirrors and effects lie over the whole. Clicks go through `find()`, which must match the shader.

**Text and logos** lie on top of the picture (`src/textOverlay.js`, `src/logoFx.js`) and share their clock (`src/rhythm.js`: hits and loudness from the music, or its own time without music) and their movements (`src/pieceMoves.js`). A new text or logo setting is one line in `TEXT_OPTIONS` or `LOGO_OPTIONS`. A new sudden movement gets a gentle one in `CALM_OVERLAY` (`src/calmMode.js`). Logo packs are drawn in `src/logoPackArt.js`, each logo with its own movement (`play`); Pride and own images stand still until someone picks one. A logo that stands still is the plain image, so it costs nothing.

**Calm** must stay free of flashes and sudden movement. Anything new that flashes, follows the beat, shakes or races gets a limit in `src/calmMode.js`. The sliders themselves never change. With Calm on, a preset change is a plain fade and nothing glides (`goTo` in `src/PresetManager.js`). `scripts/flicker.mjs` counts how often each preset goes from dark to light.

**Sound** (`src/sound/`) is what the visualizer plays itself; Music Mode is the picture listening to something else.
- A page starts silent, always: the switch is not remembered. Until someone turns it on there is no AudioContext and no timer. `?background` never has sound.
- Its settings live outside `settings.state` (like click effects), so presets, share links, Randomize, drift and Pause never see them.
- Everything plays from the seven white piano keys, and tunes and clicks from five of them (`src/sound/notes.js`), so no two sounds clash. A new sound takes its pitch from there.
- A new visual gets a recipe in `SOUNDSCAPES` (`src/sound/soundscapes.js`). If it does something on a click it also gets a sound in `SPECIAL` (`src/sound/clickSounds.js`) and two lines in `src/sound/spokenLines.js`.
- No two soundscapes may sound alike, and all are equally loud: give a new one its own register (`high`, `under`), instruments and `roll`, then set its line in `LOUDER` from what `sound-check.mjs` measures.
- Particles that make a galaxy play the soundscape `galaxy`, and each kind changes it in `src/sound/galaxySounds.js`: a new galaxy gets a line there, one in `LOUDER` and one in `GALAXY_LINES` (`src/sound/spokenLines.js`). `src/sound/pictureNow.js` says which one is on the screen, also on the tour and in a life.
- The music follows what is in the picture: a line in `now`, `airBy` or `lightBy` of a recipe names something (`birds`, `night`, `racks`), and `SCENES` in `src/sound/pictureNow.js` says how much there is of it, read from the settings as they are drawn, so a life, Drift and the hour count too. The City of the future has a soundscape of its own (`skycity`).
- What starts by itself in a picture (a tower that rises, a jellyfish that comes up) is noticed in `src/sound/ownSound.js` and played by `src/sound/sceneSounds.js`, with a pause in between, so a full picture never becomes a wall of notes.
- Endless zoom plays stairs that never end (`Stairs`): twice as near is one octave, so they keep time with the picture. With more visuals the main one keeps the chords, and each plays the tune when it is all around you.
- The Seed (and the number of a new life) has its own tune and order of chords, always the same ones: what belongs to it takes its random numbers from `seededRandom` (`src/seed.js`). With 0 every tune is made up.
- When a visual lives a life (`visualizer.life`), its growth sets how full the music is, and being born, blooming and getting old are heard (`lived` in `src/sound/soundscapes.js`). Without it, a soundscape grows by the clock.
- Things that happen on top are in `src/sound/momentSounds.js`: a new weather effect gets a line in `SKY` or `AIRS`, a new text or logo movement that hits, breaks or types one in `MOVES` under its own name (smooth ones stay silent). Weather that falls towards you or away (`FALLS` in `src/sound/SoundEngine.js`, `flying` in `momentSounds.js`) is close with soft landings, or dull and far. They wear off when they repeat all day.
- With layers, only the main visual makes music. Layers bring the sounds of their place and share its chords (`hostGuests`), so a scene is no louder than one visual.
- The voice talks about what people see at that moment: `IN_BLOOM` for a new visual, `MOMENTS` for the rest (`src/sound/spokenLines.js`).
- While Music Mode listens to the room, its own sound is silent (`heard()` in `src/sound/ownSound.js`), or the picture would react to itself.
- Calm: anything sudden is left out or softened (`CALM_SOUND`, `SUDDEN`, `calmly`).
- No sound files and no voices from the internet: words on a lobby screen stay on the device.
- After a change run `node scripts/sound-check.mjs`: it finds what is silent, too loud or distorted.

**Echo** (`src/echo.js`) works on the finished mix, before the final pass. It goes by the clock, not by the frame, is never brighter than the picture that left it (`lighter` in the shader, or colors turn white), and has no targets while it is off.

**Tapped beat** (T, `src/tapTempo.js`) is a source of Music Mode that listens to nothing: `update()` in `src/MusicMode.js` makes the beat. Its own sound keeps playing with it.

**Second screen and clips** (`src/secondScreen.js`, `src/clipRecorder.js`): the window copies the canvas right after each frame and follows `#overlay`, so new things that belong to the picture go in there, not beside it. A clip holds only the canvas. Neither exists in `?background`, and nothing is sent anywhere.

**Pause** freezes the picture; any change to a setting, preset or visual, and starting Performance or Kiosk, plays again.

**Kiosk** shows only the picture: no menu, fps line, help screens or Instrument mode. K, or holding the corner button that appears when the mouse moves or a finger touches (`src/kioskExit.js`), leaves it and puts everything back.

**Background** (`?background`) is the picture behind another website, in an iframe: only the canvas shows, and it takes no keys, clicks or wake lock. Anything new that appears on the page must stay hidden there. Don't rename this address: websites point to it.

**Mouse and fingers** (`src/turning.js`, `src/touchGestures.js`)
- Mouse: click and drag moves the picture, the scroll wheel zooms, and dragging with the scroll wheel pressed (or Shift held) turns it. The same on every visual, and the picture follows the hand. What turns is in `turning(state)` in `src/turning.js`: a thing in 3D (Orb, Spiro Knot, Crystal 3D, Particles), your view in a place (Mirror Room, Block Hall, Crystal Cave, Tunnel), the shape a picture is wrapped onto, or else the flat picture. A new 3D visual gets a line in `TURN_KEYS`; a thing takes `THING_TURNS` and `turnGlsl`. Mouse, finger, gamepad and phone motion all ask there. The right button does nothing.
- A click or tap (not a drag) goes to `visualizer.tap`: a ripple, and whatever the visual does with it (`src/taps.js` says how to add that). The spot comes from running `cameraUv` on the graphics card, so anything that moves the picture around belongs in there, or clicks land in the wrong place. What a click sets off must be over within 7 seconds, or live on in the visual's simulation or as a plant of its life (below).
- Phone: one finger sets how fast and which way the picture keeps turning; two fingers move it; pinch zooms.
- Phone motion (`src/phoneMotion.js`) only adds to the camera on the way to the picture: no slider moves. It is off until someone turns it on (iPhones ask permission, and only right after a tap), and never runs in `?background`.

**Keys**
- Taken: Space, arrows, Enter, Home, End, Esc, `/`, `?`, `[`, `]`, Ctrl/⌘+Z, and the letters B C F G H I K M N P R S T V X Y Z. Check `src/main.js` before adding one.
- H has three steps: everything hidden, back with the history (`src/hudHistory.js`: what a person changed, never drift, music or shows), history hidden. N shows the menu in columns (`setColumns`) and puts back what was open.
- While Instrument mode (I) is on, every letter and number plays a preset. I, Esc or its menu button stops it.
- Keys do nothing while someone types in a text box.
- For signs such as `/` and `?` test `event.key`, not `event.code`: Captain J's keyboard is Finnish, where they sit on other keys.
- Only one help screen is open at a time (the `/` list or the `?` tutorial).
- A new or changed key goes in all four places: `src/keyboardHelp.js`, `src/Tutorial.js`, README.md and the list above.

**Launchkey layout** (`src/launchkey.js`): keys and the pitch strip add on top of the menu's values (`playOnTop`, `playSpin`) and never change them. Knobs move a slider on from where it is, so nothing jumps. Pads may unfold the menu, but not show it when it is hidden. A changed button goes in `LAUNCHKEY` in `src/keyboardHelp.js` too, and a sudden effect gets `sudden: true` so Calm leaves it out.

**Minilogue xd layout** (`src/minilogue.js`): every knob and switch has one fixed job, by the controller number from Korg's own MIDI document. Its keys are played as music, so they only add gently on top and never change a preset. A row someone made in MIDI controller setup goes before the layout. CC 63 comes just before every knob message and must never reach Learn. A changed knob goes in `MINILOGUE` in `src/keyboardHelp.js` too. What both layouts share is in `src/midiPlay.js`.

**MIDI**: a turned knob shows its setting and value in the fps line (top left, `#perf-readout`), and an open menu goes to that row and lights it up. The line fades after 6 seconds without a move, touch or key, except while a knob's note is on it. It never opens a closed or hidden menu, and does not move the menu while MIDI controller setup is open.

**Auto quality** (`src/autoQuality.js`) draws fewer pixels on a slow device. Less sharp must be the only difference: sizes in pixels (`gl_PointSize`, line widths) go by `uResolution`, the full size, and dots also by `uPixelScale`. It is off under `?qa`, so the speed check sees the real speed.

**Weather in layers** (Depth, or Falls towards or away from you) limits a 4K picture to 5 million pixels while there is a lot of it (`WEATHER_BUDGET` in `src/Visualizer.js`). A normal screen never notices.

**Speed** matters: no visual may get more than 20% slower (`npm run qa` checks). Passes don't use a depth buffer. To make something lighter, compare it with `scripts/frame-time.mjs`, also at extreme settings (`--cases`), and look at the pictures that differ: the looks must stay the same.

**The next look of a show is built early** (`src/warmUp.js`, `warmUpNext` in `src/main.js`): four seconds before a show goes to another visual, its shaders are built in the background, or the change starts with a hitch. A show that chooses in a new way needs a function that says what comes next without going there (`peek` in `src/dayShow.js`, `afterThisVisual`).
