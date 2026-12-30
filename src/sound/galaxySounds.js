// What the galaxies of Particles sound like (src/galaxies.js). They share one place, the soundscape `galaxy`
// in soundscapes.js, and each kind changes in it what makes that kind special: a ring goes round you, a star
// ball glitters, jets rush up and down, and two that meet sing to each other.
//
// On a Galaxy Tour the tune travels along: every galaxy plays the same one on its own instrument.

/** By the name in GALAXIES. The words are those of a recipe in soundscapes.js; orbit: the roll goes round you once in so many notes. */
export const GALAXY_KINDS = {
  Spiral: { pad: 'strings', high: 2, under: 0.5, tune: 'harp', light: 0.55, roll: { what: 'harp', shape: 'circle', step: 0.3, level: 0.9, high: 5 }, orbit: 20 },
  'Grand spiral': { home: 'A', roads: ['A', 'F', 'C', 'G'], pad: 'strings', high: -4, under: 1, tune: 'flute', light: 0.45, roll: { what: 'thumb', shape: 'up', step: 0.55, level: 0.9, high: -2 }, orbit: 16 },
  // Its bar swings round: low on one side, high on the other.
  'Barred spiral': { home: 'G', roads: ['G', 'C', 'A', 'D'], pad: 'organ', high: -2, under: 0.6, tune: 'wood', light: 0.45, busy: 1, roll: { what: 'wood', shape: 'pulse', step: 0.38, level: 0.9, high: -3 }, orbit: 2 },
  Feathery: { home: 'F', roads: ['F', 'C', 'A', 'G'], pad: 'sing', high: 6, under: 0, tune: 'flute', light: 0.6, air: { space: 0.3, wind: 0.5 }, now: [{ what: 'gust', every: [5, 12] }] },
  // Nothing in the middle, so nothing deep: only the ring, all the way round.
  Ring: { home: 'C', roads: ['C', 'A', 'F', 'G'], pad: 'glass', high: 2, under: 0, carpet: 0.5, tune: 'bell', light: 0.55, roll: { what: 'bell', shape: 'circle', step: 0.4, level: 1, high: 4 }, orbit: 10 },
  Wheel: { home: 'G', roads: ['G', 'D', 'C', 'A'], pad: 'organ', high: 3, under: 0.3, carpet: 0.6, tune: 'pluck', light: 0.55, busy: 0.9, roll: { what: 'pluck', shape: 'skip', step: 0.2, level: 0.7, high: 0 }, orbit: 8 },
  Sombrero: { home: 'E', roads: ['E', 'C', 'D', 'A'], pad: 'sing', high: -7, under: 1.5, tune: 'reed', light: 0.25, busy: 0.8, now: [{ what: 'gong', every: [12, 26] }] },
  'Star ball': { home: 'C', roads: ['C', 'F', 'A', 'G'], pad: 'glass', high: 11, under: 0, carpet: 0.6, tune: 'bell', light: 0.95, busy: 0.6, air: { space: 0.25 }, now: [{ what: 'glint', every: [1.8, 5] }] },
  'Two meeting': { home: 'A', roads: ['A', 'C', 'F', 'D'], pad: 'strings', high: 0, under: 0.7, carpet: 0.6, tune: 'sing', light: 0.45, busy: 0.4, air: { space: 0.4, pull: 1 }, now: [{ what: 'callAnswer', every: [5, 11] }] },
  'With jets': { home: 'E', roads: ['E', 'A', 'D', 'C'], pad: 'glass', high: 0, under: 1.3, tune: 'keys', light: 0.5, air: { space: 0.3, jets: 1 }, now: [{ what: 'jet', every: [5, 11] }, { what: 'pulsar', every: [8, 18] }] },
  'Star cloud': { home: 'F', roads: ['F', 'A', 'C', 'G'], pad: 'pad', high: 5, under: 0.2, tune: 'glass', light: 0.5, busy: 0.6, air: { space: 0.3, snow: 0.8 }, now: [{ what: 'starBorn', every: [3, 8] }] },
};
