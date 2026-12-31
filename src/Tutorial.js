const SECTIONS = [
  {
    title: 'Quick start',
    body: `
      <p>This is a fullscreen visualizer for lobby screens. Press <kbd>Space</kbd> to open the menu, again for every setting, and again to hide it.</p>
      <p>Pick a <strong>Visual</strong> (the style of picture), then a <strong>Preset</strong> (a ready-made look for it). Then change anything you like with the sliders.</p>
      <p>Click or tap the picture to send a ripple through it. Many visuals do more: Fireworks shoots a rocket to that spot, Life drops a seed bomb, Rainy Window gets a big drop. Drag with the mouse to move it, turn the scroll wheel to zoom, and press the scroll wheel and drag to turn it (or hold <kbd>Shift</kbd> and drag). Orb, Spiro Knot, Crystal 3D and Particles turn in 3D, so you can see them from behind, and in the rooms and the Tunnel you look all the way round. On a phone, swipe with one finger to make it turn and drag with two to move it. Pinch to zoom.</p>
    `,
  },
  {
    title: 'The menu, section by section',
    body: `
      <p>The menu starts as <strong>Simple</strong>: ten controls that change the most. <strong>Pro menu: show everything</strong> at the top opens all the colored sections below, and <strong>Simple</strong> goes back. In Pro, every setting is at most two clicks away.</p>
      <ul class="tutorial-keys">
        <li><strong>Visual &amp; Presets</strong> Choose the visual and preset, save your own, start Performance (hands-free) or Kiosk (lobby screen: pick a mood and it makes a playlist), MIDI. <strong>Auto, a few at a time</strong> lets sliders take turns, like instruments. In <em>Performance &amp; kiosk options</em>, <strong>Follow the time of day</strong> lets a show go from dawn to a night full of galaxies. <em>Slideshow</em> changes presets on a timer.</li>
        <li><strong>Display &amp; Quality</strong> Quality, resolution, trails, menu size and position, a second screen, and recording a clip. <strong>Click effects</strong> at the bottom picks the little animation on whatever you press.</li>
        <li><strong>Visual Settings &amp; Layers</strong> The mixer: one fader for each visual. The first is the main visual, and + lays another one on top. Below are the main visual's own sliders, then each layer's.</li>
        <li><strong>Look &amp; Colors</strong> <em>Overall Look</em>: speed, size, brightness, glow and place, and <strong>Seed</strong>: every number is another version of the same look, in the same colors. <em>Colors</em>: palettes and color tweaks.</li>
        <li><strong>Movement</strong> <em>Camera &amp; Motion</em>: zoom, turn, spin, sway, Mouse sensitivity, <strong>Clicks &amp; ripples</strong> (what a click does) and <strong>Invisible hand</strong> (the picture moves by itself in circles, stars, flowers and more). <em>Endless zoom</em>: the picture lies in itself, or your layers lie in each other, and you sink into them for ever. <em>Grow &amp; change</em>: the visual grows, blooms, gets old and starts again as a new one. Clicks help it along. Presets with a 🌱 in front of their name do this. <em>Drift Timing</em>: how slowly drifting sliders wander.</li>
        <li><strong>Effects</strong> Work on every visual. <em>Mirroring &amp; Pattern</em>, <em>3D Effects</em> (globe, cube, donut, knot, blocks, shiny floor, tilt), <em>Post Effects</em> (glow, pixelate, warp, glitch, echo), <em>Weather &amp; Sparkle</em> (snow, rain, confetti, twinkles, falling down or towards you, with Depth, and colors and settings for each), <em>Retro &amp; TV</em> (Game Boy colors, old TV, old film) and <em>Surface &amp; Texture</em> (less shine, or stone, leather, wood and more).</li>
        <li><strong>Music &amp; Sound</strong> <em>Own sound &amp; voices</em>: music, click sounds and a voice that the visualizer makes itself. <em>Listen to music</em>: the picture follows your music.</li>
        <li><strong>Text &amp; Logo</strong> Your own words, a clock, or a logo on top of the picture.</li>
      </ul>
      <p><strong>Can't find something?</strong> Type a word, such as snow, galaxy or darker, in <strong>Find a setting</strong> at the top of the menu. It finds settings, visuals and presets.</p>
      <p>Each section header has <strong>↻</strong> (reset the section) and <strong>🔒</strong> (keep the section as it is when a preset loads). Picking a preset puts every unlocked section back to normal first, so nothing is left over from the look before.</p>
    `,
  },
  {
    title: 'Using only the keyboard',
    body: `
      <p>Open the full menu with <kbd>Space</kbd> (twice from hidden). Then:</p>
      <ul class="tutorial-keys">
        <li><kbd>↑</kbd> <kbd>↓</kbd> Move between rows and section headers</li>
        <li><kbd>←</kbd> <kbd>→</kbd> Change the value or a mixer fader. On a header: open or close the section. On a button: <kbd>→</kbd> presses it.</li>
        <li><kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> Bigger steps</li>
        <li><kbd>Enter</kbd> Press a button, flip a switch, turn a mixer layer on or off, open a section</li>
        <li><kbd>Home</kbd> <kbd>End</kbd> First / last row</li>
        <li><kbd>Esc</kbd> Fold the menu back to the toolbar (the arrows then move the picture again)</li>
      </ul>
    `,
  },
  {
    title: 'Phone',
    body: `
      <p>On a phone the bar at the bottom has <strong>◀ ▶</strong> to change the visual, the preset number to step presets, and a row of buttons. <strong>Settings</strong> opens every option (a double-tap on the picture does the same). <strong>Hide</strong> puts the bar and the fps line away; tap <strong>Menu</strong> to bring it back.</p>
      <p><strong>Swipe with one finger</strong> to make the picture keep turning: a longer swipe is faster, right is clockwise and left the other way. Swipe back to stop it. The 3D visuals roll the way you swipe. <strong>Drag with two fingers</strong> to move the picture, <strong>pinch</strong> to zoom (fingers apart zooms in), <strong>tap</strong> for a ripple.</p>
      <p><strong>Phone motion</strong> (the button with the leaning phone): tilt to look around in the picture, move the phone to make it swing, shake it for the next preset. An iPhone asks if the site may use the motion sensors: choose Allow. Change how much, or what a shake does, in <strong>Settings → Movement → Camera &amp; Motion → Phone motion</strong>.</p>
      <p><strong>Full screen on an iPhone:</strong> Safari can't hide its address bar for a web page. Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open <strong>Visualizer</strong> from there: it has no address bar. Presets saved in Safari stay in Safari.</p>
    `,
  },
  {
    title: 'Click effects',
    body: `
      <p>Whatever you press in the menu, the toolbar or the phone bar plays a short animation. Choose it in <strong>Display &amp; Quality → Click effects</strong>: glow, blink, sparkles, particle burst, ripple ring, shine, running light, confetti, a random one each time, or <strong>Off</strong>.</p>
      <p><strong>Try it</strong> shows the result. <strong>Strength</strong> is how far the effect reaches, <strong>Size</strong> how big the pieces are. Brightness, length, number of particles and color can be changed; <strong>↻</strong> puts them back. They belong to the menu, so presets and shared links don't change them. Calm, and a device set to reduce motion, only show gentle ones.</p>
    `,
  },
  {
    title: 'Drift',
    body: `
      <p>Press <strong>Drift</strong> at the top of the menu, and every slider gets a line with two handles. Drag them to a lowest and a highest value: the slider then moves slowly from one to the other and back, on every visual. The numbers beside the line switch that slider off and on. <strong>Drift speed</strong> sets the pace. Press Drift again and everything stands still; the handles are remembered.</p>
      <p>The <strong>arrows ◀ ▶</strong> beside a slider: one click and it creeps slowly that way, then stays where it ends up. The same arrow again stops it, the other one turns it around.</p>
      <p>The small square to the left of a slider lets it wander without the Drift button. Tick it and that value slowly wanders on its own: a pause, then a slow blend to a new value.</p>
      <p><strong>Auto for this section</strong> ticks every square in a section. <strong>Drift Timing (slow change)</strong> sets how long it waits and how long each blend takes.</p>
    `,
  },
  {
    title: 'Smooth changes',
    body: `
      <p><strong>Smooth changes</strong> at the top of a section keeps anything in it from jumping. It is on until you untick it. Sliders move to a new value as if you dragged them there slowly, colors mix from one palette into the next, mirror slices are added one at a time, and shapes blend into each other.</p>
      <p><strong>Change speed</strong> under it sets how fast: 0 is one step every 0.1 seconds, 100 is at once. Each section has its own, and this browser remembers them.</p>
    `,
  },
  {
    title: 'Choices and switches',
    body: `
      <p>Click a choice (a box with ↕ at its end) to move to the <strong>next choice</strong>. <strong>Double-click</strong> it to put it back to its normal setting. To pick from the whole list, click the <strong>↕</strong>. On/off switches work the same way: click for On or Off.</p>
      <p>Each section header has <strong>↻</strong> to put the whole section back, and <strong>Ctrl+Z</strong> (<strong>⌘Z</strong> on a Mac) or the bent arrow in the toolbar undoes the last thing you did: a slider, Reset, a random look, a preset or another visual.</p>
    `,
  },
  {
    title: 'Slideshow',
    body: `
      <p>When <strong>⟳</strong> (toolbar) or <strong>Slideshow → Run the slideshow</strong> is on, the app automatically moves through presets on a timer.</p>
      <p>It is <strong>off by default</strong> — presets only change when you pick one or tap the preset number on the transport bar.</p>
      <p>Turn it on if you want unattended lobby playback. Adjust <strong>Seconds per preset</strong> and <strong>Fade length</strong>. <strong>Randomize each preset</strong> randomizes values each time it cycles.</p>
      <p><strong>∿ Smooth transitions</strong> (toolbar, before ⟳) or <strong>Slideshow → Smooth transitions</strong> fades from one preset or visual to the next. It is on to begin with; turn it off and presets switch at once. Calm and Performance always fade. <strong>Fade length (s)</strong>, right under it in Visual &amp; Presets, sets how long a change takes, from half a second to 30.</p>
    `,
  },
  {
    title: 'Keyboard shortcuts',
    body: `
      <ul class="tutorial-keys">
        <li><kbd>Space</kbd> Toolbar → options → hide (cycles)</li>
        <li><kbd>F</kbd> Fullscreen</li>
        <li><kbd>S</kbd> Sound on or off</li>
        <li><kbd>T</kbd> Tap the beat: press it in time with the music, four times or more</li>
        <li><kbd>K</kbd> Kiosk: pick a mood, press K or Enter, and it plays full screen without the menu (K again to leave, or move the mouse and hold the button at the top right)</li>
        <li><kbd>P</kbd> Performance: a hands-free show that changes presets by itself (P again stops it)</li>
        <li><kbd>H</kbd> Hide the menu and the fps line. H again brings them back with a <strong>history</strong> of your latest changes under the fps line; once more hides the history</li>
        <li><kbd>N</kbd> Show the whole menu in columns with every section open (N again puts it back)</li>
        <li><kbd>G</kbd> Go to a setting: opens the menu with the cursor in the search box. Type a word such as snow, press Enter, and <kbd>←</kbd> <kbd>→</kbd> change what it found</li>
        <li><kbd>Ctrl</kbd> + <kbd>Z</kbd> (<kbd>⌘</kbd> <kbd>Z</kbd> on a Mac) Undo the last slider change, random look, preset or visual</li>
        <li><kbd>M</kbd> Move the menu to another side of the screen</li>
        <li><strong>◀ ▶</strong> (toolbar, around visual name) Previous / next visual — changes which slider set is shown</li>
        <li><strong>Preset number</strong> (toolbar) Cycle to the next preset for the current visual</li>
        <li><kbd>↑</kbd> Zoom in · <kbd>↓</kbd> Zoom out (all visuals, while the full menu is closed)</li>
        <li><kbd>←</kbd> <kbd>→</kbd> Spirograph: rotate · others: fewer / more elements (orbits, mirrors, particles…). While the pointer is over a menu dropdown (or it has focus), they step that dropdown instead.</li>
        <li><strong>Pause / Play</strong> (toolbar, after the preset number) Freeze the picture, or start it again. Changing a setting also starts it again</li>
        <li><strong>Auto</strong> (toolbar) Toggle slow random drift on every slider (global + visual)</li>
        <li><strong>∿ Smooth transitions</strong> (toolbar) Toggle preset cross-fade vs instant</li>
        <li><strong>⟳ Slideshow</strong> (toolbar) Presets change on a timer, on or off</li>
        <li><kbd>Z</kbd> Random <em>motion</em> on current preset (speed, bloom, trails…)</li>
        <li><kbd>C</kbd> Random <em>colors</em> on current preset (palette, tints, hues…)</li>
        <li><kbd>X</kbd> Random <em>shapes</em> (segments, morph, pen stamps…)</li>
        <li><kbd>B</kbd> <em>Party burst</em> — random motion, colors, and shapes together</li>
        <li><kbd>V</kbd> or <kbd>Y</kbd> or <kbd>R</kbd> Random <em>preset</em> — another saved look, same visual</li>
        <li><kbd>?</kbd> This tutorial</li>
        <li><kbd>/</kbd> A list of every key and button</li>
        <li><kbd>I</kbd> Instrument mode: letters and numbers play presets (<kbd>I</kbd> or <kbd>Esc</kbd> stops it)</li>
        <li><kbd>Esc</kbd> Close the tutorial, key list or notepad, or fold the menu</li>
      </ul>
    `,
  },
  {
    title: 'USB gamepad (SNES-style)',
    body: `
      <p>Plug in a USB SNES-style controller (D-pad, Start, Select, A/B/X/Y). Press any button once after the page has focus so the browser can detect the pad. A brief toast appears when a controller connects.</p>
      <p>Hold the D-pad to keep zooming or changing. Face buttons each do something different on the <strong>same preset</strong> — motion, party burst, colors, or a preset hop. Mapping is identical on every visual. A brief toast at the top left confirms each action.</p>
      <ul class="tutorial-keys">
        <li><strong>L / R</strong> (shoulder buttons) Previous / next visual</li>
        <li><strong>D-pad ▲ ▼</strong> Zoom in / out (hold to repeat)</li>
        <li><strong>D-pad ◀ ▶</strong> Spirograph: rotate · others: fewer / more elements (hold)</li>
        <li><strong>Left stick</strong> Move the picture · <strong>right stick</strong> camera zoom (▲ ▼) and angle (◀ ▶), on controllers with two sticks</li>
        <li><strong>Start</strong> Toggle fullscreen (same as <kbd>F</kbd>)</li>
        <li><strong>Select</strong> Toolbar → options → hide (same as <kbd>Space</kbd>)</li>
        <li><strong>A</strong> Random <em>motion</em> — speed, bloom, trails (same preset)</li>
        <li><strong>B</strong> <em>Party burst</em> — random motion, colors, and shapes (same preset)</li>
        <li><strong>X</strong> Random <em>colors</em> — palette, tints, hues (same preset)</li>
        <li><strong>Y</strong> Random <em>preset</em> — jump to another saved look (same visual)</li>
      </ul>
      <p><kbd>Space</kbd> or <strong>Select</strong> cycles: <strong>toolbar only</strong> → <strong>full options</strong> → <strong>hidden</strong> → toolbar… With <strong>full options</strong> open, the D-pad navigates settings: <strong>▲ ▼</strong> move the highlight (section headings and sliders), <strong>◀ ▶</strong> adjust a slider or <strong>expand / collapse</strong> a section heading (hold to slide faster on sliders), <strong>B</strong> randomize the focused row (or toggle a section). <kbd>H</kbd> also hides and shows the menu.</p>
    `,
  },
  {
    title: 'Sound: its own music, clicks and voices',
    body: `
      <p>Press <kbd>S</kbd> or the loudspeaker button and the visualizer makes its own sound. A page always starts silent. To start a screen with sound, add <strong>?sound</strong> to its address; most browsers then wait for the first click or key.</p>
      <p><strong>Every visual has its own soundscape</strong>: crickets and distant bangs under Fireworks, waves under Water, drops in Crystal Cave. It starts with a few notes and grows for some minutes, and it is never the same twice. Speed and Brightness change it too, and rain, wind and lightning from Weather &amp; Sparkle can be heard.</p>
      <p><strong>Play it:</strong> click or tap the picture. Higher up is a higher note, left and right are left and right, and every note fits. In many visuals the click sounds like what it does: a rocket, a stone in the water, cracking ice. What people play is remembered for a while and comes back in the music.</p>
      <p><strong>Voices:</strong> <strong>Singing</strong> sets how much a choir joins in. <strong>Spoken voice</strong> can welcome visitors, say the name of the visual, read your text, or tell the time. It is off until you pick something.</p>
      <p>All of it is in <strong>Music &amp; Sound → Own sound &amp; voices</strong>. Calm keeps it soft: no bangs, thunder or beats. On an iPhone, the switch or button that mutes the phone mutes this too.</p>
    `,
  },
  {
    title: 'Listen to music',
    body: `
      <p><strong>Listen to music</strong> in Music &amp; Sound (Music Mode) listens to audio and drives Speed, Brightness, Bloom, Scale, and other sliders in real time.</p>
      <p><strong>Paint with sounds:</strong> the colors at the bottom of the menu are sounds, such as red for the hi-hats. Click a color, then click the settings that sound should move. The same color again, or <strong>Erase</strong>, takes the paint off. <kbd>Esc</kbd> puts the brush down.</p>
      <p><strong>Microphone</strong> (default) — picks up room / PA sound. Allow mic access when prompted.</p>
      <p><strong>Tab / screen audio</strong> — share a browser tab playing music and enable <em>Share tab audio</em> in the picker.</p>
      <p><strong>Its own sound</strong>: the picture moves to the music it makes itself. Needs no microphone.</p>
      <p><strong>A beat you tap</strong>: press <kbd>T</kbd> (or <strong>Tap the beat</strong>) in time with the music, four times or more, and the picture follows that beat. Needs no microphone, so it also works where the room is too loud or too quiet. Tap again to put it back in step.</p>
      <p>While it listens to your music its own sound is silent, so it doesn't hear itself. <strong>While it listens</strong> changes that.</p>
    `,
  },
  {
    title: 'Display & performance',
    body: `
      <p><strong>Lite mode (multi-screen)</strong> in Display caps resolution, turns off motion trails, and limits pens/particles/bloom for smoother framerate when running several fullscreen windows on one GPU. It syncs across browser tabs on the same machine.</p>
      <p><strong>Resolution %</strong> lowers render quality to save GPU power — try 50–75% on slower machines. Motion trails and high particle counts also use more resources; set Motion Trails to 0 if needed.</p>
      <p><strong>Trails</strong> are the marks that Spirograph, Spiro Flow, Flow Field and Star Spin leave behind. In the settings of the visual, <strong>Trails stay for</strong> goes from gone in a moment (0) to forever (100), and <strong>When trails overlap</strong> picks what happens where a new mark crosses an older one: Glow, Color shift, Deepen, Invert, Lighten or Multiply. <strong>Faint leftovers</strong> keeps a faint shadow of faded marks. In Display, <strong>Motion trails</strong> at 0 turns all trails off and <strong>Trails always stay</strong> keeps them forever.</p>
      <p>For weak lobby GPUs running <strong>Spirograph</strong>, pick the built-in <strong>Lobby Safe</strong> preset: it lowers iterations, turns motion trails off, sets Resolution % to 75, and uses conservative speed and brightness.</p>
      <p><strong>Kaleidoscope</strong> presets such as <strong>Jade Carousel</strong>, <strong>Ember Fold</strong>, and <strong>Crystal Swap</strong> showcase multi-shape morph (Shape Count 2–4 + Shape Morph). Saturation and Bloom vary the color theme per preset.</p>
      <p>The toolbar has <strong>◀ ▶</strong> around the visual name to switch visual styles (and which sliders appear). Click the <strong>name</strong> for the next one, or its <strong>↕</strong> to pick from the list. Press the <strong>preset number</strong> (e.g. <strong>3/11</strong>) for the next preset. The pause bars freeze the picture. <strong>Auto</strong> toggles drift on every slider (global + visual); <strong>∿</strong> toggles smooth preset cross-fades; <strong>⟳</strong> toggles the slideshow. <strong>Reset</strong> puts every setting of the picture back to normal, except locked sections, logo, text and display; <kbd>Ctrl</kbd>+<kbd>Z</kbd> brings them back. <strong>Reset all</strong>, at the top of the menu, also resets display, layers, logo, text style and Auto. <strong>Undo my changes to this preset</strong> in Visual &amp; Presets puts the preset back the way it came.</p>
      <p><strong>Background Red / Green / Blue</strong> (Look &amp; Colors → Colors) sets the color behind the picture, which trails fade into. The palette stays as it is.</p>
      <p><strong>Picture on a second screen</strong> (Display &amp; Quality) opens a window with only the picture, for a projector; the menu stays here. Drag it to the other screen and double-click it. <strong>Record a clip</strong> under it saves the picture as a video file, without text and logo.</p>
      <p><strong>Logo</strong> — choose a single <strong>Image</strong>, or a <strong>Pack</strong> (e.g. Pride, Music or Pixel Arcade). <strong>Scale %</strong> and <strong>Opacity %</strong> apply to both. Pack: use <strong>◀ Prev</strong> / <strong>Next ▶</strong> or keyboard <kbd>[</kbd> <kbd>]</kbd> to step symbols; <strong>Pack drift</strong> auto-cycles with its own <strong>Pack drift speed</strong> slider. Toggle <strong>Show pack text</strong> to display symbol meaning text that auto-syncs to the current pack logo. <strong>Movement &amp; Music</strong> makes it bounce, jiggle, glitch or shatter to the beat.</p>
      <p><strong>Text</strong> — pick a <strong>Ready-made style</strong> for a whole look in one click, then change what you like. <strong>Move with the Music</strong> picks which part of the music drives it (turn on Listen to music first).</p>
    `,
  },
];

function renderSections() {
  return SECTIONS.map(
    (section) => `
      <section class="tutorial-section">
        <h3>${section.title}</h3>
        ${section.body}
      </section>
    `,
  ).join('');
}

export function createTutorial() {
  const root = document.createElement('div');
  root.id = 'tutorial-root';
  root.innerHTML = `
    <div id="tutorial" class="tutorial hidden" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
      <div class="tutorial-backdrop" data-tutorial-close></div>
      <div class="tutorial-panel">
        <button type="button" class="tutorial-close" aria-label="Close tutorial" data-tutorial-close>×</button>
        <p class="tutorial-credit">Made by @jasonkakku<br />@jasoncake (tele)</p>
        <h2 id="tutorial-title">Help</h2>
        <p class="tutorial-lead">Visuals, presets, the menu, keyboard and phone controls.</p>
        ${renderSections()}
      </div>
    </div>
  `;

  document.body.appendChild(root);

  const dialog = root.querySelector('#tutorial');
  const panel = root.querySelector('.tutorial-panel');

  function open() {
    dialog.classList.remove('hidden');
    panel.focus();
  }

  function close() {
    dialog.classList.add('hidden');
    panel.focus();
  }

  function toggle() {
    if (dialog.classList.contains('hidden')) open();
    else close();
  }

  dialog.querySelectorAll('[data-tutorial-close]').forEach((el) => {
    el.addEventListener('click', close);
  });

  panel.setAttribute('tabindex', '-1');

  return {
    open,
    close,
    toggle,
    isOpen: () => !dialog.classList.contains('hidden'),
  };
}
