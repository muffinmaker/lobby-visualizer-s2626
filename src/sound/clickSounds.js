// What a click on the picture sounds like. Where you click decides the note (higher on the screen is a
// higher note, left and right are left and right), so the picture can be played like an instrument, and
// every note fits the soundscape. Visuals that do something of their own on a click (src/taps.js) sound
// like what they do; the others answer with the instrument of their soundscape.

import { noteToFreq, safeIndex, safeStep, stepAt } from './notes.js';
import { recipeFor } from './soundscapes.js';

export const CLICK_SOUNDS = {
  'Match the visual': 'match',
  'Singing voices': 'sing',
  Bells: 'bell',
  Harp: 'harp',
  'Wooden keys': 'wood',
  Glass: 'glass',
  'Water drops': 'drop',
  Flute: 'flute',
  'Electric piano': 'keys',
  'Thumb piano': 'thumb',
  Synthesizer: 'pluck',
};

/** The rocket in src/shaders/custom/fireworks.js bursts this many seconds after the click. */
const ROCKET_SECONDS = 0.57;
/** Calm slows down what a click sets off by this much (CALM_PACE in src/taps.js). */
const CALM_SLOWER = 2;

/** One plain answer: the note, and a softer one after it, like the ripple that runs over the picture. */
function answer(kit, instrument, { step, at, pan, light, size = 1, soft }) {
  const next = safeStep(safeIndex(step) + 3);
  const play = (s, when, level, side) => {
    const note = { freq: noteToFreq(s), at: when, pan: side, light, level, echo: 0.7 };
    if (instrument === 'sing') kit.sing({ ...note, length: 1.1, attack: soft ? 0.25 : 0.09, release: 1, vowel: 'ao', singers: 3, slide: 60, level: level * 1.1 });
    else if (instrument === 'glass') kit.glass({ ...note, length: 1.5 });
    else if (instrument === 'drop') kit.drop({ ...note, big: 0.3 * size });
    else kit[instrument]({ ...note, ...(soft ? { attack: 0.07 } : {}) });
  };
  const loud = { harp: 1.5, pluck: 1.7, flute: 0.8 }[instrument] ?? 1; // so they all seem as loud
  play(step, at, 0.11 * loud, pan);
  play(next, at + 0.19, 0.035 * loud, -pan * 0.6);
}

/** What the special ones sound like. x is -1 (left) to 1, size is the Click action slider (1 is normal). */
const SPECIAL = {
  // The rocket whistles up, bursts when it does so on the screen, and its sparks crackle and ring.
  fireworks(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    const burst = at + ROCKET_SECONDS;
    const freq = noteToFreq(step);
    kit.slide({ at, from: freq * 1.5, to: freq * 4, length: ROCKET_SECONDS, level: 0.028, pan: pan * 0.7 });
    kit.whoosh({ at, length: ROCKET_SECONDS, from: 500, to: 3200, level: 0.05, pan: pan * 0.7, peak: 0.7 });
    kit.boom({ at: burst, level: 0.26 * Math.sqrt(size), pan, freq: 105, dull: 1500, length: 1.2, echo: 0.9 });
    kit.crackle({ at: burst + 0.12, level: 0.05 * size, length: 1.7, pan });
    for (let i = 0; i < 6; i += 1) {
      kit.bell({ at: burst + 0.05 + i * 0.07 + random() * 0.05, freq: noteToFreq(safeStep(safeIndex(step) + 5 + Math.floor(random() * 8))), level: 0.018, pan: pan + random() * 0.8 - 0.4, light, ring: 1.6, echo: 1 });
    }
  },
  // The bomb lands, and cells jump out of it in all directions.
  life(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    kit.boom({ at, level: 0.13, pan, freq: 120, dull: 420, length: 0.4, echo: 0.3 });
    const count = Math.round(8 + 5 * size);
    for (let i = 0; i < count; i += 1) {
      const out = i / count;
      kit.wood({ at: at + 0.05 + out * 0.9 + random() * 0.04, freq: noteToFreq(safeStep(safeIndex(step) + Math.floor(random() * 7) - 1)), level: 0.055 * (1 - out * 0.75), pan: pan + (random() * 2 - 1) * out, light, ring: 0.5 });
    }
  },
  cyclic: (kit, about) => spread(kit, about, 'bell', 0.075),
  reaction: (kit, about) => spread(kit, about, 'wood', 0.13),
  // Ice: a crack, and then splinters that ring higher and higher.
  frost(kit, { step, at, pan, light }) {
    const { random } = kit;
    kit.tick({ at, level: 0.07, freq: 4200, pan, echo: 0.8 });
    kit.tick({ at: at + 0.05, level: 0.04, freq: 5600, pan, echo: 0.8 });
    for (let i = 0; i < 9; i += 1) {
      kit.bell({ at: at + 0.03 + (i / 9) ** 1.4 * 1.8, freq: noteToFreq(safeStep(safeIndex(step) + 4 + i + Math.floor(random() * 2))), level: 0.042 * (1 - i / 13), pan: pan + (random() - 0.5) * 0.9 * (i / 9), light, ring: 1.5, echo: 0.9 });
    }
  },
  // The wave of light runs out through the letters, and they answer one after the other.
  coderain(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    const count = Math.round(9 + 5 * size);
    kit.pluck({ at, freq: noteToFreq(safeStep(safeIndex(step) - 5)), level: 0.11, pan, light, ring: 1.2, echo: 0.6 });
    for (let i = 0; i < count; i += 1) {
      const out = i / count;
      kit.pluck({ at: at + 0.06 + out * 1.1, freq: noteToFreq(safeStep(safeIndex(step) + 5 + Math.floor(random() * 6))), level: 0.075 * (1 - out * 0.8), pan: pan + (i % 2 ? 1 : -1) * out, light, ring: 0.25, echo: 0.6 });
    }
  },
  // A puff, and the note that floats off with it.
  smoke(kit, { step, at, pan, size, light }) {
    kit.whoosh({ at, length: 1.6, from: 900, to: 220, level: 0.13 * Math.sqrt(size), pan, peak: 0.12, narrow: 0.6, echo: 0.7 });
    kit.reed({ at: at + 0.08, freq: noteToFreq(step), level: 0.07, length: 0.9, attack: 0.15, pan, light: light * 0.6, echo: 1 });
    kit.reed({ at: at + 0.75, freq: noteToFreq(safeStep(safeIndex(step) + 2)), level: 0.035, length: 1.2, attack: 0.3, pan: pan * 0.5, light: light * 0.5, echo: 1.2 });
  },
  flow: (kit, about) => blowAway(kit, about),
  particles: (kit, about) => blowAway(kit, about),
  // Stars fly off from where you touch them, and glide back to their places, one after the other.
  galaxy(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    const from = safeIndex(step);
    kit.whoosh({ at, length: 1.3, from: 350, to: 1600, level: 0.06 * Math.sqrt(size), pan, panTo: -pan * 0.5, peak: 0.2, narrow: 1, echo: 1 });
    kit.glass({ at, freq: noteToFreq(step), level: 0.07, length: 1.8, pan, light, echo: 1 });
    for (let i = 0; i < 5; i += 1) kit.bell({ at: at + 0.03 + i * 0.07, freq: noteToFreq(safeStep(from + 3 + i)), level: 0.045 * (1 - i / 8), pan: pan + (i % 2 ? 1 : -1) * 0.12 * (i + 1), light, ring: 1.2, echo: 1 });
    for (let i = 0; i < 5; i += 1) kit.bell({ at: at + 0.75 + i * 0.27 + random() * 0.05, freq: noteToFreq(safeStep(from + 7 - i)), level: 0.017, pan: pan + (i % 2 ? 1 : -1) * 0.12 * (5 - i), light: light * 0.6, ring: 1.6, echo: 1.1 });
  },
  metaballs(kit, { step, at, pan, size }) {
    const low = noteToFreq(safeStep(safeIndex(step) - 5));
    kit.drop({ at, freq: low, level: 0.17, pan, big: Math.min(1.6, 1.1 * size), echo: 0.5 });
    kit.drop({ at: at + 0.24, freq: low * 1.5, level: 0.055, pan, big: 0.7, echo: 0.6 });
  },
  marble(kit, { step, at, pan, size, light }) {
    kit.drop({ at, freq: noteToFreq(step), level: 0.13, pan, big: 0.8 * size, echo: 0.7 });
    [0, 2, 3].forEach((up, i) => kit.harp({ at: at + 0.16 + i * 0.13, freq: noteToFreq(safeStep(safeIndex(step) + up)), level: 0.05 / (1 + i * 0.4), pan: pan * (1 - i * 0.3), light, echo: 0.8 }));
  },
  // A star that falls: down along the notes, from one side to the other.
  aurora(kit, { step, at, pan, light }) {
    const top = safeIndex(step) + 9;
    const way = pan > 0 ? -1 : 1;
    kit.slide({ at, from: noteToFreq(safeStep(top)) * 2, to: noteToFreq(step), length: 1.4, level: 0.02, pan, echo: 1, peak: 0.3 });
    for (let i = 0; i < 9; i += 1) kit.bell({ at: at + i * 0.1, freq: noteToFreq(safeStep(top - i)), level: 0.045 * (1 - i / 14), pan: pan + way * i * 0.09, light, ring: 1.8, echo: 1 });
  },
  // A stone: plop, a splash, and the rings that keep coming.
  water(kit, { step, at, pan, size }) {
    const low = noteToFreq(safeStep(safeIndex(step) - 2));
    kit.drop({ at, freq: low, level: 0.18, pan, big: 0.9 * size, echo: 0.7 });
    kit.whoosh({ at: at + 0.02, length: 0.5, from: 2600, to: 700, level: 0.05 * size, pan, peak: 0.08, narrow: 0.6, echo: 0.5 });
    for (let i = 1; i < 5; i += 1) kit.drop({ at: at + 0.12 + i * 0.21, freq: low * (1.5 + 0.12 * i), level: 0.055 / i, pan: pan + (i % 2 ? 0.15 : -0.15) * i, big: 0.2, echo: 0.9 });
  },
  // A drop hits the glass, and runs down it.
  rain(kit, { step, at, pan }) {
    const { random } = kit;
    const freq = noteToFreq(safeStep(safeIndex(step) + 2));
    kit.tick({ at, level: 0.05, freq: 1500, pan });
    kit.drop({ at, freq, level: 0.13, pan, big: 0.45, echo: 0.5 });
    for (let i = 0, t = 0.9; i < 5; i += 1) {
      kit.drop({ at: at + t, freq: noteToFreq(safeStep(safeIndex(step) + 1 - i)), level: 0.03, pan: pan + random() * 0.1, big: 0.12, echo: 0.5 });
      t += 0.34 - i * 0.045;
    }
  },
  // A flock takes off: wings, and calls that climb and get smaller.
  skygarden(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    for (let i = 0; i < 6; i += 1) kit.whoosh({ at: at + i * 0.13 + random() * 0.04, length: 0.16, from: 500, to: 1100, level: 0.09 * Math.sqrt(size) * (1 - i / 8), pan: pan * (1 - i / 10), peak: 0.3, narrow: 0.8, echo: 0.4 });
    for (let i = 0; i < 5; i += 1) kit.flute({ at: at + 0.1 + i * 0.21 + random() * 0.05, freq: noteToFreq(safeStep(safeIndex(step) + 4 + i + Math.floor(random() * 2))), level: 0.095 * (1 - i / 7), length: 0.14, attack: 0.02, pan: pan + (random() - 0.5) * 0.5, light, echo: 1 });
  },
  // The ring of light runs over the panes, and each one rings a little.
  sunwindow(kit, { step, at, pan, size, light }) {
    const from = safeIndex(step);
    const count = Math.round(6 + 4 * size);
    kit.glass({ at, freq: noteToFreq(step), level: 0.06, length: 2.2, pan, light, echo: 1 });
    for (let i = 0; i < count; i += 1) {
      kit.bell({ at: at + 0.06 + i * 0.16, freq: noteToFreq(safeStep(from + [0, 3, 1, 4, 2, 5][i % 6] + 2 * Math.floor(i / 6))), level: 0.05 * (1 - i / (count * 1.2)), pan: pan + (i % 2 ? 1 : -1) * 0.7 * (i / count), light, ring: 2, echo: 1 });
    }
  },
  // The lamps go on, one plot after the other.
  gardentown(kit, { step, at, pan, size, light }) {
    const { random } = kit;
    const count = Math.round(7 + 4 * size);
    for (let i = 0; i < count; i += 1) {
      const out = i / count;
      kit.thumb({ at: at + out * 1.5 + random() * 0.05, freq: noteToFreq(safeStep(safeIndex(step) + Math.floor(i / 2) + Math.floor(random() * 3))), level: 0.085 * (1 - out * 0.75), pan: pan + (i % 2 ? 1 : -1) * out * 0.8, light, ring: 1, echo: 0.6 });
    }
  },
  // Bubbles go up, and somebody down there says "ooh".
  jelly(kit, { step, at, pan, size }) {
    const { random } = kit;
    kit.sing({ at: at + 0.05, freq: noteToFreq(step), level: 0.085, length: 1.1, attack: 0.12, release: 0.9, vowel: 'uo', singers: 2, slide: -180, pan, echo: 0.9 });
    const count = Math.round(6 + 4 * size);
    for (let i = 0; i < count; i += 1) {
      kit.drop({ at: at + i * 0.07 + random() * 0.05, freq: noteToFreq(safeStep(safeIndex(step) + 3 + i)) * (0.98 + random() * 0.04), level: 0.045 * (1 - i / (count * 1.4)), pan: pan + random() * 0.3 - 0.15, big: 0.35, echo: 0.7 });
    }
  },
};

/** A pattern that spreads: the same three notes, going around higher each time. */
function spread(kit, { step, at, pan, size, light }, instrument, level) {
  const from = safeIndex(step);
  const count = Math.round(6 + 4 * size);
  for (let i = 0; i < count; i += 1) {
    kit[instrument]({ at: at + i * 0.085, freq: noteToFreq(safeStep(from + [0, 2, 4][i % 3] + Math.floor(i / 3) * 2)), level: level * (1 - i / (count * 1.25)), pan: pan + Math.sin(i * 1.1) * 0.5 * (i / count), light, ring: 0.9, echo: 0.7 });
  }
}

function blowAway(kit, { step, at, pan, size, light }) {
  const { random } = kit;
  kit.whoosh({ at, length: 0.9, from: 500, to: 2600, level: 0.11 * Math.sqrt(size), pan, peak: 0.15, narrow: 0.8, echo: 0.5 });
  for (let i = 0; i < 7; i += 1) {
    kit.wood({ at: at + 0.04 + i * 0.06 + random() * 0.05, freq: noteToFreq(safeStep(safeIndex(step) + i)), level: 0.065 * (1 - i / 9), pan: pan + (random() * 2 - 1) * (0.2 + i * 0.1), light, ring: 0.45 });
  }
}

/**
 * Calm has no bangs, cracks or fast runs: what a visual does gets a soft note, and the note that
 * belongs to its end when that comes later (the rocket that opens).
 */
function calmly(kit, visual, instrument, about) {
  answer(kit, instrument, { ...about, soft: true });
  if (visual === 'fireworks') {
    const up = safeStep(safeIndex(about.step) + 5);
    kit.glass({ at: about.at + ROCKET_SECONDS * CALM_SLOWER, freq: noteToFreq(up), level: 0.05, length: 2.4, pan: about.pan, light: about.light });
  }
}

/**
 * Play a click. visual: the one that answers, or null when only the ripple does; look: the visual whose
 * soundscape plays; tune: the instrument it plays on right now; x and y: 0–1 on the screen, y up. Returns the note, for the memory.
 */
export function playClick(kit, { x, y, visual, look, tune = recipeFor(look).tune, choice = 'match', size = 1, light = 0.5, calm = false }) {
  const step = stepAt(y);
  const about = { step, at: kit.ctx.currentTime + 0.01, pan: (x * 2 - 1) * 0.85, size: Math.max(0.2, Math.min(2, size)), light };
  const instrument = choice === 'match' ? tune : choice;
  if (calm) calmly(kit, visual, instrument, about);
  else if (choice === 'match' && SPECIAL[visual]) SPECIAL[visual](kit, about);
  else answer(kit, instrument, about);
  return step;
}

/** The visuals with a click sound of their own (for the checks). */
export const SPECIAL_CLICKS = Object.keys(SPECIAL);
