// How it sounds during a show (Kiosk and Performance), which plays for hours with nobody at the menu: looks flow
// into each other, the mood and the energy somebody chose are heard, and what Auto brings in is heard softly.
// Everything here works on top of the menu's sliders; none of them moves.

import { noteToFreq } from './notes.js';

const clamp01 = (value) => Math.max(0, Math.min(1, value));

/**
 * What a mood (MOODS in src/vibes.js) does to the music, 1 is as it always is. full: how much is going on,
 * light: how bright, pace: how fast, choir: how much singing, beat: the steady patterns (0: none).
 * gentle: without the sounds that would startle somebody.
 */
export const MOOD_SOUND = {
  dreamy: { full: 0.85, light: 0.8, pace: 0.85, choir: 1.4, beat: 0, gentle: true },
  nature: { full: 0.95, light: 0.95, pace: 0.9, choir: 0.7, beat: 0, gentle: true },
  space: { full: 0.9, light: 0.75, pace: 0.85, choir: 1.5, beat: 0, gentle: true },
  cozy: { full: 0.9, light: 0.7, pace: 0.9, choir: 0.9, beat: 0, gentle: true },
  elegant: { full: 0.95, light: 1, pace: 0.92, choir: 1, beat: 0.4, gentle: true },
  fresh: { full: 1.05, light: 1.2, pace: 1, choir: 1.1, beat: 0.5, gentle: true },
  playful: { full: 1.1, light: 1.15, pace: 1.08, choir: 0.7, beat: 1 },
  party: { full: 1.25, light: 1.15, pace: 1.12, choir: 0.5, beat: 1 },
  future: { full: 1.05, light: 0.95, pace: 1, choir: 0.8, beat: 1 },
  hypnotic: { full: 1, light: 0.8, pace: 0.9, choir: 1.3, beat: 0.7 },
};
const PLAIN_MOOD = { full: 1, light: 1, pace: 1, choir: 1, beat: 1 };

/** The same for the energy (ENERGIES in src/vibes.js). */
export const ENERGY_SOUND = {
  slow: { full: 0.9, pace: 0.88, beat: 0.4, gentle: true },
  medium: { full: 1, pace: 1, beat: 0.8 },
  lively: { full: 1.15, pace: 1.1, beat: 1 },
};

/** A new look in a show starts with this much of its music: it takes over from one that had grown. */
const STARTS_WITH = 0.45;
/** Some visuals have hardly any chords under their tunes. In a show there is always a bit of a carpet, or it falls silent. */
const CARPET = 0.85;

/** world as the engine has it, with what the show makes of it. Without a show it stays what it is. */
export function forShow(world) {
  if (!world.show) return world;
  const mood = MOOD_SOUND[world.show.mood] ?? PLAIN_MOOD;
  const energy = ENERGY_SOUND[world.show.energy] ?? ENERGY_SOUND.medium;
  return {
    ...world,
    full: clamp01(world.full * mood.full * energy.full),
    choir: clamp01(world.choir * mood.choir),
    light: world.light * mood.light,
    pace: mood.pace * energy.pace,
    beat: mood.beat * energy.beat,
    gentle: Boolean(mood.gentle || energy.gentle),
    from: STARTS_WITH,
    carpet: CARPET,
  };
}

/** How one soundscape makes way for the next. rise, fade: seconds. first: how soon the first chord is there (undefined: as slowly as every chord). tune: when the first tune may come. */
export const CUT = { rise: 1.2, hold: 0, fade: 1.4, gone: 9, tune: 5, greet: 1 };
export const FLOW = { rise: 2, hold: 1.5, fade: 2.4, gone: 18, first: 1.8, tune: 3, greet: 0.6 };

/** Auto brings in a slider or takes one back (src/fewAtATime.js). Seconds between two that are heard. */
export const JOIN_GAP = { comes: 11, leaves: 24 };

/** Two or three soft notes of the chord that plays now: up when something comes in, down when it leaves. */
export function joinIn(kit, { comes, family, root, light, calm }) {
  const at = kit.ctx.currentTime + 0.05;
  const side = kit.random() < 0.5 ? -1 : 1;
  const level = calm ? 0.6 : 1;
  const freq = (up) => noteToFreq(28 + root + up);
  if (!comes) {
    [4, 0].forEach((up, i) => kit.glass({ at: at + i * 0.9, freq: freq(up), length: 2.6, level: 0.014 * level, pan: side * (0.3 + 0.3 * i), light: light * 0.5, echo: 1 }));
    return;
  }
  // Something new to see sings a little more than a light or a color that only tints what is there.
  const steps = { guest: [0, 4, 9], shape: [0, 2, 4], light: [7, 9], color: [2, 4], move: [0, 4] }[family] ?? [0, 4];
  steps.forEach((up, i) => kit.glass({ at: at + i * 0.55, freq: freq(up), length: 3, level: (0.024 - 0.003 * i) * level, pan: side * (0.6 - 0.5 * i), light, echo: 1 }));
}
