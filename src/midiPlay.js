// What the ready-made MIDI layouts (src/launchkey.js, src/minilogue.js) share: reading and moving the
// menu's sliders from a knob, and playing keys on top of the picture without changing the menu.
import { CALM_PLAY } from './calmMode.js';
import { getSpecMap } from './uniformMap.js';

const clamp01 = (value) => Math.max(0, Math.min(1, value));

/** Radians a second with a pitch strip or joystick all the way to one end. */
const BEND_SPIN = 2.5;

// ---- Knobs ----

/** What a knob needs to know about one mixer fader. */
export const faderControl = (fader) => ({
  el: fader.el, name: fader.name, value: fader.get, text: fader.get,
  get: () => fader.get() / 100, set: (t) => fader.set(Math.round(t * 100)), finish: fader.finish,
});

/** The things a knob can move in one section, in the order they are on screen. */
export function sectionControls(settings, folder) {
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
      found.push(...settings.mixerFaders.items().map(faderControl));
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

/** One menu row as a knob sees it: `get` and `set` go from 0 to 1. null: a knob can't move it. */
export function knobControl(controller) {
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
      put,
      text: () => controller._names[at()],
      get: () => (at() + 0.5) / choices.length,
      set: (t) => put(choices[Math.min(choices.length - 1, Math.floor(t * choices.length))]),
    };
  }
  if (controller.domElement.classList.contains('boolean')) {
    return {
      ...base,
      put,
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
    put,
    text: () => Number(Number(controller.getValue()).toFixed(2)),
    get: () => clamp01((controller.getValue() - min) / (max - min)),
    set: (t) => put(Number(Math.min(max, min + Math.round((t * (max - min)) / step) * step).toFixed(4))),
  };
}

/** What is remembered about one knob on the controller: where it stands (0–127) and what it moved last. */
export const createKnob = () => ({ at: null, t: 0, el: null, value: null, timer: 0 });

/**
 * A knob rarely stands where the slider it moves is: a section, a preset or the mouse moved that one.
 * It moves the slider on from where that is, faster or slower so both reach the end together:
 * nothing jumps, and every turn does something.
 */
export function turnKnob(settings, knob, control, at, folder) {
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

// ---- Keys, strips and joysticks ----

/** How fast the picture turns for a pitch bend message. The middle of the strip is still. */
export function bendSpin(low, high, calm) {
  const bend = (low + high * 128 - 8192) / 8192;
  const reach = Math.max(0, Math.abs(bend) - 0.03) / 0.97;
  return Math.sign(bend) * reach ** 1.5 * BEND_SPIN * (calm ? CALM_PLAY.spin : 1);
}

/**
 * Everything held at this moment, on any controller. It is added to what the picture gets and never
 * changes the menu. A spec is `{ key, amount, rise, fall }` in slider steps and seconds, and also:
 *   set     go to this value instead of adding `amount`
 *   pop     let go by itself at the top
 *   sudden  Calm leaves it out
 *   loudest of several at once only the strongest counts (chords), instead of all of them together
 */
export function createMidiPlayer({ settings, visualizer }) {
  const playing = new Map(); // id -> { spec, amount, level, goal }

  return {
    /** Hold something. `goal` is how far it goes, 0–1 (a joystick can stand halfway). */
    hold(id, spec, { amount = 1, goal = 1, again = true } = {}) {
      const now = playing.get(id);
      if (now && !again) now.goal = goal;
      else playing.set(id, { spec, amount, level: 0, goal });
    },

    release(id) {
      const now = playing.get(id);
      if (now && !now.spec.pop) now.goal = 0;
    },

    /** Drop everything one controller holds. Its ids start with `owner`. */
    clear(owner) {
      for (const id of playing.keys()) if (id.startsWith(owner)) playing.delete(id);
      if (!playing.size) visualizer.playOnTop(null);
    },

    /** Every frame: move held and released keys on, and hand what they add to the picture. */
    update(dt) {
      if (!playing.size) return;
      const calm = visualizer.calm;
      const specs = getSpecMap(settings.state.shader);
      const add = {};
      const loudest = {};
      const set = {};
      for (const [id, each] of playing) {
        const { spec } = each;
        if (calm && spec.sudden) {
          playing.delete(id);
          continue;
        }
        const rise = calm ? Math.max(spec.rise, CALM_PLAY.seconds) : spec.rise;
        const fall = calm ? Math.max(spec.fall, CALM_PLAY.seconds) : spec.fall;
        if (each.level < each.goal) {
          each.level = rise > 0 ? Math.min(each.goal, each.level + dt / rise) : each.goal;
          if (spec.pop && each.level === each.goal) each.goal = 0;
        } else {
          each.level = Math.max(each.goal, each.level - dt / fall);
        }
        if (each.level === 0 && each.goal === 0) playing.delete(id);
        else if (!specs[spec.key]) continue;
        else if ('set' in spec) set[spec.key] = spec.set;
        else {
          const shape = each.level * each.level * (3 - 2 * each.level);
          const adds = spec.amount * each.amount * shape * (calm ? CALM_PLAY.amount : 1);
          if (!spec.loudest) add[spec.key] = (add[spec.key] ?? 0) + adds;
          else if (Math.abs(adds) > Math.abs(loudest[spec.key] ?? 0)) loudest[spec.key] = adds;
        }
      }
      for (const [key, adds] of Object.entries(loudest)) add[key] = (add[key] ?? 0) + adds;
      visualizer.playOnTop(playing.size ? { add, set, specs } : null);
    },
  };
}
