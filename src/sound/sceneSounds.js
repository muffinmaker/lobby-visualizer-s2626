// What happens in some visuals by itself, and how that sounds: a tower that rises, a jellyfish that comes up,
// and the endless zoom. src/sound/pictureNow.js tells what is on the screen; ownSound.js notices what is new.

import { noteToFreq, safeStep } from './notes.js';

const note = (index) => noteToFreq(safeStep(index));

/**
 * A building of the City starts to rise, or to sink (src/cityGrowth.js). voice: 0 the big towers at the back,
 * 1 the middle row, 2 the slim ones in front: low, middle and high notes that climb while it comes up.
 */
export function tower(kit, { voice, up, seconds, pan = 0, calm }) {
  const at = kit.ctx.currentTime + 0.02;
  const base = [17, 26, 34][voice];
  const long = Math.min(6, Math.max(2, seconds));
  if (!up) {
    [2, 0].forEach((add, i) => kit.glass({ at: at + i * 0.7, freq: note(base + add), length: 1.8, level: 0.022 - 0.006 * i, pan, light: 0.2, echo: 1 }));
    return;
  }
  const steps = [0, 2, 3, 5];
  steps.forEach((add, i) => {
    const about = { at: at + (i / steps.length) * long * 0.75, freq: note(base + add), pan: pan * (1 - i * 0.15), light: 0.25 + 0.12 * i, echo: 0.9 };
    if (voice === 0) kit.organ({ ...about, length: long * 0.45, level: 0.05 });
    else if (voice === 1) kit.reed({ ...about, length: long * 0.25, attack: 0.3, level: 0.024 });
    else kit.glass({ ...about, length: long * 0.3, level: 0.032 });
  });
  if (voice === 0 && !calm) kit.boom({ at, level: 0.05, pan, freq: 55, dull: 180, length: 1.6, echo: 0.8 }); // the ground gives way
}

/** Another jellyfish comes up from below. size 0-1: the big ones sing low and long, the small ones high and short. */
export function swimIn(kit, { size, pan = 0 }) {
  const at = kit.ctx.currentTime + 0.02;
  const { random } = kit;
  const from = 23 + Math.round((1 - size) * 10);
  const long = 1.2 + 1.8 * size;
  kit.sing({ at, freq: note(from), length: long, level: 0.055, vowel: 'uo', singers: 1, slide: 260, pan, echo: 1.2 });
  kit.sing({ at: at + long * 0.75, freq: note(from + 2), length: long * 0.8, level: 0.035, vowel: 'ou', singers: 1, slide: -160, pan: pan * 0.7, echo: 1.2 });
  for (let i = 0; i < 4; i += 1) kit.drop({ at: at + 0.3 + i * 0.16 + random() * 0.1, freq: note(30 + i + Math.round((1 - size) * 5)), level: 0.016, pan: pan + (random() - 0.5) * 0.3, big: 0.3, echo: 0.8 });
}

/** Three notes for each 3D shape that can melt (Wrap onto): the plain donut is wide and calm, the knot is close together. */
const SHAPE_NOTES = { 6: [20, 24, 27], 9: [21, 25, 26], 14: [22, 24, 29], 10: [21, 23, 28], 12: [20, 25, 27], 11: [19, 23, 26], 13: [22, 26, 30] };
const MELTS = 16; // seconds, as long as FLOW_SECONDS in src/Visualizer.js

/**
 * One 3D shape melts into the next (Flow into the next): the three notes of the old one bend into those of the
 * new one, as slowly as the shape does. Returns a function that ends it early, for when the picture stops doing it.
 */
export function melt(kit, { from, to }) {
  if (!kit.free) return () => {};
  const at = kit.ctx.currentTime + 0.05;
  const [old, next] = [SHAPE_NOTES[from] ?? SHAPE_NOTES[6], SHAPE_NOTES[to] ?? SHAPE_NOTES[6]];
  const bends = old.map((_, i) => Float32Array.from({ length: 65 }, (__, k) => {
    const x = k / 64;
    return note(old[i]) * (note(next[i]) / note(old[i])) ** (x * x * (3 - 2 * x));
  }));
  const inputs = bends.map((bend, i) => {
    const { input, nodes } = kit.spot((i - 1) * 0.5, 1);
    const tones = [[1, 1], [2.003, 0.22]].map(([times, loud]) => {
      const osc = kit.tone('sine', bend[0] * times, at);
      osc.frequency.setValueCurveAtTime(bend.map((freq) => freq * times), at + 0.01, MELTS - 1);
      const part = kit.gain(loud);
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    input.gain.setValueAtTime(0, at);
    input.gain.linearRampToValueAtTime([0.05, 0.04, 0.03][i], at + MELTS * (0.4 + 0.08 * i));
    input.gain.linearRampToValueAtTime(0, at + MELTS + 2);
    kit.run(tones, nodes, at, at + MELTS + 2.1);
    return input;
  });
  return () => {
    const now = kit.ctx.currentTime;
    for (const { gain } of inputs) {
      const { value } = gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(value, now);
      gain.setTargetAtTime(0, now, 0.4);
    }
  };
}

const NOTES = 5; // in an octave (SAFE in notes.js)
const EVERY = 0.5; // seconds: on a fast zoom some steps are left out, so it never becomes a run
const AHEAD = 0.3;

/**
 * The endless zoom (src/endlessZoom.js) sounds like stairs that go down for ever, or up when it rises out.
 * Each step is the same note in six octaves at once, the middle ones loudest. One comes in very softly at
 * one end while another dies out at the other, so it always goes down and never gets any lower. Twice as
 * near is one octave: it keeps time with the picture.
 */
export class Stairs {
  constructor(kit) {
    this.kit = kit;
    this.at = 0; // which step it is on, with the way to the next one behind the point
    this.played = 0;
    this.last = -9;
    this.time = null;
  }

  /** deep: { pace: doublings a second, below 0 when it rises out; twist: turns in one doubling }, or null. */
  update(deep, now) {
    const passed = this.time === null ? 0 : Math.min(0.5, now - this.time);
    this.time = now;
    const pace = (deep?.pace ?? 0) * -NOTES;
    if (Math.abs(pace) < 0.02) return;
    this.at += pace * passed;
    const next = pace > 0 ? Math.floor(this.at) + 1 : Math.ceil(this.at) - 1;
    const wait = (next - this.at) / pace;
    if (next === this.played || wait > AHEAD) return;
    this.played = next;
    const when = now + wait;
    if (when - this.last < EVERY) return;
    this.last = when;
    this.step(next, when, Math.min(4, 2.4 / Math.abs(pace) + 0.8), 0.6 * Math.sin((next / NOTES) * (deep.twist ?? 0) * 2 * Math.PI));
  }

  step(number, at, length, pan) {
    const { kit } = this;
    if (!kit.free) return;
    const place = ((number % NOTES) + NOTES) % NOTES;
    const { input, nodes } = kit.spot(pan, 0.9);
    const tones = [2, 3, 4, 5, 6, 7].map((octave) => {
      const osc = kit.tone('sine', note(octave * NOTES + place), at);
      const part = kit.gain(Math.exp(-(((octave + place / NOTES - 5.1) / 1.35) ** 2)));
      osc.connect(part).connect(input);
      nodes.push(part);
      return osc;
    });
    input.gain.setValueAtTime(0, at);
    input.gain.linearRampToValueAtTime(0.045, at + Math.min(0.25, length * 0.2));
    input.gain.setTargetAtTime(0, at + length * 0.35, length * 0.2);
    kit.run(tones, nodes, at, at + length * 1.6);
  }
}
