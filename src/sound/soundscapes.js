// The soundscape that belongs to each visual, and the little composer that plays it.
//
// Nothing is a recording or a loop. The composer picks the next chord, sings or strikes short tunes,
// remembers them, and brings them back changed. Three things make it grow:
// - time: a visual starts with one deep note. In the first minutes chords, tunes and singing join in,
//   and after that it swells and calms down again, never twice the same.
// - people: every click makes it livelier for a while.
// - memory: what people play by clicking is remembered, and comes back in the tunes.

import { CALM_SOUND } from '../calmMode.js';
import { HOMES, nextChord, noteToFreq, safeIndex, safeStep } from './notes.js';

/**
 * One recipe for each visual (a visual without one gets PLAIN):
 * home     the home note, which sets the mood (src/sound/notes.js)
 * roads    the chords it may go to from there, as note names
 * chord    seconds per chord
 * pad      what holds the chords: pad, glass or sing
 * tune     what plays the tunes and answers clicks: bell, harp, wood, glass, drop or sing
 * light    0 dark to 1 bright
 * busy     how often tunes come, 1 is normal
 * air      the sounds of the place that are always there (AIRS), each with its loudness
 * now      sounds that come by now and then: { what, every: [seconds, seconds] } (SOUNDS_BY)
 * beat     a quiet steady pattern, for the visuals that run like a machine or a dance
 */
const PLAIN = { mood: 'Open sky', home: 'C', roads: ['C', 'A', 'F', 'G'], chord: 14, pad: 'pad', tune: 'bell', light: 0.5, busy: 1, air: {} };

export const SOUNDSCAPES = {
  // Lines & threads
  spocks: { mood: 'Slow spirals', home: 'A', roads: ['A', 'F', 'C', 'G'], pad: 'pad', tune: 'harp', light: 0.5, air: { space: 0.4 } },
  spiro: { mood: 'Music box', home: 'C', roads: ['C', 'F', 'A', 'G'], chord: 12, pad: 'glass', tune: 'bell', light: 0.65, busy: 1.3, air: {} },
  knot: { mood: 'Endless knot', home: 'D', roads: ['D', 'A', 'C', 'G'], pad: 'pad', tune: 'harp', light: 0.45, air: { space: 0.3 } },
  lace: { mood: 'Fine threads', home: 'F', roads: ['F', 'C', 'A', 'G'], pad: 'glass', tune: 'harp', light: 0.7, busy: 1.2, air: {} },
  ribbons: { mood: 'Silk in the wind', home: 'F', roads: ['F', 'G', 'A', 'C'], pad: 'sing', tune: 'harp', light: 0.6, air: { wind: 0.35 } },
  starspin: { mood: 'Star dance', home: 'G', roads: ['G', 'F', 'C', 'D'], chord: 10, pad: 'pad', tune: 'bell', light: 0.7, busy: 1.4, air: { space: 0.35 }, now: [{ what: 'star', every: [14, 40] }] },
  flow: { mood: 'Slow current', home: 'D', roads: ['D', 'G', 'A', 'C'], chord: 16, pad: 'pad', tune: 'wood', light: 0.45, air: { wind: 0.4 }, now: [{ what: 'gust', every: [12, 30] }] },
  // Patterns
  kaleido: { mood: 'Glass garden', home: 'C', roads: ['C', 'A', 'F', 'D'], chord: 11, pad: 'glass', tune: 'bell', light: 0.8, busy: 1.4, air: {}, now: [{ what: 'glint', every: [6, 16] }] },
  mandala: { mood: 'Temple', home: 'D', roads: ['D', 'C', 'D', 'A'], chord: 20, pad: 'sing', tune: 'bell', light: 0.35, busy: 0.7, air: {}, now: [{ what: 'gong', every: [28, 60] }] },
  layers: { mood: 'Rings on water', home: 'A', roads: ['A', 'C', 'F', 'G'], pad: 'glass', tune: 'drop', light: 0.5, air: { stream: 0.25 } },
  fractals: { mood: 'Endless stairs', home: 'E', roads: ['E', 'A', 'C', 'F'], chord: 18, pad: 'pad', tune: 'bell', light: 0.4, air: { space: 0.4 }, now: [{ what: 'climb', every: [20, 45] }] },
  illusions: { mood: 'Strange clock', home: 'E', roads: ['E', 'F', 'E', 'A'], chord: 12, pad: 'glass', tune: 'wood', light: 0.4, air: {}, beat: { bpm: 60, wood: '1...1...1...1.2.', level: 0.35 } },
  // Places to travel through
  wormhole: { mood: 'Between the stars', home: 'A', roads: ['A', 'F', 'D', 'C'], chord: 18, pad: 'pad', tune: 'glass', light: 0.35, busy: 0.7, air: { space: 0.9 }, now: [{ what: 'pass', every: [9, 24] }] },
  tunnel: { mood: 'Night drive', home: 'A', roads: ['A', 'F', 'C', 'G'], chord: 9.6, pad: 'pad', tune: 'bell', light: 0.5, air: { machine: 0.4 }, now: [{ what: 'pass', every: [7, 18] }], beat: { bpm: 100, thump: '1.......1.......', tick: '..1...1...1...12', level: 0.45 } },
  mirrors: { mood: 'Hall of mirrors', home: 'F', roads: ['F', 'E', 'A', 'C'], chord: 17, pad: 'glass', tune: 'glass', light: 0.6, busy: 0.8, air: {}, now: [{ what: 'glint', every: [8, 20] }] },
  blocks: { mood: 'Moving stone', home: 'D', roads: ['D', 'F', 'C', 'A'], chord: 9.6, pad: 'pad', tune: 'wood', light: 0.4, busy: 1.2, air: { machine: 0.35 }, beat: { bpm: 75, thump: '1.....1...1.....', wood: '..1..1....1..1.2', level: 0.55 } },
  cave: { mood: 'Under the mountain', home: 'E', roads: ['E', 'C', 'A', 'D'], chord: 22, pad: 'sing', tune: 'drop', light: 0.25, busy: 0.7, air: { cave: 0.9 }, now: [{ what: 'drip', every: [2, 9] }] },
  // Nature & scenes
  aurora: { mood: 'Northern night', home: 'F', roads: ['F', 'C', 'G', 'A'], chord: 20, pad: 'sing', tune: 'glass', light: 0.55, busy: 0.6, air: { wind: 0.55 }, now: [{ what: 'star', every: [18, 50] }] },
  fireworks: { mood: 'Festival night', home: 'G', roads: ['G', 'C', 'F', 'D'], chord: 12, pad: 'pad', tune: 'bell', light: 0.65, busy: 1.1, air: { crickets: 0.4 }, now: [{ what: 'farBurst', every: [5, 16] }] },
  particles: { mood: 'Dust in the light', home: 'D', roads: ['D', 'A', 'F', 'C'], pad: 'glass', tune: 'wood', light: 0.6, busy: 1.4, air: { embers: 0.25 }, now: [{ what: 'gust', every: [12, 30] }] },
  rain: { mood: 'Warm inside', home: 'A', roads: ['A', 'F', 'C', 'E'], chord: 16, pad: 'pad', tune: 'harp', light: 0.4, busy: 0.8, air: { rain: 0.9 }, now: [{ what: 'drip', every: [3, 10] }] },
  jelly: { mood: 'Under the sea', home: 'F', roads: ['F', 'A', 'C', 'D'], chord: 19, pad: 'sing', tune: 'glass', light: 0.35, busy: 0.8, air: { deepSea: 0.8 }, now: [{ what: 'bubbles', every: [5, 16] }, { what: 'whale', every: [35, 80] }] },
  // Scenery to put on top
  landscape: { mood: 'Morning hills', home: 'C', roads: ['C', 'G', 'F', 'A'], chord: 18, pad: 'pad', tune: 'harp', light: 0.6, busy: 0.8, air: { wind: 0.5 }, now: [{ what: 'bird', every: [7, 22] }] },
  city: { mood: 'City at night', home: 'D', roads: ['D', 'G', 'C', 'A'], chord: 13, pad: 'pad', tune: 'bell', light: 0.45, air: { city: 0.8 }, now: [{ what: 'pass', every: [8, 22] }] },
  water: { mood: 'By the lake', home: 'C', roads: ['C', 'F', 'A', 'G'], chord: 18, pad: 'pad', tune: 'harp', light: 0.5, busy: 0.8, air: { sea: 0.8 }, now: [{ what: 'bird', every: [16, 45] }] },
  // Liquid & living
  metaballs: { mood: 'Lava lamp', home: 'C', roads: ['C', 'D', 'F', 'A'], chord: 13, pad: 'pad', tune: 'drop', light: 0.4, busy: 1.2, air: {}, now: [{ what: 'bloop', every: [4, 12] }] },
  marble: { mood: 'Ink in water', home: 'D', roads: ['D', 'F', 'A', 'G'], chord: 17, pad: 'glass', tune: 'harp', light: 0.5, air: { stream: 0.45 } },
  reaction: { mood: 'Growing coral', home: 'F', roads: ['F', 'D', 'C', 'A'], chord: 18, pad: 'glass', tune: 'wood', light: 0.45, air: { deepSea: 0.4 }, now: [{ what: 'climb', every: [18, 40] }] },
  life: { mood: 'Tiny city', home: 'C', roads: ['C', 'D', 'G', 'A'], chord: 11, pad: 'pad', tune: 'wood', light: 0.6, busy: 1.8, air: {}, now: [{ what: 'chatter', every: [4, 11] }] },
  cyclic: { mood: 'Color waves', home: 'G', roads: ['G', 'A', 'C', 'F'], chord: 10, pad: 'pad', tune: 'bell', light: 0.65, busy: 1.4, air: {}, now: [{ what: 'climb', every: [10, 24] }] },
  // Objects & crystals
  orb: { mood: 'Lonely planet', home: 'A', roads: ['A', 'E', 'F', 'C'], chord: 20, pad: 'pad', tune: 'glass', light: 0.4, busy: 0.8, air: { space: 0.7 }, now: [{ what: 'star', every: [20, 50] }] },
  gears: { mood: 'Clockmaker', home: 'D', roads: ['D', 'A', 'G', 'C'], chord: 9.6, pad: 'pad', tune: 'bell', light: 0.5, busy: 1.2, air: { machine: 0.5 }, beat: { bpm: 75, tick: '1.2.1.2.1.2.1.2.', wood: '1.......1.....1.', level: 0.6 } },
  frost: { mood: 'First ice', home: 'E', roads: ['E', 'A', 'C', 'G'], chord: 18, pad: 'glass', tune: 'bell', light: 0.85, busy: 0.8, air: { wind: 0.3 }, now: [{ what: 'glint', every: [6, 18] }] },
  gem: { mood: 'Inside a crystal', home: 'F', roads: ['F', 'G', 'A', 'C'], chord: 17, pad: 'glass', tune: 'bell', light: 0.8, air: {}, now: [{ what: 'glint', every: [5, 14] }] },
  // Music
  spectrum: { mood: 'Quiet club', home: 'A', roads: ['A', 'F', 'G', 'C'], chord: 9.6, pad: 'pad', tune: 'harp', light: 0.55, busy: 1.4, air: {}, beat: { bpm: 100, thump: '1...1...1...1...', tick: '..1...1...1...1.', wood: '...1..1....1..1.', level: 0.6 } },
};

export const recipeFor = (visual) => ({ ...PLAIN, ...SOUNDSCAPES[visual] });

/** For the menu: the moods to pick from, next to following the visual. */
export const MOOD_CHOICES = {
  'Match the visual': 'match',
  ...Object.fromEntries(Object.entries(SOUNDSCAPES).map(([id, { mood }]) => [mood, id]).sort(([a], [b]) => a.localeCompare(b))),
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const pick = (random, list) => list[Math.floor(random() * list.length)];
const between = (random, [a, b]) => a + random() * (b - a);

// ---------- the sounds of a place ----------

/** Loops of noise that run as long as they are wanted. make() gives the sound; wave moves its loudness. */
const AIRS = {
  wind: { noise: 'white', filters: [['bandpass', 420, 1.1]], level: 0.32, wave: [0.071, 0.45], sweep: [0.053, 260] },
  sea: { noise: 'soft', filters: [['lowpass', 900, 0.4]], level: 0.34, wave: [0.098, 0.75], sweep: [0.098, 380] },
  deepSea: { noise: 'deep', filters: [['lowpass', 420, 0.6]], level: 0.26, wave: [0.06, 0.35] },
  rain: { noise: 'white', filters: [['highpass', 900, 0.3], ['lowpass', 5200, 0.3]], level: 0.055, wave: [0.031, 0.2], extra: ['patter', 0.5] },
  stream: { noise: 'white', filters: [['bandpass', 900, 0.5]], level: 0.035, wave: [0.13, 0.25], extra: ['bubbles', 0.7] },
  cave: { noise: 'deep', filters: [['lowpass', 260, 0.9]], level: 0.24, wave: [0.041, 0.4] },
  space: { noise: 'soft', filters: [['bandpass', 210, 2.5]], level: 0.4, wave: [0.037, 0.55], sweep: [0.023, 120] },
  crickets: { noise: 'deep', filters: [['lowpass', 200, 0.5]], level: 0.1, wave: [0.05, 0.3], extra: ['crickets', 0.35] },
  city: { noise: 'deep', filters: [['lowpass', 480, 0.5]], level: 0.22, wave: [0.047, 0.4], sweep: [0.031, 90] },
  machine: { noise: 'deep', filters: [['lowpass', 130, 1.2]], level: 0.2, wave: [0.21, 0.25] },
  embers: { noise: 'deep', filters: [['lowpass', 180, 0.5]], level: 0.12, wave: [0.09, 0.3], extra: ['embers', 0.5] },
};

class Air {
  constructor(kit, name) {
    const { ctx } = kit;
    const recipe = AIRS[name];
    this.kit = kit;
    this.level = kit.gain(0);
    this.nodes = [this.level];
    this.sources = [];
    const breath = kit.gain(recipe.level);
    // Left and right run apart, so the place is wide.
    for (const side of [-0.8, 0.8]) {
      const noise = kit.noise(recipe.noise);
      noise.playbackRate.value = 0.94 + kit.random() * 0.12;
      let at = noise;
      recipe.filters.forEach(([type, freq, q], i) => {
        const filter = kit.filter(type, freq, q);
        if (recipe.sweep && i === 0) {
          const [rate, reach] = recipe.sweep;
          this.wobble(rate * (side < 0 ? 1 : 1.17), reach * 0.5, filter.frequency);
        }
        at = at.connect(filter);
        this.nodes.push(filter);
      });
      const pin = ctx.createStereoPanner();
      pin.pan.value = side;
      at.connect(pin).connect(breath);
      this.nodes.push(pin);
      this.sources.push(noise);
    }
    const [rate, depth] = recipe.wave;
    this.wobble(rate, recipe.level * depth, breath.gain);
    this.wobble(rate * 0.37, recipe.level * depth * 0.35, breath.gain);
    if (recipe.extra) {
      const loop = kit.noise(recipe.extra[0]);
      const part = kit.gain(recipe.extra[1]);
      loop.connect(part).connect(this.level);
      this.nodes.push(part);
      this.sources.push(loop);
    }
    breath.connect(this.level).connect(kit.out);
    this.nodes.push(breath);
    for (const source of this.sources) source.start(0, source.buffer ? kit.random() * source.buffer.duration : 0);
    this.goal = 0;
    this.quietSince = 0;
  }

  wobble(rate, depth, param) {
    const osc = this.kit.tone('sine', rate, 0);
    const reach = this.kit.gain(depth);
    osc.connect(reach).connect(param);
    this.nodes.push(reach);
    this.sources.push(osc);
  }

  set(goal, now) {
    if (goal > 0) this.quietSince = 0;
    else this.quietSince ||= now;
    if (Math.abs(goal - this.goal) < 0.01 && (goal > 0 || this.goal === 0)) return;
    this.goal = goal;
    this.level.gain.setTargetAtTime(goal, now, 1.6);
  }

  stop() {
    for (const source of this.sources) source.stop();
    for (const node of [...this.sources, ...this.nodes]) node.disconnect();
  }
}

/** All the sounds of places that run now: of the visual, of the layers on it, and of the weather. */
export class Airs {
  constructor(kit) {
    this.kit = kit;
    this.running = new Map();
  }

  /** wanted: { wind: 0.5, … } */
  update(wanted, now) {
    for (const [name, level] of Object.entries(wanted)) {
      if (level > 0.01 && !this.running.has(name) && AIRS[name]) this.running.set(name, new Air(this.kit, name));
    }
    for (const [name, air] of this.running) {
      air.set(clamp01(wanted[name] ?? 0), now);
      if (air.quietSince && now - air.quietSince > 12) {
        air.stop();
        this.running.delete(name);
      }
    }
  }

  stop() {
    for (const air of this.running.values()) air.stop();
    this.running.clear();
  }
}

// ---------- what comes by now and then ----------

const SOUNDS_BY = {
  star: (kit, at, { pan, light }) => {
    kit.slide({ at, from: 2600, to: 900, length: 1.3, level: 0.018, pan, echo: 1, peak: 0.25 });
    for (let i = 0; i < 4; i += 1) kit.bell({ at: at + 0.12 * i, freq: noteToFreq(safeStep(43 - i * 2)), level: 0.016, pan: pan + i * 0.12, light, ring: 1.6, echo: 1 });
  },
  gust: (kit, at, { pan }) => kit.whoosh({ at, length: 3.5, from: 250, to: 900, level: 0.035, pan, narrow: 1.6, echo: 0.5 }),
  pass: (kit, at, { pan }) => kit.whoosh({ at, length: 2.6, from: 1100, to: 180, level: 0.045, pan, narrow: 1.4, echo: 0.6, peak: 0.45 }),
  glint: (kit, at, { pan, light, random }) => {
    const top = 38 + Math.floor(random() * 5);
    for (let i = 0; i < 3 + random() * 4; i += 1) {
      kit.bell({ at: at + i * (0.07 + random() * 0.09), freq: noteToFreq(safeStep(top + Math.floor(random() * 6))), level: 0.012 + random() * 0.012, pan: pan + random() * 0.4 - 0.2, light, ring: 1.4, echo: 0.9 });
    }
  },
  gong: (kit, at, { home }) => {
    kit.bell({ at, freq: noteToFreq(home + 14), level: 0.075, light: 0.3, ring: 9, echo: 0.8, attack: 0.03 });
    kit.bell({ at, freq: noteToFreq(home + 14) * 1.006, level: 0.06, light: 0.2, ring: 8, echo: 0.8, attack: 0.05 });
  },
  climb: (kit, at, { tune, pan, light, random }) => {
    const from = 24 + Math.floor(random() * 6);
    const down = random() < 0.35;
    for (let i = 0; i < 8; i += 1) kit[tune]({ at: at + i * 0.16, freq: noteToFreq(safeStep(from + (down ? 7 - i : i))), level: 0.022 * (0.5 + i / 14), pan: pan * (1 - i / 4), light, echo: 0.8 });
  },
  drip: (kit, at, { pan, random }) => {
    const freq = noteToFreq(safeStep(32 + Math.floor(random() * 8)));
    kit.drop({ at, freq, level: 0.05, pan, echo: 1, big: random() * 0.5 });
    if (random() < 0.4) kit.drop({ at: at + 0.18 + random() * 0.2, freq: freq * 1.12, level: 0.022, pan, echo: 1, big: 0.1 });
  },
  farBurst: (kit, at, { pan, random }) => {
    kit.boom({ at, level: 0.085 + random() * 0.05, pan, freq: 75 + random() * 30, dull: 480, length: 1.4, echo: 1 });
    if (random() < 0.6) kit.crackle({ at: at + 0.35, level: 0.012, length: 1.6, pan, echo: 1 });
  },
  bubbles: (kit, at, { pan, random }) => {
    for (let i = 0, t = 0; i < 4 + random() * 6; i += 1) {
      kit.drop({ at: at + t, freq: 320 + random() * 700, level: 0.018 + random() * 0.018, pan: pan + random() * 0.2, big: random() * 0.5, echo: 0.7 });
      t += 0.06 + random() * 0.16;
    }
  },
  bloop: (kit, at, { pan, random }) => kit.drop({ at, freq: noteToFreq(safeStep(19 + Math.floor(random() * 7))), level: 0.07, pan, big: 1, echo: 0.6 }),
  whale: (kit, at, { home, pan }) => {
    kit.sing({ at, freq: noteToFreq(home + 21), level: 0.05, length: 4, vowel: 'uo', singers: 1, pan, slide: 500, echo: 1.4 });
    kit.sing({ at: at + 4.5, freq: noteToFreq(home + 25), level: 0.035, length: 5, vowel: 'ou', singers: 1, pan: -pan, slide: -300, echo: 1.4 });
  },
  bird: (kit, at, { pan, random }) => {
    const base = 1900 + random() * 1500;
    const song = Array.from({ length: 2 + Math.floor(random() * 3) }, () => [0.85 + random() * 0.4, 0.9 + random() * 0.5]);
    for (let again = 0; again < 1 + random() * 2; again += 1) {
      song.forEach(([a, b], i) => kit.slide({ at: at + again * 0.95 + i * 0.17, from: base * a, to: base * b, length: 0.11, level: 0.014, pan, echo: 0.8, peak: 0.4 }));
    }
  },
  chatter: (kit, at, { tune, light, random }) => {
    for (let i = 0, t = 0; i < 6 + random() * 8; i += 1) {
      kit[tune]({ at: at + t, freq: noteToFreq(safeStep(28 + Math.floor(random() * 9))), level: 0.012 + random() * 0.014, pan: random() * 1.6 - 0.8, light, ring: 0.4 });
      t += random() < 0.3 ? 0.24 : 0.08;
    }
  },
};

/** The only ones that would startle somebody. Calm leaves them out. */
const SUDDEN = new Set(['farBurst', 'pass']);

// ---------- the composer ----------

const FULL_GROWN = 150; // seconds until everything has joined in
const REMEMBER = 24; // notes that people played

/** The notes that people played by clicking. It lives on when the visual changes. */
export class Memory {
  constructor() {
    this.notes = [];
    this.touched = 0; // 0–1, how much people have been doing lately
  }

  /** at: seconds. step: the note. */
  add(step, at) {
    this.notes.push({ index: safeIndex(step), at });
    if (this.notes.length > REMEMBER) this.notes.shift();
    this.touched = Math.min(1, this.touched + 0.14);
  }

  cool(seconds) {
    this.touched *= Math.exp(-seconds / 50);
  }

  /** A few notes in a row as somebody played them, with their timing: [[index, seconds until the next], …]. */
  phrase(random) {
    if (this.notes.length < 3) return null;
    const count = Math.min(this.notes.length, 3 + Math.floor(random() * 4));
    const from = Math.floor(random() * (this.notes.length - count + 1));
    return this.notes.slice(from, from + count).map(({ index, at }, i, all) => [
      index,
      Math.max(0.22, Math.min(1.1, (all[i + 1]?.at ?? at + 0.5) - at)),
    ]);
  }
}

export class Soundscape {
  /**
   * kit: where it plays, with outputs of its own that fade. update() gets what the picture does now (STILL_WORLD).
   */
  constructor(kit, visual, memory, now) {
    this.kit = kit;
    this.visual = visual;
    this.recipe = recipeFor(visual);
    this.memory = memory;
    this.born = now;
    this.voices = null;
    this.sung = null;
    this.road = 0;
    this.home = HOMES[this.recipe.home];
    this.root = this.home;
    this.nextChordAt = now + 0.1;
    this.nextTuneAt = now + 5 + kit.random() * 3;
    this.nextBeatAt = now + 4;
    this.beat = 0;
    this.motif = null;
    this.comeBy = (this.recipe.now ?? []).map(({ what, every }) => ({ what, every, at: now + between(kit.random, every) * 0.6 }));
    this.wave = kit.random() * 100;
    for (const { gain } of [kit.out, kit.room]) {
      gain.setValueAtTime(0, now);
      gain.linearRampToValueAtTime(1, now + 1.2);
    }
    this.greet = true;
  }

  /** How much is going on, 0 to 1: grows in the first minutes, then comes and goes, and more when people play. */
  life(now, { full = 0.5, calm = false, grown: size = null } = {}) {
    const age = now - this.born;
    const part = size ?? clamp01(age / FULL_GROWN); // a picture that lives a life sets the pace itself
    const grown = 0.22 + 0.45 * smooth(part);
    const tide = part * (0.14 * Math.sin((age + this.wave) / 33) + 0.08 * Math.sin((age + this.wave) / 13.7));
    const life = clamp01((grown + tide + 0.35 * this.memory.touched) * (0.35 + 1.3 * full));
    return calm ? Math.min(life, CALM_SOUND.life) : life;
  }

  update(now, world) {
    const life = this.life(now, world);
    const horizon = now + 0.35;
    // A page that was asleep must not play everything it missed at once.
    for (const key of ['nextChordAt', 'nextTuneAt', 'nextBeatAt']) if (this[key] < now) this[key] = now + 0.05;
    const pace = 0.7 + 0.6 * world.speed; // a faster picture plays faster
    const light = clamp01(this.recipe.light * (0.5 + world.light));
    if (this.nextChordAt < horizon) this.playChord(this.nextChordAt, { life, pace, light, choir: world.choir });
    if (this.nextTuneAt < horizon) this.playTune(this.nextTuneAt, { life, pace, light, calm: world.calm });
    if (this.greet) this.arrive(now, light, world.calm);
    const about = { home: this.home, light, tune: this.recipe.tune, random: this.kit.random };
    for (const by of this.comeBy) {
      if (by.at > horizon) continue;
      if (!(world.calm && SUDDEN.has(by.what))) SOUNDS_BY[by.what](this.kit, Math.max(by.at, now + 0.05), { ...about, pan: this.kit.random() * 1.6 - 0.8 });
      by.at = now + between(this.kit.random, by.every) * (1.6 - 0.9 * life);
    }
    const { beat } = this.recipe;
    if (beat && !world.calm && life > 0.3) {
      while (this.nextBeatAt < horizon) this.playBeat(beat, this.nextBeatAt, clamp01((life - 0.3) * 3), light);
    }
  }

  /** The first thing you hear of a visual: three notes of its home chord. The rest comes up slowly under it. */
  arrive(now, light, calm) {
    this.greet = false;
    [0, 2, 4].forEach((up, i) => this.note(this.recipe.tune, {
      freq: noteToFreq(28 + this.home + up), at: now + 0.12 + i * 0.22, level: 0.05, pan: (i - 1) * 0.4, light, soft: calm,
    }));
  }

  /** Its visual was born again, blooms or gets old: a new tune, a run up, or a slow one down. */
  lived(news, now, { calm, light: shine }) {
    if (now - this.born < 6) return; // the arrival is playing already
    const light = clamp01(this.recipe.light * (0.5 + shine));
    const at = now + 0.1;
    if (news === 'born') {
      this.motif = this.newMotif();
      this.road = 0; // home again
      this.nextChordAt = Math.min(this.nextChordAt, now + 0.8);
      this.arrive(now, light, calm);
    } else if (news === 'blooming' || news === 'old') {
      const up = news === 'blooming';
      const steps = up ? [25, 27, 28, 30, 32, 35] : [32, 30, 28, 25];
      steps.forEach((index, i) => this.note(this.recipe.tune, {
        freq: noteToFreq(safeStep(index)), at: at + i * (up ? 0.17 : 0.55), level: up ? 0.03 + 0.005 * i : 0.045 - 0.007 * i, pan: (i / steps.length - 0.4) * (up ? 1 : -1), light, soft: calm,
      }));
    }
  }

  playChord(at, { life, pace, light, choir }) {
    const { kit, recipe } = this;
    const { random } = kit;
    const length = recipe.chord / pace;
    this.nextChordAt = at + length;
    // Mostly along its roads, always coming home again.
    this.root = HOMES[recipe.roads[this.road % recipe.roads.length]];
    this.road += random() < 0.2 ? 2 : 1;
    this.voices = nextChord(this.root, this.voices, { count: 4, low: 24, high: 40 });
    kit.drone({ freq: noteToFreq(14 + this.root - (this.root > 4 ? 7 : 0) + 7), at, length: length * 1.1, level: 0.08, light });
    // The upper voices come in one after the other as the piece grows.
    const count = 1 + Math.round(3 * clamp01(life * 1.9));
    this.voices.slice(0, count).forEach((step, i) => {
      const instrument = recipe.pad === 'sing' && choir < 0.02 ? 'pad' : recipe.pad;
      const level = { pad: 0.085, glass: 0.07, sing: 0.13 }[instrument] * (0.6 + 0.5 * life);
      kit[instrument]({
        freq: noteToFreq(step), at: at + i * 0.35 + random() * 0.3, length: length * 0.95, level, light, pan: (i - 1.5) * 0.4, vowel: pick(random, ['ua', 'ou', 'oa']),
      });
    });
    // The choir joins when there is enough going on: an octave above, in two parts.
    if (choir > 0.02 && recipe.pad !== 'sing' && life > 0.42 && random() < 0.35 + choir * 0.6) {
      this.sung = nextChord(this.root, this.sung, { count: 2, low: 31, high: 41 });
      this.sung.forEach((step, i) => kit.sing({
        freq: noteToFreq(step), at: at + 1 + i * 0.7, length: length * 0.8, level: 0.19 * choir * (0.5 + life), vowel: pick(random, ['ua', 'oa', 'uo', 'ae']), singers: 4, pan: i ? 0.5 : -0.5,
      }));
    }
  }

  /** A short tune. Mostly one that was heard before, a little changed, so people start to know it. */
  playTune(at, { life, pace, light, calm }) {
    const { kit, recipe, memory } = this;
    const { random } = kit;
    const quoted = random() < 0.45 ? memory.phrase(random) : null;
    let tune = quoted;
    if (!tune) {
      if (!this.motif || random() < 0.18) this.motif = this.newMotif();
      else if (random() < 0.6) this.motif = this.change(this.motif);
      tune = this.motif;
    }
    let t = at;
    const pan = random() * 1.2 - 0.6;
    const level = { bell: 0.055, harp: 0.055, wood: 0.08, glass: 0.055, drop: 0.045, sing: 0.08 }[recipe.tune] * (0.6 + 0.6 * life);
    tune.forEach(([index, wait], i) => {
      const loud = level * (0.7 + 0.3 * random()) * (i === 0 ? 1.1 : 1);
      this.note(recipe.tune, { freq: noteToFreq(safeStep(index)), at: t, level: loud, pan, light, soft: calm });
      // Its echo an octave higher, once everything has grown.
      if (life > 0.65 && random() < 0.3) this.note(recipe.tune, { freq: noteToFreq(safeStep(index + 5)), at: t + wait / 2, level: loud * 0.4, pan: -pan, light, soft: calm });
      t += wait / pace;
    });
    const rest = (3 + (1 - life) * 13) / recipe.busy;
    this.nextTuneAt = t + rest * (0.6 + random() * 0.8);
  }

  note(instrument, { soft, ...note }) {
    if (instrument === 'glass') this.kit.glass({ ...note, length: 1.6 });
    else if (instrument === 'sing') this.kit.sing({ ...note, length: 1.4 });
    else this.kit[instrument]({ ...note, ...(soft ? { attack: 0.08 } : {}) });
  }

  newMotif() {
    const { random } = this.kit;
    let index = 26 + Math.floor(random() * 6);
    const beat = pick(random, [0.3, 0.4, 0.5]);
    return Array.from({ length: 3 + Math.floor(random() * 4) }, () => {
      const note = [index, beat * pick(random, [1, 1, 1, 2, 3])];
      index = Math.max(23, Math.min(36, index + pick(random, [-2, -1, -1, 1, 1, 2, 3])));
      return note;
    });
  }

  /** The same tune, with one thing different. */
  change(motif) {
    const { random } = this.kit;
    const way = random();
    if (way < 0.3) {
      const up = pick(random, [-2, -1, 1, 2]);
      const next = motif.map(([index, wait]) => [index + up, wait]);
      return next.every(([index]) => index >= 22 && index <= 38) ? next : motif;
    }
    if (way < 0.45) return [...motif].reverse();
    if (way < 0.75) {
      const at = Math.floor(random() * motif.length);
      return motif.map(([index, wait], i) => (i === at ? [index + pick(random, [-1, 1]), wait] : [index, wait]));
    }
    if (way < 0.9 && motif.length < 7) return [...motif, [motif[0][0] + pick(random, [-1, 1, 2]), motif[0][1]]];
    return motif.length > 3 ? motif.slice(0, -1) : motif;
  }

  playBeat({ bpm, level, thump, tick, wood }, at, presence, light) {
    const { kit } = this;
    const { random } = kit;
    const step = this.beat % 16;
    const loud = level * presence;
    const mark = (pattern) => (pattern?.[step] === '1' ? 1 : pattern?.[step] === '2' ? 0.5 : 0);
    if (mark(thump)) kit.boom({ at, level: 0.16 * loud * mark(thump), freq: 68, length: 0.34, dull: 260, echo: 0.12 });
    if (mark(tick)) kit.tick({ at, level: 0.03 * loud * mark(tick), freq: mark(tick) === 1 ? 3400 : 2500, pan: step % 4 ? 0.3 : -0.3 });
    if (mark(wood)) kit.wood({ at, freq: noteToFreq(this.voices ? this.voices[1 + Math.floor(random() * 3)] + 7 : safeStep(25)), level: 0.045 * loud * mark(wood), pan: random() - 0.5, light, ring: 0.5 });
    this.beat += 1;
    this.nextBeatAt = at + 60 / bpm / 4;
  }

  /** Another visual is here: fade away under it. */
  leave(now) {
    for (const { gain } of [this.kit.out, this.kit.room]) {
      const { value } = gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(value, now);
      gain.setTargetAtTime(0, now, 1.4);
    }
    this.goneAt = now + 9;
  }

  end() {
    this.kit.out.disconnect();
    this.kit.room.disconnect();
  }
}
