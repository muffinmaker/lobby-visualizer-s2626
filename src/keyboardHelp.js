/**
 * The "/" key list: one screen that shows every key, mouse and touch move, toolbar
 * button and main menu button, and what each one does. It reuses the tutorial's look.
 * The toolbar part is read from the real buttons each time it opens, so it stays up to date.
 */

const KEYS = [
  ['Space', 'Show the toolbar, then all settings, then hide the menu (repeats)'],
  ['Space Space', 'Press twice quickly to move the menu to another side'],
  ['/', 'Open or close this list'],
  ['?', 'Open or close the tutorial'],
  ['I', 'Instrument mode on or off: letters and numbers play presets (see below)'],
  ['F', 'Fullscreen'],
  ['S', 'Sound on or off: the visualizer plays its own music and answers your clicks'],
  ['T', 'Tap the beat: press it in time with the music, four times or more, and the picture follows that beat without a microphone'],
  ['H', 'Hide the menu and the fps line. H again brings them back with a history of your latest changes, and once more hides the history'],
  ['N', 'The whole menu in columns, with every section open (N again puts it back)'],
  ['G', 'Go to a setting: opens the menu with the cursor in the search box. Type, press Enter, and ← → change what it found'],
  ['P', 'Performance: a hands-free show that changes presets by itself'],
  ['K', 'Kiosk, for a lobby screen: asks what the show should feel like (K or Enter starts it), then fullscreen, a playlist of presets, menu hidden. To leave: K, or move the mouse and hold the button at the top right'],
  ['M', 'Move the menu to another side'],
  ['↑ ↓', 'Zoom in and out (with the full menu open, they move between rows)'],
  ['← →', 'Fewer or more elements, or rotate on Spirograph (with the full menu open, they change the value)'],
  ['Z', 'Random motion on this preset'],
  ['C', 'Random colors on this preset'],
  ['X', 'Random shapes on this preset'],
  ['B', 'Party burst: random motion, colors and shapes together'],
  ['V Y R', 'Jump to a random preset of this visual'],
  ['[ ]', 'Previous or next logo in a logo pack'],
  ['Ctrl + Z', 'Undo the last slider change, Reset, random look, preset or visual (⌘Z on a Mac)'],
  ['Esc', 'Close this list, the tutorial or the notepad, fold the menu, or leave Instrument mode'],
];

const MENU_KEYS = [
  ['↑ ↓', 'Move between rows and section headers'],
  ['← →', 'Change the value (or a mixer fader), open or close a section, or press a button'],
  ['Shift + ← →', 'Bigger steps'],
  ['Enter', 'Press a button, flip a switch, turn a mixer layer on or off, open a section'],
  ['Home End', 'First or last row'],
];

const POINTER = [
  ['Click / tap', 'Set something off at that spot: a rocket in Fireworks, a seed bomb in Life… and a ripple (Camera & Motion → Clicks & ripples). With Sound on it plays a note: higher up is higher'],
  ['Double-click / double-tap', 'Open the menu'],
  ['Click a choice in the menu', 'Next choice (double-click: back to normal, ↕: the whole list)'],
  ['Drag with the mouse', 'Move the picture (how far: Mouse sensitivity in Camera & Motion)'],
  ['Press the scroll wheel and drag', 'Turn the picture. In 3D on Orb, Spiro Knot, Crystal 3D, Particles, Tunnel and everything wrapped onto a shape. Without a scroll wheel: hold Shift and drag'],
  ['Scroll wheel / pinch', 'Zoom'],
  ['Phone: swipe with one finger', 'Keep turning: a longer swipe is faster, right is clockwise, left the other way. The 3D ones roll the way you swipe, and in the rooms you look round'],
  ['Phone: drag with two fingers', 'Move the picture'],
  ['Phone: tilt, move, shake', 'With Phone motion on (the leaning-phone button): look around, make the picture swing, next preset'],
];

const MENU_BUTTONS = [
  ['Pro menu / Simple menu', 'Every setting, or only the ten that change the most. Remembered in this browser'],
  ['Reset all', 'Everything back to how the visualizer starts, except locked sections, your saved presets, your words and MIDI. Ctrl+Z (⌘Z) brings it back'],
  ['Find a setting…', 'Type part of a name to jump to a setting, visual or preset (G puts the cursor here)'],
  ['Visual / Preset', 'Pick the style of picture, then a ready-made look for it'],
  ['Undo my changes to this preset', 'Put the preset back the way it came'],
  ['Next preset', 'Go to the next preset of this visual'],
  ['Surprise me', 'Another visual, one of its presets and new colors, all at once. Ctrl+Z (⌘Z) goes back'],
  ['Save as my own preset', 'Keep what is on screen as a new preset'],
  ['Rename / Delete my preset', 'Shown while one of your own presets is on screen'],
  ['Load a preset file…', 'Open a preset someone shared with you'],
  ['Copy link to this look', 'A web link that opens exactly what you see now'],
  ['Auto', 'Every slider slowly wanders on its own'],
  ['Smooth transitions', 'Fade between presets instead of jumping'],
  ['Slideshow', 'Change presets on a timer'],
  ['Performance', 'Hands-free show (same as P)'],
  ['Full screen', 'Fill the whole screen (same as F). On an iPhone it shows how to do it from the Home Screen'],
  ['Kiosk', 'Lobby screen mode, with a playlist for the mood you pick (same as K)'],
  ['MIDI', 'Use a MIDI controller'],
  ['Instrument mode', 'Letters and numbers play presets (same as I)'],
  ['Keys & buttons list', 'This list (same as /)'],
  ['Tutorial: how it works', 'A longer guide (same as ?)'],
  ['Help: explain what I point at', 'Point at any control to read what it does'],
  ['↻ and 🔒 on a section', 'Reset that section, or keep it as it is when a preset loads (everything unlocked goes back to normal first)'],
];

const GAMEPAD = [
  ['L / R', 'Previous or next visual'],
  ['D-pad', 'Zoom (up and down), fewer or more elements (sideways)'],
  ['Left stick', 'Move the picture (controllers with two sticks)'],
  ['Right stick', 'Camera: up and down zoom, sideways turns'],
  ['Start / Select', 'Fullscreen / menu (same as F and Space)'],
  ['A / B / X / Y', 'Random motion / party burst / random colors / random preset'],
];

// The layout itself is in src/launchkey.js.
const LAUNCHKEY = [
  ['Top pads', 'Open a section of the menu, starting with Display & Quality. The open one pulses'],
  ['Lower pads', 'Open a section inside that section, such as a mixer layer. Press it again to go back up'],
  ['>', 'The next 8 sections on the top pads, when there are more than 8'],
  ['Knobs', 'The first 8 sliders of the open section, left to right (blue line beside them in the menu)'],
  ['Stop, Solo, Mute', 'The next 8 sliders. With Shift: back'],
  ['Shift + Arp / Fixed Chord', 'Previous / next preset'],
  ['Play', 'Pause or play the picture'],
  ['Pitch strip', 'Turn the picture while you hold it: further is faster'],
  ['Modulation strip', 'Speed'],
  ['Right-most 2 white keys', 'Previous / next preset'],
  ['Right-most 2 black keys', 'Previous / next visual'],
  ['Other white keys, in pairs', 'Hold: the left one lowers, the right one raises. From the left: camera zoom, speed, color strength, bloom, contrast, tilt. The last one alone: wave warp'],
  ['Other black keys', 'A short pop, from the left: fisheye, kaleidoscope, pixels, color split, glowing edges, dots, glitch, inverted colors'],
];

// The layout itself is in src/minilogue.js.
const MINILOGUE = [
  ['VCO 1, VCO 2, Cross mod, Multi shape', 'The first 6 sliders of the visual itself, left to right. Shift + Multi shape: the 7th'],
  ['Multi engine Type knob', 'Colors (palette)'],
  ['Mixer: VCO 1, VCO 2, Multi', 'How strong the main visual, layer 1 and layer 2 are'],
  ['Cutoff, Resonance', 'Brightness, bloom'],
  ['Amp EG', 'Color strength, hue, contrast, dark edges'],
  ['EG', 'Camera zoom, tilt back/forward, turn left/right'],
  ['LFO Rate, Int', 'Speed, wave warp'],
  ['Mod effect Time, Depth', 'Keep turning, color split'],
  ['Delay Time, Depth, Dry/wet', 'Orbit drift, fisheye, pixels'],
  ['Reverb Time, Depth, Dry/wet', 'Snow, floating lights, soft glow'],
  ['Portamento, Voice mode depth', 'Sway, repeat picture'],
  ['VCO 1 switches', 'Octave: mirror. Wave: stand out in 3D'],
  ['VCO 2 switches', 'Octave: texture. Wave: retro colors'],
  ['Multi engine, Drive, Keytrack switches', 'Fewer colors, dots, glowing edges'],
  ['EG and LFO switches', 'EG target: wrap onto a globe or tunnel. LFO wave: moves by itself. LFO mode: ripples (BPM: on the beat). LFO target: waving cloth'],
  ['Ring, Sync', 'Inverted colors, Performance'],
  ['Joystick', 'Left or right turns the picture, up zooms in, down raises the surface. Let go and it comes back'],
  ['Keys', 'Low ones push the picture closer, middle ones glow, high ones twinkle'],
  ['Program/Value knob', 'Another sound: the next or previous preset (needs MIDI Tx Prog Chg on)'],
];

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function keyCaps(text) {
  if (text.includes('/') && text.length > 1) return escapeHtml(text);
  return text
    .split(' ')
    .map((part) => (part === '+' ? '+' : `<kbd>${escapeHtml(part)}</kbd>`))
    .join(' ');
}

function rows(list, { caps = false } = {}) {
  return list
    .map(([key, what]) => `<li><span class="keys-help-key">${caps ? keyCaps(key) : `<strong>${escapeHtml(key)}</strong>`}</span><span>${escapeHtml(what)}</span></li>`)
    .join('');
}

function ensureStyle() {
  if (document.getElementById('keys-help-style')) return;
  const style = document.createElement('style');
  style.id = 'keys-help-style';
  style.textContent = `
    #keys-help .tutorial-panel { width: min(44rem, 100%); }
    #keys-help .keys-help-list { list-style: none; margin: 0; padding: 0; }
    #keys-help .keys-help-list li {
      display: grid;
      grid-template-columns: minmax(7rem, 11rem) 1fr;
      gap: 0.75rem;
      padding: 0.3rem 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 0.86rem;
      line-height: 1.35;
    }
    #keys-help .keys-help-list li:last-child { border-bottom: none; }
    #keys-help .keys-help-key { color: rgba(255, 255, 255, 0.95); }
    #keys-help .keys-help-key svg { width: 1em; height: 1em; vertical-align: -0.15em; }
    #keys-help .keys-help-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0.25rem 0.75rem;
      list-style: none;
      margin: 0;
      padding: 0;
      font-size: 0.84rem;
    }
    #keys-help .keys-help-grid li { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `;
  document.head.append(style);
}

/** The toolbar buttons that are on the page, each listed once with its tooltip. */
function toolbarRows() {
  const seen = new Set();
  const items = [];
  for (const btn of document.querySelectorAll('button.transport-btn[title], button.phone-show-btn[title]')) {
    const title = btn.getAttribute('title');
    if (!title || seen.has(title)) continue;
    seen.add(title);
    // The buttons are built by this app, so their own icon markup is safe to show again.
    const icon = btn.querySelector('svg') ? btn.innerHTML : escapeHtml(btn.textContent.trim() || '•');
    items.push(`<li><span class="keys-help-key"><strong>${icon}</strong></span><span>${escapeHtml(title)}</span></li>`);
  }
  return items.join('');
}

/**
 * @param {object} opts
 * @param {() => {on: boolean, map: {key: string, preset: string}[], visual: string}} opts.getInstrument
 */
export function createKeyboardHelp({ getInstrument } = {}) {
  ensureStyle();
  const root = document.createElement('div');
  root.id = 'keys-help';
  root.className = 'tutorial hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'keys-help-title');
  root.innerHTML = `
    <div class="tutorial-backdrop" data-keys-help-close></div>
    <div class="tutorial-panel" tabindex="-1">
      <button type="button" class="tutorial-close" aria-label="Close the key list" data-keys-help-close>×</button>
      <h2 id="keys-help-title">Keys &amp; buttons</h2>
      <p class="tutorial-lead">Everything you can press, and what it does. Press <kbd>/</kbd> or <kbd>Esc</kbd> to close.</p>
      <div data-keys-help-body></div>
    </div>
  `;
  document.body.append(root);
  const panel = root.querySelector('.tutorial-panel');
  const body = root.querySelector('[data-keys-help-body]');

  function instrumentSection() {
    const info = getInstrument?.() ?? { on: false, map: [], visual: '' };
    const state = info.on ? 'It is <strong>on</strong> now.' : 'It is off now. Press <kbd>I</kbd> to start.';
    const map = info.map.length
      ? `<ul class="keys-help-grid">${info.map.map((m) => `<li><kbd>${escapeHtml(m.key)}</kbd> ${escapeHtml(m.preset)}</li>`).join('')}</ul>`
      : '<p>This visual has no presets yet.</p>';
    return `
      <section class="tutorial-section">
        <h3>Instrument mode (<kbd>I</kbd>)</h3>
        <p>${state} While it is on, each letter and number jumps straight to a preset and sends a ripple from that key's spot.
        Space, the arrows, <kbd>/</kbd>, <kbd>?</kbd> and <kbd>Esc</kbd> keep working. Keys for ${escapeHtml(info.visual || 'this visual')}:</p>
        ${map}
        <p>Each preset puts Camera &amp; Motion back to normal. Lock 🔒 that section to keep your own ripple style while you play.</p>
      </section>
    `;
  }

  function render() {
    body.innerHTML = `
      <section class="tutorial-section">
        <h3>Keyboard</h3>
        <ul class="keys-help-list">${rows(KEYS, { caps: true })}</ul>
      </section>
      ${instrumentSection()}
      <section class="tutorial-section">
        <h3>Inside the full menu</h3>
        <ul class="keys-help-list">${rows(MENU_KEYS, { caps: true })}</ul>
      </section>
      <section class="tutorial-section">
        <h3>Mouse and touch</h3>
        <ul class="keys-help-list">${rows(POINTER)}</ul>
      </section>
      <section class="tutorial-section">
        <h3>Toolbar buttons</h3>
        <ul class="keys-help-list">${toolbarRows() || '<li><span>Open the menu with Space to see the toolbar.</span></li>'}</ul>
      </section>
      <section class="tutorial-section">
        <h3>Main menu buttons (Visual &amp; Presets)</h3>
        <ul class="keys-help-list">${rows(MENU_BUTTONS)}</ul>
      </section>
      <section class="tutorial-section">
        <h3>USB gamepad</h3>
        <ul class="keys-help-list">${rows(GAMEPAD)}</ul>
      </section>
      <section class="tutorial-section">
        <h3>Launchkey Mini MK3 (with MIDI on)</h3>
        <ul class="keys-help-list">${rows(LAUNCHKEY)}</ul>
      </section>
      <section class="tutorial-section">
        <h3>Korg minilogue xd (with MIDI on)</h3>
        <ul class="keys-help-list">${rows(MINILOGUE)}</ul>
      </section>
    `;
  }

  function open() {
    render();
    root.classList.remove('hidden');
    panel.scrollTop = 0;
    panel.focus();
  }

  function close() {
    root.classList.add('hidden');
  }

  function isOpen() {
    return !root.classList.contains('hidden');
  }

  root.querySelectorAll('[data-keys-help-close]').forEach((el) => el.addEventListener('click', close));

  return {
    open,
    close,
    toggle: () => (isOpen() ? close() : open()),
    isOpen,
    /** Refresh the list while it is open (e.g. after Instrument mode turns on or the visual changes). */
    refresh: () => {
      if (isOpen()) render();
    },
  };
}
