// Ready-made layout for the Novation Launchkey Mini MK3.
//
// The keyboard has two MIDI ports. Keys and the two touch strips arrive on the "MIDI" port. Pads,
// knobs and buttons arrive on the "DAW" port, but only after we switch the keyboard to its DAW mode,
// which also lets us color the pads. Octave, Transpose, Arp and Fixed Chord are handled inside the
// keyboard and are never sent. (Novation, Launchkey MK3 Programmer's Reference Guide.)
import { bendSpin, createKnob, sectionControls, turnKnob } from './midiPlay.js';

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

export function createLaunchkey({ settings, visualizer, player, actions }) {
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
  const knobs = Array.from({ length: BANK }, createKnob);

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

  /** A knob keeps its place when the section changes, so it moves the new slider on from where that is. */
  function turn(index, at) {
    const { folder, row } = current();
    if (row[index]) {
      turnKnob(settings, knobs[index], row[index], at, folder);
      return;
    }
    settings.showMidiChange(`Knob ${index + 1}: nothing here in ${folder._title}`);
    knobs[index].at = at;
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
    else if (spec) player.hold(`launchkey ${note}`, spec, { amount: 0.45 + 0.55 * (velocity / 127) });
  }

  function letGo() {
    player.clear('launchkey');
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
      turn(number - KNOB_1, value);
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
      player.release(`launchkey ${first}`);
      return true;
    }
    if (command === 0xe0) {
      visualizer.playSpin = bendSpin(first, second, visualizer.calm);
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
    get connected() {
      return Boolean(output);
    },
  };
}
