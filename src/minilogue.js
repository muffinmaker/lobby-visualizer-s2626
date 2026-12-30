// Ready-made layout for the Korg minilogue xd (and the xd module).
//
// The synth goes on playing its own sound. Each knob and switch on its panel always sends the same
// controller number (Korg, minilogue xd MIDI Implementation 1.01), so every one has one fixed job,
// picked to be close to what it does to the sound: the mixer mixes layers, LFO rate is speed.
//
// Keys, joystick and knobs come in on the port "minilogue xd KBD/KNOB". Its other port, "MIDI IN", is
// whatever is plugged into the back of the synth; that stays free for the lists in the menu.
import { defaultMidiMap } from './midiInput.js';
import { bendSpin, createKnob, faderControl, knobControl, sectionControls, turnKnob } from './midiPlay.js';

/**
 * Messages that say nothing by themselves: bank select, the fine part of the next knob message (63,
 * sent before every knob), a second copy of Voice mode depth, and the synth's own edit menu.
 */
const HELPERS = new Set([0, 6, 32, 59, 63, 98, 99]);
const HOLD_PEDAL = 64;
const JOYSTICK_UP = 1;
const JOYSTICK_DOWN = 2;

/** Controller number -> the setting it moves. */
export const XD_KNOBS = {
  5: 'uViewSway', // Portamento
  27: 'uFxTile', // Voice mode depth
  103: 'uPalette', // Multi engine type
  43: 'uBrightness', // Cutoff
  44: 'uBloom', // Resonance
  16: 'uSaturation', // Amp EG attack, decay, sustain, release
  17: 'uGlobalHue',
  18: 'uContrast',
  19: 'uVignette',
  20: 'uViewZoom', // EG attack, decay, int
  21: 'uFx3dTiltX',
  22: 'uFx3dTiltY',
  24: 'uSpeed', // LFO rate, int
  26: 'uFxWarp',
  28: 'uViewSpin', // Mod effect time, depth
  29: 'uChroma',
  105: 'uViewOrbit', // Delay time, depth, dry/wet
  106: 'uFxFisheye',
  107: 'uFxPixelate',
  108: 'uFxSnow', // Reverb time, depth, dry/wet
  109: 'uFxBokeh',
  110: 'uFxGlow',
};

/** The oscillator knobs, in the order of the panel: the first sliders of the visual itself. */
export const XD_VISUAL_KNOBS = [34, 36, 35, 37, 41, 54, 104];

/** The mixer: VCO 1, VCO 2, Multi. The main visual, layer 1, layer 2. */
export const XD_MIXER = [39, 40, 33];

/** Switches: the values of the setting for each position, in the order the synth counts them. */
export const XD_SWITCHES = {
  48: ['uFxMirror', [0, 1, 3, 4]], // VCO 1 octave: off, left-right, four ways, kaleidoscope
  50: ['uFx3dBuild', [0, 1, 2]], // VCO 1 wave: off, blocks, thick shapes
  49: ['uSurfTexture', [0, 1, 4, 5]], // VCO 2 octave: smooth, stone, leather, wood
  51: ['uFxRetroColors', [0, 1, 4]], // VCO 2 wave: off, Game Boy, sepia photo
  53: ['uPosterize', [0, 40, 80]], // Multi engine
  84: ['uFxHalftone', [0, 50, 100]], // Drive
  83: ['uFxEdges', [0, 50, 100]], // Keytrack
  23: ['uFx3dShape', [0, 1, 3]], // EG target: flat, globe, tunnel
  57: ['uMousePath', [0, 1, 2]], // LFO wave: off, circle, figure eight
  58: ['uViewRippleAuto', [0, 2, 1]], // LFO mode: off, rain, on the beat (BPM)
  56: ['uFx3dCloth', [0, 40, 80]], // LFO target
};
const PERFORMANCE_SWITCH = 80; // Sync
const INVERT_SWITCH = 81; // Ring

/** Keys are music here, so they play along gently and never change the look: low, middle, high. */
const NOTES = [
  { below: 48, spec: { key: 'uViewZoom', amount: 9, rise: 0.12, fall: 0.7, loudest: true } },
  { below: 72, spec: { key: 'uBloom', amount: 35, rise: 0.12, fall: 0.7, loudest: true } },
  { below: 128, spec: { key: 'uFxSparkle', amount: 70, rise: 0.12, fall: 1.2, loudest: true } },
];
const STICK_UP = { key: 'uViewZoom', amount: 35, rise: 0.25, fall: 0.5 };
const STICK_DOWN = { key: 'uFx3dRelief', amount: 100, rise: 0.25, fall: 0.5 };

const isMinilogue = (name) => /minilogue ?xd|^kbd\/knob$/i.test(name ?? '') && !/midi in\b/i.test(name);

export function createMinilogue({ settings, visualizer, player, actions }) {
  let connected = false;
  let program = null;
  let bank = 0;
  const knobs = new Map(); // controller number -> what we know about that knob

  /** Someone gave this knob or key another job in MIDI controller setup: that goes first. */
  function hasOwnRow(kind, number) {
    const job = (row) => row.target ?? row.action;
    const row = settings.midiMap[kind].find((each) => each[kind === 'cc' ? 'cc' : 'note'] === number);
    if (!row) return false;
    return !defaultMidiMap()[kind].some((each) => (each.cc ?? each.note) === number && job(each) === job(row));
  }

  /** What a knob moves now: { control, folder }, or { missing } with the reason there is nothing. */
  function jobOf(cc) {
    const own = XD_VISUAL_KNOBS.indexOf(cc);
    if (own >= 0) {
      const folder = settings.shaderFolder;
      const control = folder && sectionControls(settings, folder)[own];
      return control ? { control, folder } : { missing: 'This visual has no slider for this knob' };
    }
    const channel = XD_MIXER.indexOf(cc);
    if (channel >= 0) {
      const faders = () => settings.mixerFaders?.items() ?? [];
      // Turning up layer 1 adds it when there is none, as the DJ mixer's fader does.
      if (channel === 1 && !faders()[1]) settings.setFirstLayer({ on: false, mix: 0 });
      const fader = faders()[channel];
      return fader
        ? { control: faderControl(fader), folder: settings.overlayFolder }
        : { missing: `Layer ${channel}: add it in Layers first` };
    }
    const key = XD_KNOBS[cc];
    if (!key) return { missing: 'Nothing on this knob' };
    const controller = settings.uniformControllers.get(key);
    const control = controller && knobControl(controller);
    return control ? { control, folder: controller.parent } : { missing: settings.midiTargetLabel(key) };
  }

  function turn(cc, at) {
    if (!knobs.has(cc)) knobs.set(cc, { ...createKnob(), heard: 0 });
    const knob = knobs.get(cc);
    const now = window.performance.now();
    // Time and Depth are shared by three effects, so a knob can come back from somewhere else.
    if (now - knob.heard > 500 && Math.abs(at - (knob.at ?? at)) > 8) knob.at = null;
    knob.heard = now;
    const { control, folder, missing } = jobOf(cc);
    if (control) {
      turnKnob(settings, knob, control, at, folder);
      return;
    }
    settings.showMidiChange(missing);
    knob.at = at;
  }

  function flip(cc, value) {
    const [key, positions] = XD_SWITCHES[cc];
    const controller = settings.uniformControllers.get(key);
    const control = controller && knobControl(controller);
    if (!control) {
      settings.showMidiChange(settings.midiTargetLabel(key));
      return;
    }
    control.put(positions[Math.round((value / 127) * (positions.length - 1))]);
    control.finish();
    settings.showMidiChange(`${control.name()}: ${control.text()}`, control.el, controller.parent);
  }

  function fromPanel(cc, value) {
    if (cc === HOLD_PEDAL) return true;
    if (cc === JOYSTICK_UP || cc === JOYSTICK_DOWN) {
      player.hold(`minilogue stick ${cc}`, cc === JOYSTICK_UP ? STICK_UP : STICK_DOWN, { goal: value / 127, again: false });
      return true;
    }
    if (hasOwnRow('cc', cc)) return false;
    if (cc === PERFORMANCE_SWITCH) actions.performance(value >= 64);
    else if (cc === INVERT_SWITCH) actions.invert(value >= 64);
    else if (XD_SWITCHES[cc]) flip(cc, value);
    else turn(cc, value);
    return true;
  }

  function playNote(note, velocity) {
    const { spec } = NOTES.find(({ below }) => note < below);
    player.hold(`minilogue ${note}`, spec, { amount: 0.4 + 0.6 * (velocity / 127) });
  }

  /** The Program/Value knob picks another sound: the next or previous preset goes with it. */
  function pickProgram(number) {
    const picked = bank * 100 + number;
    if (picked === program) return;
    if (program !== null && picked < program) actions.prevPreset();
    else actions.nextPreset();
    program = picked;
  }

  /** Returns true when the layout used the message. */
  function handle(name, data) {
    if (!isMinilogue(name)) return false;
    const [status, first, second = 0] = data;
    const command = status & 0xf0;
    // Also with the layout off and while a row is learning: it would learn the helper, not the knob.
    if (command === 0xb0 && HELPERS.has(first)) {
      if (first === 32) bank = second;
      return true;
    }
    if (!connected || settings.midiLearn) return false;
    if (command === 0xb0) return fromPanel(first, second);
    if (command === 0x90 || command === 0x80) {
      if (hasOwnRow('notes', first)) return false;
      if (command === 0x90 && second > 0) playNote(first, second);
      else player.release(`minilogue ${first}`);
    } else if (command === 0xe0) visualizer.playSpin = bendSpin(first, second, visualizer.calm);
    else if (command === 0xc0) pickProgram(first);
    return true;
  }

  /** Call when MIDI starts, when something is plugged in or out, and when the layout is switched. */
  function connect(access) {
    const found = access && settings.midiMap.minilogue !== false
      && [...access.inputs.values()].some((each) => isMinilogue(each.name) && each.state !== 'disconnected');
    if (connected && !found) disconnect();
    connected = Boolean(found);
  }

  function disconnect() {
    if (!connected) return;
    connected = false;
    program = null;
    knobs.clear();
    player.clear('minilogue');
    visualizer.playSpin = 0;
  }

  return { handle, connect, disconnect };
}
