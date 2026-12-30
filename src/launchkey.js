// Ready-made layout for the Novation Launchkey Mini MK3.
//
// The keyboard has two MIDI ports. Keys and the two touch strips arrive on the "MIDI" port. Pads,
// knobs and buttons arrive on the "DAW" port, but only after we switch the keyboard to its DAW mode,
// which also lets us color the pads. Octave, Transpose, Arp and Fixed Chord are handled inside the
// keyboard and are never sent. (Novation, Launchkey MK3 Programmer's Reference Guide.)
import { CALM_PLAY } from './calmMode.js';
import { getSpecMap } from './uniformMap.js';

const DAW_ON = [0x9f, 12, 127];
const DAW_OFF = [0x9f, 12, 0];
const PADS_TOP = 96; // eight notes each, left to right
const PADS_BOTTOM = 112;
const KNOB_1 = 21;
const BANK = 8;
const BUTTON = { padMode: 3, right: 102, left: 103, more: 104, down: 105, shift: 108, play: 115 };
/** Numbers in the keyboard's own color table. The headers in the menu have the same colors (SECTION_HUES in src/SettingsPanel.js). */
const SECTION_COLORS = [5, 9, 13, 21, 37, 45, 49, 53];
const SUB_COLOR = 37;
const WHITE = 3;
/** Channels: 1 is a steady light, 3 a pulsing one. */
const STEADY = 0x90;
const PULSE = 0x92;
const LIGHTS_MS = 400;

/** Radians a second with the pitch strip all the way to one end. */
const BEND_SPIN = 2.5;
const LOWEST_KEY = 48;
const KEYS = 25;

const swell = (key, amount) => ({ key, amount, rise: 1.1, fall: 0.8 });
const pop = (key, amount) => ({ key, amount, rise: 0.04, fall: 0.5, pop: true });
/** Jumps to a choice for a moment. Nothing in between, so Calm leaves these out. */
const flip = (key, set, fall) => ({ key, set, rise: 0, fall, pop: true, sudden: true });

/** What each key does, counted from the left-most one. White pairs: the left lowers, the right raises. */
export const PLAY_KEYS = {
  0: swell('uViewZoom', -30), 2: swell('uViewZoom', 30),
  4: swell('uSpeed', -100), 5: swell('uSpeed', 40),
  7: swell('uSaturation', -67), 9: swell('uSaturation', 33),
  11: swell('uBloom', -60), 12: swell('uBloom', 60),
  14: swell('uContrast', -40), 16: swell('uContrast', 40),
  17: swell('uFx3dTiltY', -40), 19: swell('uFx3dTiltY', 40),
  21: swell('uFxWarp', 100),
  1: pop('uFxFisheye', 90),
  3: flip('uFxMirror', 4, 0.6),
  6: pop('uFxPixelate', 80),
  8: pop('uChroma', 100),
  10: pop('uFxEdges', 100),
  13: pop('uFxHalftone', 100),
  15: { ...pop('uFxGlitch', 100), sudden: true },
  18: flip('uInvert', 1, 0.18),
  20: 'prevVisual', 22: 'nextVisual',
  23: 'prevPreset', 24: 'nextPreset',
};

const isLaunchkey = (name) => /launchkey mini mk3/i.test(name ?? '');
const isDawPort = (name) => isLaunchkey(name) && /DAW|MIDI ?(IN|OUT)?2|MIDI 2/i.test(name);
const clamp01 = (value) => Math.max(0, Math.min(1, value));

/** The things a knob can move in one section, in the order they are on screen. */
function sectionControls(settings, folder) {
  const byElement = new Map(folder.controllers.map((each) => [each.domElement, each]));
  const found = [];
  const headings = new Map(folder.folders.filter((each) => each.isHeading).map((each) => [each.domElement, each]));
  for (const el of folder.$children.children) {
    // What stands under a heading belongs to the section (src/menuModes.js).
    if (headings.has(el)) {
      if (!headings.get(el)._hidden && !el.classList.contains('is-folded')) found.push(...sectionControls(settings, headings.get(el)));
      continue;
    }
    if (settings.mixerFaders?.el === el) {
      for (const fader of settings.mixerFaders.items()) {
        found.push({
          el: fader.el, name: fader.name, value: fader.get, text: fader.get,
          get: () => fader.get() / 100, set: (t) => fader.set(Math.round(t * 100)), finish: fader.finish,
        });
      }
      continue;
    }
    const controller = byElement.get(el);
    // The section's own Auto, Smooth changes and Change speed are not settings of the look.
    if (!controller || controller._hidden || el.classList.contains('drift-check') || el.matches('.is-hidden, .is-folded') || el.dataset.knob === 'off') continue;
    const control = knobControl(controller);
    if (control) found.push(control);
  }
  return found;
}

function knobControl(controller) {
  const base = {
    el: controller.domElement,
    name: () => controller._name,
    value: () => controller.getValue(),
    finish: () => controller._callOnFinishChange(),
  };
  const put = (next) => {
    if (!controller._disabled && next !== controller.getValue()) controller.setValue(next);
  };
  const choices = controller._values;
  if (Array.isArray(choices)) {
    if (choices.length < 2) return null;
    const at = () => Math.max(0, choices.indexOf(controller.getValue()));
    return {
      ...base,
      text: () => controller._names[at()],
      get: () => (at() + 0.5) / choices.length,
      set: (t) => put(choices[Math.min(choices.length - 1, Math.floor(t * choices.length))]),
    };
  }
  if (controller.domElement.classList.contains('boolean')) {
    return {
      ...base,
      text: () => (controller.getValue() ? 'On' : 'Off'),
      get: () => (controller.getValue() ? 0.75 : 0.25),
      set: (t) => put(t >= 0.5),
    };
  }
  const { _min: min, _max: max } = controller;
  if (!controller.domElement.classList.contains('number') || !(max > min)) return null;
  const step = controller._step || 1;
  return {
    ...base,
    text: () => Number(Number(controller.getValue()).toFixed(2)),
    get: () => clamp01((controller.getValue() - min) / (max - min)),
    set: (t) => put(Number(Math.min(max, min + Math.round((t * (max - min)) / step) * step).toFixed(4))),
  };
}

export function createLaunchkey({ settings, visualizer, actions }) {
  let output = null;
  let lightsTimer = 0;
  let lit = new Map();
  let shift = false;
  let page = 0; // which eight sections the top pads show
  let bank = 0; // which eight sliders the knobs move
  let top = null;
  let sub = null;
  let lowestKey = LOWEST_KEY;
  let marked = [];
  const knobs = Array.from({ length: BANK }, () => ({ at: null, t: 0, el: null, value: null, timer: 0 }));
  const playing = new Map(); // key number -> { spec, level, held, amount }

  // ---- Sections, sub-sections and the sliders the knobs are on ----

  const foldersIn = (gui) => {
    const byElement = new Map(gui.folders.map((each) => [each.domElement, each]));
    return [...gui.$children.children].map((el) => byElement.get(el)).filter((each) => each && !each._hidden);
  };

  /** The menu's sections from the top; Visual & Presets goes last, the keys already do its job. */
  function sections() {
    const all = foldersIn(settings.gui);
    return [...all.filter((each) => each !== settings.menuFolder), ...all.filter((each) => each === settings.menuFolder)];
  }

  const subsOf = (folder) => foldersIn(folder)
    .filter((each) => each !== settings.midiMapFolder && !each.isHeading)
    .slice(0, BANK);

  /** Where the knobs are now. The menu is partly rebuilt when the visual or a layer changes. */
  function current() {
    const list = sections();
    if (!list.includes(top)) top = settings.overlayFolder ?? list[0];
    const subs = subsOf(top);
    if (sub && !subs.includes(sub)) sub = top === settings.overlayFolder ? settings.shaderFolder : null;
    // A section with no sliders of its own goes straight to its first sub-section.
    if (!sub && !sectionControls(settings, top).length) sub = subs[0] ?? null;
    const controls = sectionControls(settings, sub ?? top);
    bank = Math.min(bank, Math.max(0, Math.ceil(controls.length / BANK) - 1));
    return { list, subs, folder: sub ?? top, controls, row: controls.slice(bank * BANK, (bank + 1) * BANK) };
  }

  function announce() {
    const { folder, controls, row } = current();
    const pages = Math.ceil(controls.length / BANK);
    const names = row.length ? `${row[0].name()} – ${row.at(-1).name()}` : 'nothing to turn here';
    settings.showMidiChange(`${folder._title}: ${names}${pages > 1 ? ` (${bank + 1} of ${pages})` : ''}`);
    paint();
  }

  function goTo(nextTop, nextSub) {
    top = nextTop;
    sub = nextSub;
    bank = 0;
    const { folder } = current();
    settings.openMidiSection(folder);
    announce();
  }

  function pressPad(note) {
    const { list, subs } = current();
    if (note >= PADS_BOTTOM) {
      const picked = subs[note - PADS_BOTTOM];
      // The lit sub-section again goes back up to the section itself.
      if (picked) goTo(top, picked === sub ? null : picked);
      return;
    }
    const picked = list[page * BANK + note - PADS_TOP];
    if (picked) goTo(picked, null);
  }

  function turnPage(step) {
    const pages = Math.ceil(sections().length / BANK);
    page = (page + step + pages) % pages;
    const shown = sections().slice(page * BANK, (page + 1) * BANK);
    settings.showMidiChange(`Pads: ${shown[0]._title} – ${shown.at(-1)._title}`);
    paint();
  }

  function moveBank(step) {
    const { controls } = current();
    const pages = Math.max(1, Math.ceil(controls.length / BANK));
    bank = (bank + step + pages) % pages;
    const { row, folder } = current();
    settings.openMidiSection(folder, row[0]?.el);
    announce();
  }

  /**
   * A knob keeps its place when the section changes, so it rarely stands where the new slider is.
   * It moves the slider on from where that is, faster or slower so both reach the end together:
   * nothing jumps, and every turn does something.
   */
  function turnKnob(index, at) {
    const knob = knobs[index];
    const { folder, row } = current();
    const control = row[index];
    if (!control) {
      settings.showMidiChange(`Knob ${index + 1}: nothing here in ${folder._title}`);
      knob.at = at;
      return;
    }
    if (knob.el !== control.el || knob.value !== control.value()) knob.t = control.get();
    const from = knob.at ?? at;
    if (at === 0 || at === 127) knob.t = at / 127;
    else if (at > from) knob.t += ((1 - knob.t) * (at - from)) / (127 - from);
    else if (at < from) knob.t -= (knob.t * (from - at)) / from;
    knob.at = at;
    control.set(clamp01(knob.t));
    knob.el = control.el;
    knob.value = control.value();
    settings.showMidiChange(`${control.name()}: ${control.text()}`, control.el, folder);
    // Some settings (Number of dots) only take effect once the slider is let go.
    clearTimeout(knob.timer);
    knob.timer = setTimeout(control.finish, 300);
  }

  // ---- Lights ----

  function light(id, status, number, value) {
    const now = `${status}:${value}`;
    if (!output || lit.get(id) === now) return;
    lit.set(id, now);
    send([status, number, value]);
  }

  function send(bytes) {
    try {
      output?.send(bytes);
    } catch (error) {
      console.warn('Launchkey lights:', error);
    }
  }

  function paint() {
    const { list, subs, controls, row } = current();
    for (let i = 0; i < BANK; i += 1) {
      const section = list[page * BANK + i];
      light(`top${i}`, section && section === top ? PULSE : STEADY, PADS_TOP + i, section ? SECTION_COLORS[i] : 0);
      light(`sub${i}`, subs[i] && subs[i] === sub ? PULSE : STEADY, PADS_BOTTOM + i, subs[i] ? SUB_COLOR : 0);
    }
    light('more', 0xb0, BUTTON.more, list.length > BANK ? WHITE : 0);
    light('down', 0xb0, BUTTON.down, controls.length > BANK ? WHITE : 0);
    // A thin line in the menu beside the sliders the knobs are on.
    const rows = output ? row.map((each) => each.el) : [];
    if (rows.length !== marked.length || rows.some((el, i) => el !== marked[i])) {
      marked.forEach((el) => el.classList.remove('midi-bank'));
      rows.forEach((el) => el.classList.add('midi-bank'));
      marked = rows;
    }
  }

  // ---- Keys and strips ----

  function pressKey(note, velocity) {
    // Octave moves all keys by 12 notes without telling us, so follow the notes that arrive.
    while (note < lowestKey) lowestKey -= 12;
    while (note >= lowestKey + KEYS) lowestKey += 12;
    const spec = PLAY_KEYS[note - lowestKey];
    if (typeof spec === 'string') actions[spec]();
    else if (spec) playing.set(note, { spec, level: 0, held: true, amount: 0.45 + 0.55 * (velocity / 127) });
  }

  /** Every frame: move held and released keys on, and hand what they add to the picture. */
  function update(dt) {
    if (!playing.size) return;
    const calm = visualizer.calm;
    const specs = getSpecMap(settings.state.shader);
    const add = {};
    const set = {};
    for (const [note, each] of playing) {
      const { spec } = each;
      if (calm && spec.sudden) {
        playing.delete(note);
        continue;
      }
      const rise = calm ? Math.max(spec.rise, CALM_PLAY.seconds) : spec.rise;
      const fall = calm ? Math.max(spec.fall, CALM_PLAY.seconds) : spec.fall;
      if (each.held) {
        each.level = rise > 0 ? Math.min(1, each.level + dt / rise) : 1;
        if (spec.pop && each.level === 1) each.held = false;
      } else {
        each.level = Math.max(0, each.level - dt / fall);
      }
      if (each.level === 0) playing.delete(note);
      else if (!specs[spec.key]) continue;
      else if ('set' in spec) set[spec.key] = spec.set;
      else {
        const shape = each.level * each.level * (3 - 2 * each.level);
        add[spec.key] = (add[spec.key] ?? 0) + spec.amount * each.amount * shape * (calm ? CALM_PLAY.amount : 1);
      }
    }
    visualizer.playOnTop(playing.size ? { add, set, specs } : null);
  }

  function letGo() {
    playing.clear();
    visualizer.playOnTop(null);
    visualizer.playSpin = 0;
    shift = false;
  }

  // ---- Messages ----

  function fromButtons(status, number, value) {
    if (status === 0x90) {
      const pad = (number >= PADS_TOP && number < PADS_TOP + BANK) || (number >= PADS_BOTTOM && number < PADS_BOTTOM + BANK);
      if (pad && value > 0) pressPad(number);
      return pad;
    }
    if (status === 0x80) return true;
    if ((status & 0xf0) !== 0xb0) return false;
    if (status === 0xbf && number >= KNOB_1 && number < KNOB_1 + BANK) {
      turnKnob(number - KNOB_1, value);
      return true;
    }
    if (number === BUTTON.shift) {
      shift = value > 0;
      return true;
    }
    if (number === BUTTON.padMode) {
      // Back from another pad mode: the lights have to be sent again.
      lit = new Map();
      paint();
      return true;
    }
    if (value === 0) return true;
    // With Shift the keyboard sends these two on channel 16.
    const back = shift || status === 0xbf;
    if (number === BUTTON.more) turnPage(back ? -1 : 1);
    else if (number === BUTTON.down) moveBank(back ? -1 : 1);
    else if (number === BUTTON.left) actions.prevPreset();
    else if (number === BUTTON.right) actions.nextPreset();
    else if (number === BUTTON.play) actions.playPause();
    return true;
  }

  function fromKeys(status, first, second) {
    const command = status & 0xf0;
    // Channel 10 is the pads in Drum mode: those stay free for the list in MIDI controller setup.
    if ((status & 0x0f) === 9) return false;
    if (command === 0x90 && second > 0) {
      pressKey(first, second);
      return true;
    }
    if (command === 0x80 || command === 0x90) {
      const key = playing.get(first);
      if (key && !key.spec.pop) key.held = false;
      return true;
    }
    if (command === 0xe0) {
      const bend = (first + second * 128 - 8192) / 8192;
      const reach = Math.max(0, Math.abs(bend) - 0.03) / 0.97;
      visualizer.playSpin = Math.sign(bend) * reach ** 1.5 * BEND_SPIN * (visualizer.calm ? CALM_PLAY.spin : 1);
      return true;
    }
    if (command === 0xb0 && first === 1) {
      settings.setFromMidi('uSpeed', second / 127, { stay: true });
      return true;
    }
    return false;
  }

  /** Returns true when the layout used the message. */
  function handle(name, data) {
    if (!output || !isLaunchkey(name) || settings.midiLearn) return false;
    const [status, first, second = 0] = data;
    return isDawPort(name) ? fromButtons(status, first, second) : fromKeys(status, first, second);
  }

  /** Call when MIDI starts, when something is plugged in or out, and when the layout is switched. */
  function connect(access) {
    const found = access && settings.midiMap.launchkey !== false
      ? [...access.outputs.values()].find((each) => isDawPort(each.name) && each.state !== 'disconnected') ?? null
      : null;
    if (found === output) return;
    disconnect();
    if (!found) return;
    output = found;
    lit = new Map();
    send(DAW_ON);
    page = 0;
    paint();
    lightsTimer = setInterval(paint, LIGHTS_MS);
  }

  function disconnect() {
    if (!output) return;
    clearInterval(lightsTimer);
    send(DAW_OFF);
    output = null;
    marked.forEach((el) => el.classList.remove('midi-bank'));
    marked = [];
    letGo();
  }

  return {
    handle,
    connect,
    disconnect,
    update,
    get connected() {
      return Boolean(output);
    },
  };
}
