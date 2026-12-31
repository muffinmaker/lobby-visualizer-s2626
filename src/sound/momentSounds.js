// Sounds for things that happen on top of the soundscape: stars and lights of Weather & Sparkle, text and
// logos that break, hop or type, and the breath of air when one look makes way for another.

import { noteToFreq, safeStep } from './notes.js';

const between = (random, a, b) => a + random() * (b - a);
const note = (index) => noteToFreq(safeStep(index));

// ---------- Weather & Sparkle: what comes by, besides the rain and wind that are always there ----------

/** For each effect how often it is heard, in seconds: when there is little of it, and when it is at 100. */
const SKY = {
  twinkle: { every: [4, 0.45], play: (kit, at, { random, pan }) => {
    const top = 37 + Math.floor(random() * 8);
    kit.bell({ at, freq: note(top), level: 0.014 + 0.012 * random(), pan, light: 0.9, ring: 1.2, echo: 1 });
    if (random() < 0.4) kit.bell({ at: at + 0.11, freq: note(top + 2), level: 0.01, pan, light: 0.9, ring: 1, echo: 1 });
  } },
  lights: { every: [14, 3.5], play: (kit, at, { random, pan }) => {
    kit.glass({ at, freq: note(28 + Math.floor(random() * 6)), level: 0.035, length: 3.2, pan, light: 0.5, echo: 1 });
  } },
  leak: { every: [26, 11], play: (kit, at, { random, pan }) => {
    const low = 20 + Math.floor(random() * 4);
    [0, 2, 5].forEach((up, i) => kit.organ({ at: at + i * 0.5, freq: note(low + up), level: 0.03, length: 5, pan: pan * (1 - i * 0.5), light: 0.2, echo: 0.8 }));
  } },
  // ---- Falls towards you: some of it brushes past your ears, and some lands on you. ----
  pastSnow: { every: [7, 1.8], play: (kit, at, { random, pan }) => {
    kit.whoosh({ at, length: 1.5 + random(), from: 500, to: 1300 + 600 * random(), level: 0.02, pan: pan * 0.15, panTo: pan * 1.15, narrow: 1.1, echo: 0.1, peak: 0.7 });
  } },
  pastRain: { every: [2.4, 0.5], play: (kit, at, { random, pan }) => {
    kit.whoosh({ at, length: 0.45 + 0.2 * random(), from: 1500, to: 3600, level: 0.014, pan: pan * 0.2, panTo: pan * 1.15, narrow: 1, echo: 0.1, peak: 0.75 });
  } },
  pastConfetti: { every: [5, 1.3], play: (kit, at, { random, pan }) => {
    for (let i = 0; i < 4; i += 1) kit.whoosh({ at: at + i * 0.13, length: 0.12, from: 1600, to: 2600, level: 0.012 * (0.5 + i / 5), pan: pan * (0.2 + i * 0.3), narrow: 1.2, echo: 0.1, peak: 0.4 });
    if (random() < 0.3) kit.bell({ at: at + 0.5, freq: note(37 + Math.floor(random() * 6)), level: 0.008, pan, light: 0.4, ring: 0.8, echo: 0.6 });
  } },
  // A flake that comes to rest: hardly a sound at all, and a note that melts.
  landSnow: { every: [6, 1.4], play: (kit, at, { random, pan }) => {
    kit.boom({ at, level: 0.018, pan: pan * 0.6, freq: 150, dull: 420, length: 0.18, echo: 0.05 });
    kit.glass({ at: at + 0.03, freq: note(31 + Math.floor(random() * 7)), length: 0.9, level: 0.02, pan: pan * 0.6, light: 0.15, echo: 0.3 });
  } },
  landRain: { every: [2.2, 0.32], play: (kit, at, { random, pan }) => {
    kit.drop({ at, freq: note(28 + Math.floor(random() * 9)), level: 0.03 + 0.02 * random(), pan: pan * 0.7, big: random() * 0.35, echo: 0.12 });
  } },
  landConfetti: { every: [4, 0.9], play: (kit, at, { random, pan }) => {
    kit.tick({ at, level: 0.026, freq: 1100 + 700 * random(), pan: pan * 0.7, echo: 0.05 });
    kit.tick({ at: at + 0.05 + 0.04 * random(), level: 0.013, freq: 1500 + 700 * random(), pan: pan * 0.7, echo: 0.05 });
  } },
  // ---- Falls away from you: it leaves, lower and softer and into the distance. ----
  off: { every: [9, 3], play: (kit, at, { pan }) => {
    kit.whoosh({ at, length: 3, from: 1300, to: 260, level: 0.035, pan: pan * 1.1, panTo: pan * 0.1, narrow: 1.2, echo: 1.4, peak: 0.2 });
  } },
  snow: { every: [16, 5], play: (kit, at, { random, pan }) => {
    kit.bell({ at, freq: note(33 + Math.floor(random() * 6)), level: 0.016, pan, light: 0.2, ring: 2.6, echo: 1.2, attack: 0.05 });
  } },
};

/** Which of those are heard, for weather that flies towards you (falls: 'toward') or away ('away'). lands: 0–1. */
export function flying({ falls, lands = 0, rain = 0, snow = 0, confetti = 0 }) {
  if (falls === 'toward') return { pastSnow: snow, pastRain: rain, pastConfetti: confetti, landSnow: snow * lands, landRain: rain * lands, landConfetti: confetti * lands };
  return falls === 'away' ? { off: Math.max(rain, snow, confetti) } : {};
}

export class Sky {
  constructor(kit) {
    this.kit = kit;
    this.next = {};
  }

  /** weather: how much there is of each effect, 0–1. */
  update(weather, now, calm = false) {
    const { random } = this.kit;
    const all = { ...weather, ...flying(weather) };
    for (const [name, { every: [few, many], play }] of Object.entries(SKY)) {
      const much = all[name] ?? 0;
      if (much < 0.02) {
        delete this.next[name];
        continue;
      }
      const wait = () => (few + (many - few) * Math.sqrt(much)) * between(random, 0.5, 1.5) * (calm ? 1.6 : 1);
      this.next[name] ??= now + wait() * 0.4;
      // After a sleep only one, not all that were missed.
      if (now + 0.3 < this.next[name]) continue;
      play(this.kit, Math.max(now + 0.03, this.next[name]), { random, pan: random() * 1.7 - 0.85 });
      this.next[name] = now + wait();
    }
  }
}

// ---------- text and logos ----------

const ticks = (kit, at, count, gap, level, pan) => {
  const { random } = kit;
  for (let i = 0; i < count; i += 1) {
    kit.tick({ at: at + i * gap * between(random, 0.6, 1.4), level: level * between(random, 0.5, 1), freq: [1300, 1950, 2600, 3900][Math.floor(random() * 4)], pan, echo: 0.3 });
  }
};

/** What each movement sounds like; the names are those of TEXT_EFFECTS, LOGO_EFFECTS and LOGO_MOVES. Not in here: it stays silent. */
const MOVES = {
  // Glass that breaks, and finds itself back together.
  shatter(kit, at, { pan }) {
    const { random } = kit;
    ticks(kit, at, 5, 0.03, 0.05, pan);
    for (let i = 0; i < 6; i += 1) kit.bell({ at: at + 0.02 + i * 0.055, freq: note(43 - i + Math.floor(random() * 2)), level: 0.03 * (1 - i / 9), pan: pan + (random() - 0.5), light: 1, ring: 0.8, echo: 0.9 });
    [36, 38, 40].forEach((up, i) => kit.bell({ at: at + 0.85 + i * 0.07, freq: note(up), level: 0.014, pan, light: 0.4, ring: 1.4, echo: 0.9 }));
  },
  glitch(kit, at, { pan }) {
    const { random } = kit;
    ticks(kit, at, 6, 0.035, 0.035, pan);
    for (let i = 0; i < 3; i += 1) kit.pluck({ at: at + i * 0.05, freq: note(26 + Math.floor(random() * 14)), level: 0.035, pan: -pan, light: 0.9, ring: 0.09, echo: 0.3 });
  },
  pixel(kit, at, { pan, count }) {
    [0, 2, 4].forEach((up, i) => kit.pluck({ at: at + i * 0.06, freq: note(30 + up * (count % 2 ? 1 : -1)), level: 0.04, pan, light: 0.6, ring: 0.12, echo: 0.3 }));
  },
  punch(kit, at, { pan }) {
    kit.boom({ at, level: 0.13, pan, freq: 95, dull: 500, length: 0.5, echo: 0.4 });
  },
  hop(kit, at, { pan, count }) {
    kit.drop({ at, freq: note(count % 2 ? 24 : 26), level: 0.06, pan, big: 0.6, echo: 0.4 });
  },
  dance(kit, at, { pan, count }) {
    kit.wood({ at, freq: note(count % 2 ? 28 : 31), level: 0.05, pan, light: 0.5, ring: 0.5 });
    kit.wood({ at: at + 0.12, freq: note(count % 2 ? 30 : 33), level: 0.025, pan: -pan, light: 0.5, ring: 0.5 });
  },
  jiggle(kit, at, { pan }) {
    [0, 0.09, 0.17].forEach((later, i) => kit.drop({ at: at + later, freq: note(29 + (i % 2)), level: 0.035 / (1 + i), pan: i % 2 ? pan : -pan, big: 0.35, echo: 0.4 }));
  },
  nervous: (kit, at, { pan }) => ticks(kit, at, 9, 0.05, 0.14, pan),
  whirl: (kit, at, { pan }) => kit.whoosh({ at, length: 1.1, from: 350, to: 1700, level: 0.12, pan, peak: 0.3, narrow: 1.4, echo: 0.6 }),
  slices: (kit, at, { pan, count }) => kit.whoosh({ at, length: 0.3, from: count % 2 ? 900 : 2400, to: count % 2 ? 2400 : 900, level: 0.14, pan, peak: 0.3, narrow: 1.6 }),
  ripple: (kit, at, { pan }) => kit.drop({ at, freq: note(30), level: 0.05, pan, big: 0.3, echo: 1 }),
  echo: (kit, at, { pan }) => [0, 0.3, 0.6].forEach((later, i) => kit.thumb({ at: at + later, freq: note(30), level: 0.04 / (1 + i * 1.3), pan: pan * (1 - i), light: 0.4, echo: 0.8 })),
  flicker: (kit, at, { pan }) => ticks(kit, at, 4, 0.04, 0.22, pan),
  // These move once in every four hits.
  flip(kit, at, { pan, count }) {
    if (count % 4 === 1) for (let i = 0; i < 6; i += 1) kit.wood({ at: at + i * 0.09, freq: note(28 + i), level: 0.028, pan: pan + i * 0.1, light: 0.6, ring: 0.3 });
  },
  fall(kit, at, { pan, count }) {
    if (count % 4 !== 1) return;
    const { random } = kit;
    for (let i = 0; i < 7; i += 1) kit.wood({ at: at + 0.28 + random() * 0.6, freq: note(20 + Math.floor(random() * 9)), level: 0.035, pan: pan + random() - 0.5, light: 0.4, ring: 0.35 });
  },
  scramble(kit, at, { pan, count }) {
    if (count % 4 !== 1) return;
    ticks(kit, at, 16, 0.075, 0.018, pan);
    [35, 38].forEach((up, i) => kit.bell({ at: at + 1.3 + i * 0.1, freq: note(up), level: 0.025, pan, light: 0.6, ring: 1.2, echo: 0.8 })); // solved
  },
  // One key of the typewriter; the caller says when.
  typewriter(kit, at, { pan, count }) {
    const { random } = kit;
    kit.tick({ at, level: 0.075 + 0.035 * random(), freq: 1900 + 500 * random(), pan: pan + (count % 12) * 0.05 - 0.3, echo: 0.15 });
    kit.boom({ at, level: 0.04, pan, freq: 180, dull: 900, length: 0.05, echo: 0.1 });
  },
};
MOVES.digital = MOVES.glitch;
MOVES.split = MOVES.glitch;
MOVES.jump = MOVES.hop;
MOVES.bounce = MOVES.hop;

/** For the checks. */
export const MOVE_SOUNDS = Object.keys(MOVES);

const OFTEN = { typewriter: 0.04, flicker: 0.5, glitch: 0.7 }; // how much one of these wears

/**
 * A text may break and mend all day, every other second. Like a clock on the wall it is heard clearly at
 * first, and then only now and then, softer. After some minutes of rest it is new again.
 */
export class Moves {
  constructor(kit) {
    this.kit = kit;
    this.worn = new Map();
    this.last = -1;
  }

  play(kind, { count = 0, pan = 0 }) {
    const move = MOVES[kind];
    const now = this.kit.ctx.currentTime;
    if (!move || now - this.last < 0.03) return;
    const was = this.worn.get(kind) ?? { much: 0, at: now };
    const much = was.much * Math.exp((was.at - now) / 240);
    const heard = much < 6 || this.kit.random() < 0.35;
    this.worn.set(kind, { much: heard ? Math.min(14, much + (OFTEN[kind] ?? 1)) : much, at: now });
    if (!heard) return;
    this.last = now;
    this.kit.out.gain.setTargetAtTime(much < 6 ? 1 : 0.5, now, 0.1);
    move(this.kit, now + 0.01, { count, pan });
  }
}

// ---------- from one look to the next ----------

/** A breath of air: longer and lower when the visual changes, short when only the preset does. */
/** show: nobody pressed anything, and it comes by hundreds of times a day: only a breath. */
export function passing(kit, { visual, calm, show = false }) {
  const at = kit.ctx.currentTime + 0.01;
  const level = (visual ? 0.12 : 0.11) * (calm ? 0.5 : 1) * (show ? 0.4 : 1);
  const length = (visual ? 1.8 : 0.9) * (calm || show ? 1.6 : 1);
  kit.whoosh({ at, length, from: visual ? 240 : 500, to: visual ? 1300 : 1900, level, pan: -0.5, narrow: 0.9, echo: 0.9, peak: 0.6 });
  kit.whoosh({ at: at + 0.12, length, from: visual ? 1500 : 2300, to: visual ? 320 : 700, level: level * 0.7, pan: 0.5, narrow: 0.9, echo: 0.9, peak: 0.45 });
}
