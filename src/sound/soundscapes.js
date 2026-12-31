// The soundscape that belongs to each visual, and the little composer that plays it.
//
// Nothing is a recording or a loop. The composer picks the next chord, sings or strikes short tunes,
// remembers them, and brings them back changed. Three things make it grow:
// - time: a visual starts with one deep note. In the first minutes chords, tunes and singing join in,
//   and after that it swells and calms down again, never twice the same.
// - people: every click makes it livelier for a while.
// - memory: what people play by clicking is remembered, and comes back in the tunes.

import { CUT, FLOW } from './showSound.js';
import { CALM_SOUND } from '../calmMode.js';
import { seededRandom } from '../seed.js';
import { GALAXY_KINDS } from './galaxySounds.js';
import { HOMES, nextChord, noteToFreq, safeIndex, safeStep } from './notes.js';

/**
 * One recipe for each visual (a visual without one gets PLAIN):
 * home     the home note, which sets the mood (src/sound/notes.js)
 * roads    the chords it may go to from there, as note names
 * chord    seconds per chord
 * pad      what holds the chords: pad, strings, organ, glass or sing
 * high     how many notes higher (or lower) the chords lie. 7 is an octave
 * under    the deep note under it all, 0 to 1. Small and light things have none
 * carpet   how loud the chords are next to the rest, 1 is normal
 * tune     what plays the tunes and answers clicks: bell, harp, wood, glass, drop, sing, flute, reed, thumb, keys or pluck
 * light    0 dark to 1 bright
 * busy     how often tunes come, 1 is normal
 * roll     a pattern that keeps turning while the picture does: { what, shape (SHAPES), step: seconds
 *          per note, level, high }. With a beat it plays on every step-th sixteenth instead
 * air      the sounds of the place that are always there (AIRS), each with its loudness
 * now      sounds that come by now and then: { what, every: [seconds, seconds] } (SOUNDS_BY)
 * by       in `now`: only as much as the picture has of it (SCENES in pictureNow.js), such as birds by day
 * airBy    the same for the air; lightBy: the same for how bright it sounds
 * usual    how much there is of those when nobody says: another visual with this mood, and the checks
 * orbit    the roll goes round you once in this many notes
 * beat     a quiet steady pattern, for the visuals that run like a machine or a dance
 *
 * Two visuals should never sound like each other: scripts/sound-check.mjs compares them.
 */
const PLAIN = { mood: 'Open sky', home: 'C', roads: ['C', 'A', 'F', 'G'], chord: 14, pad: 'pad', high: 0, under: 0.6, carpet: 1, tune: 'bell', light: 0.5, busy: 1, air: {} };

export const SOUNDSCAPES = {
  // Lines & threads
  spocks: { mood: 'Slow spirals', home: 'A', roads: ['A', 'F', 'C', 'G'], pad: 'strings', carpet: 0.7, tune: 'glass', light: 0.5, roll: { what: 'harp', shape: 'circle', step: 0.36, level: 1, high: 0 }, air: {} },
  spiro: { mood: 'Music box', home: 'C', roads: ['C', 'F', 'A', 'G'], chord: 12, pad: 'glass', high: 7, under: 0, carpet: 0.5, tune: 'bell', light: 0.7, busy: 1.3, roll: { what: 'bell', shape: 'skip', step: 0.3, level: 0.9, high: 14 }, air: {} },
  knot: { mood: 'Endless knot', home: 'D', roads: ['D', 'A', 'C', 'G'], pad: 'strings', high: -3, under: 1, tune: 'reed', light: 0.35, busy: 1.8, air: {} },
  lace: { mood: 'Fine threads', home: 'F', roads: ['F', 'C', 'A', 'G'], pad: 'glass', high: 7, under: 0, carpet: 0.5, tune: 'flute', light: 0.7, busy: 0.8, roll: { what: 'harp', shape: 'wave', step: 0.17, level: 0.8, high: 9 }, air: {} },
  ribbons: { mood: 'Silk in the wind', home: 'F', roads: ['F', 'G', 'A', 'C'], pad: 'strings', high: 5, under: 0.3, tune: 'flute', light: 0.6, air: { wind: 0.6 }, now: [{ what: 'gust', every: [9, 22] }] },
  starspin: { mood: 'Star dance', home: 'G', roads: ['G', 'F', 'C', 'D'], chord: 10, pad: 'organ', carpet: 0.6, under: 0.3, tune: 'bell', light: 0.7, busy: 1.4, roll: { what: 'pluck', shape: 'skip', step: 0.24, level: 0.7, high: 5 }, air: {}, now: [{ what: 'star', every: [10, 28] }] },
  flow: { mood: 'Slow current', home: 'D', roads: ['D', 'G', 'A', 'C'], chord: 16, pad: 'organ', high: 2, tune: 'flute', light: 0.4, busy: 0.8, air: { stream: 0.5, wind: 0.35 }, now: [{ what: 'gust', every: [12, 30] }] },
  // Patterns
  kaleido: { mood: 'Glass garden', home: 'C', roads: ['C', 'A', 'F', 'D'], chord: 11, pad: 'glass', high: 9, under: 0, carpet: 0.6, tune: 'bell', light: 0.9, busy: 1, roll: { what: 'thumb', shape: 'circle', step: 0.22, level: 0.8, high: 9 }, air: {}, now: [{ what: 'glint', every: [4, 11] }] },
  mandala: { mood: 'Temple', home: 'D', roads: ['D', 'C', 'D', 'A'], chord: 20, pad: 'sing', high: -5, under: 1.2, tune: 'bell', light: 0.25, busy: 0.6, air: {}, now: [{ what: 'gong', every: [20, 44] }] },
  layers: { mood: 'Rings on water', home: 'A', roads: ['A', 'C', 'F', 'G'], pad: 'glass', high: 4, under: 0.2, tune: 'drop', light: 0.6, roll: { what: 'drop', shape: 'wave', step: 0.5, level: 0.9, high: 3 }, air: { stream: 0.45 } },
  fractals: { mood: 'Endless stairs', home: 'E', roads: ['E', 'A', 'C', 'F'], chord: 18, pad: 'strings', high: 5, under: 0.7, tune: 'glass', light: 0.45, roll: { what: 'thumb', shape: 'up', step: 0.42, level: 0.8, high: 2 }, air: { space: 0.4 }, now: [{ what: 'climb', every: [16, 36] }] },
  illusions: { mood: 'Strange clock', home: 'E', roads: ['E', 'F', 'E', 'A'], chord: 12, pad: 'organ', high: 5, under: 0, carpet: 0.6, tune: 'reed', light: 0.5, air: {}, beat: { bpm: 60, wood: '1...1...1...1.2.', tick: '1...2...1...2...', level: 0.8 } },
  coderain: { mood: 'Inside the machine', home: 'E', roads: ['E', 'C', 'E', 'D'], chord: 14, pad: 'glass', high: -2, under: 0.35, carpet: 0.7, tune: 'pluck', light: 0.55, busy: 0.6, roll: { what: 'pluck', shape: 'down', step: 0.13, level: 0.45, high: 12 }, air: { machine: 0.8 }, now: [{ what: 'data', every: [3, 9] }] },
  // Places to travel through
  wormhole: { mood: 'Between the stars', home: 'A', roads: ['A', 'F', 'D', 'C'], chord: 18, pad: 'pad', high: -5, under: 1.4, tune: 'glass', light: 0.3, busy: 0.6, air: { space: 1 }, now: [{ what: 'pass', every: [6, 16] }] },
  tunnel: { mood: 'Night drive', home: 'A', roads: ['A', 'F', 'C', 'G'], chord: 9.6, pad: 'pad', under: 0.8, carpet: 0.7, tune: 'keys', light: 0.6, roll: { what: 'pluck', shape: 'pulse', step: 2, level: 1, high: -5 }, air: { machine: 0.4 }, now: [{ what: 'pass', every: [7, 18] }], beat: { bpm: 100, thump: '1.......1.......', tick: '..1...1...1...12', level: 0.9 } },
  mirrors: { mood: 'Hall of mirrors', home: 'F', roads: ['F', 'E', 'A', 'C'], chord: 17, pad: 'glass', high: 9, under: 0.3, tune: 'thumb', light: 0.7, busy: 1.2, air: { space: 0.4 }, now: [{ what: 'twins', every: [4, 12] }] },
  blocks: { mood: 'Moving stone', home: 'D', roads: ['D', 'F', 'C', 'A'], chord: 9.6, pad: 'strings', high: -4, under: 0.7, carpet: 0.7, tune: 'wood', light: 0.35, busy: 1.2, roll: { what: 'wood', shape: 'skip', step: 2, level: 0.8, high: -4 }, air: { machine: 0.35 }, beat: { bpm: 75, thump: '1.....1...1.....', wood: '..1..1....1..1.2', level: 1 }, now: [{ what: 'grind', every: [7, 18] }] },
  cave: { mood: 'Under the mountain', home: 'E', roads: ['E', 'C', 'A', 'D'], chord: 22, pad: 'sing', high: -3, under: 1, carpet: 0.8, tune: 'drop', light: 0.25, busy: 0.7, air: { cave: 1 }, now: [{ what: 'drip', every: [1.5, 6] }] },
  // Nature & scenes
  aurora: { mood: 'Northern night', home: 'F', roads: ['F', 'C', 'G', 'A'], chord: 20, pad: 'sing', high: 7, under: 0.4, tune: 'glass', light: 0.65, busy: 0.6, air: { wind: 0.7 }, now: [{ what: 'star', every: [14, 40] }] },
  fireworks: { mood: 'Festival night', home: 'G', roads: ['G', 'C', 'F', 'D'], chord: 12, pad: 'organ', carpet: 0.6, under: 0.3, tune: 'reed', light: 0.6, busy: 1.8, air: { crickets: 1 }, now: [{ what: 'farBurst', every: [4, 13] }] },
  particles: { mood: 'Dust in the light', home: 'D', roads: ['D', 'A', 'F', 'C'], pad: 'glass', high: 4, under: 0.2, carpet: 0.6, tune: 'harp', light: 0.6, busy: 1, roll: { what: 'thumb', shape: 'wave', step: 0.16, level: 0.7, high: 5 }, air: { embers: 0.6 }, now: [{ what: 'gust', every: [9, 22] }] },
  // Particles while they are a galaxy; each kind has its own changes in galaxySounds.js.
  galaxy: { mood: 'Among the galaxies', home: 'D', roads: ['D', 'A', 'F', 'C'], chord: 15, pad: 'strings', high: 2, under: 0.8, tune: 'glass', light: 0.5, busy: 0.7, air: { space: 0.6 }, now: [{ what: 'star', every: [12, 30] }] },
  rain: { mood: 'Warm inside', home: 'A', roads: ['A', 'F', 'C', 'E'], chord: 16, pad: 'pad', under: 0.5, carpet: 0.7, tune: 'keys', light: 0.4, busy: 1.3, air: { rain: 1 }, now: [{ what: 'drip', every: [3, 10] }] },
  jelly: { mood: 'Under the sea', home: 'F', roads: ['F', 'A', 'C', 'D'], chord: 19, pad: 'sing', under: 0.7, tune: 'glass', light: 0.35, busy: 0.7, roll: { what: 'glass', shape: 'wave', step: 0.9, level: 0.7, high: 6 }, air: { deepSea: 1 }, now: [{ what: 'bubbles', every: [4, 11] }, { what: 'whale', every: [30, 70] }] },
  smoke: { mood: 'Smoky room', home: 'A', roads: ['A', 'D', 'F', 'E'], chord: 17, pad: 'pad', high: -3, under: 0.8, tune: 'reed', light: 0.2, busy: 0.8, air: { embers: 0.5, wind: 0.2 }, now: [{ what: 'gust', every: [8, 20] }] },
  // Solarpunk
  skygarden: { mood: 'Islands in the wind', home: 'G', roads: ['G', 'C', 'A', 'F'], chord: 16, pad: 'glass', high: 3, under: 0.2, carpet: 0.6, tune: 'flute', light: 0.7, busy: 1.2, roll: { what: 'harp', shape: 'up', step: 0.48, level: 0.7, high: 7 }, lightBy: 'day', air: { wind: 0.5, stream: 0.4, crickets: 0.4 }, airBy: { wind: 'wind', stream: 'falls', crickets: 'night' }, usual: { night: 0, falls: 0.75, ships: 0, seeds: 0, mill: 0.5 },
    now: [{ what: 'bird', every: [6, 16], by: 'birds' }, { what: 'gust', every: [12, 28], by: 'wind' }, { what: 'mill', every: [7, 16], by: 'mill' }, { what: 'ship', every: [14, 32], by: 'ships' }, { what: 'glint', every: [7, 16], by: 'seeds' }] },
  sunwindow: { mood: 'Light through glass', home: 'C', roads: ['C', 'F', 'G', 'A'], chord: 21, pad: 'organ', high: 0, under: 0.9, carpet: 0.9, tune: 'glass', light: 0.55, busy: 0.8, roll: { what: 'bell', shape: 'wave', step: 1.1, level: 0.5, high: 11 }, lightBy: 'day', air: {}, now: [{ what: 'glint', every: [4, 12], by: 'shimmer' }], usual: { shimmer: 0.4 } },
  gardentown: { mood: 'Market garden', home: 'F', roads: ['F', 'C', 'D', 'G'], chord: 12, pad: 'strings', high: 1, under: 0.3, carpet: 0.5, tune: 'thumb', light: 0.6, busy: 1.6, roll: { what: 'wood', shape: 'circle', step: 0.32, level: 0.7, high: 5 }, lightBy: 'day', air: { stream: 0.5, crickets: 0.5 }, airBy: { stream: 'water', crickets: 'night' }, usual: { night: 0.6, water: 0.7, balloons: 0, lamps: 0, clouds: 0 },
    now: [{ what: 'bird', every: [5, 14], by: 'birds' }, { what: 'burner', every: [8, 20], by: 'balloons' }, { what: 'glint', every: [5, 13], by: 'lamps' }, { what: 'gust', every: [12, 28], by: 'clouds' }] },
  // Scenery to put on top
  landscape: { mood: 'Morning hills', home: 'C', roads: ['C', 'G', 'F', 'A'], chord: 18, pad: 'strings', high: 2, under: 0.4, tune: 'flute', light: 0.6, busy: 1, air: { wind: 0.4 }, now: [{ what: 'bird', every: [3, 11] }] },
  city: { mood: 'City at night', home: 'D', roads: ['D', 'G', 'C', 'A'], chord: 12.8, pad: 'pad', high: 4, under: 0.4, carpet: 0.7, tune: 'keys', light: 0.5, busy: 1.6, air: { city: 0.8 }, now: [{ what: 'pass', every: [8, 22] }], beat: { bpm: 75, thump: '1.........1.....', tick: '1.2.1.2.1.2.1.22', level: 0.5 } },
  // The City with the towers of the future. It has no roll: the buildings that rise and sink make the pattern (sceneSounds.js).
  skycity: { mood: 'City of the future', home: 'A', roads: ['A', 'F', 'G', 'D'], chord: 15, pad: 'pad', high: 1, under: 1, carpet: 0.9, tune: 'pluck', light: 0.6, busy: 0.7, air: { city: 0.4, machine: 0.6 }, now: [{ what: 'flyby', every: [3, 8], by: 'traffic' }, { what: 'glint', every: [8, 20], by: 'lamps' }], usual: { traffic: 0.4, lamps: 0.4 } },
  water: { mood: 'By the lake', home: 'C', roads: ['C', 'F', 'A', 'G'], chord: 18, pad: 'pad', under: 0.3, carpet: 0.8, tune: 'harp', light: 0.5, busy: 0.7, roll: { what: 'harp', shape: 'wave', step: 0.6, level: 0.7, high: -3 }, air: { sea: 0.5 }, now: [{ what: 'bird', every: [12, 34] }] },
  // Liquid & living
  metaballs: { mood: 'Lava lamp', home: 'C', roads: ['C', 'D', 'F', 'A'], chord: 13, pad: 'organ', high: -3, under: 0.8, tune: 'keys', light: 0.35, busy: 1, air: {}, now: [{ what: 'bloop', every: [2, 6] }] },
  marble: { mood: 'Ink in water', home: 'D', roads: ['D', 'F', 'A', 'G'], chord: 17, pad: 'strings', high: 4, under: 0.2, carpet: 0.8, tune: 'harp', light: 0.5, air: { stream: 0.9 }, now: [{ what: 'drip', every: [4, 12] }] },
  reaction: { mood: 'Growing coral', home: 'F', roads: ['F', 'D', 'C', 'A'], chord: 18, pad: 'glass', high: 5, under: 0.2, tune: 'wood', light: 0.45, roll: { what: 'wood', shape: 'up', step: 0.28, level: 0.7, high: 2 }, air: { deepSea: 0.35, stream: 0.25 }, now: [{ what: 'bubbles', every: [9, 24] }] },
  life: { mood: 'Tiny city', home: 'C', roads: ['C', 'D', 'G', 'A'], chord: 11, pad: 'organ', high: 9, under: 0, carpet: 0.45, tune: 'wood', light: 0.7, busy: 1.8, air: {}, now: [{ what: 'chatter', every: [2, 6] }] },
  cyclic: { mood: 'Color waves', home: 'G', roads: ['G', 'A', 'C', 'F'], chord: 10, pad: 'pad', high: 5, under: 0.4, carpet: 0.6, tune: 'bell', light: 0.8, busy: 1, roll: { what: 'pluck', shape: 'up', step: 0.18, level: 0.9, high: 7 }, air: {}, now: [{ what: 'climb', every: [10, 24] }] },
  // Objects & crystals
  orb: { mood: 'Lonely planet', home: 'A', roads: ['A', 'E', 'F', 'C'], chord: 20, pad: 'pad', under: 1, carpet: 0.6, tune: 'sing', light: 0.4, busy: 1.1, air: { space: 0.7 }, now: [{ what: 'star', every: [20, 50] }] },
  gears: { mood: 'Clockmaker', home: 'D', roads: ['D', 'A', 'G', 'C'], chord: 9.6, pad: 'organ', high: 2, under: 0.4, carpet: 0.5, tune: 'bell', light: 0.5, busy: 1.2, roll: { what: 'thumb', shape: 'skip', step: 2, level: 0.7, high: 0 }, air: { machine: 0.6 }, airBy: { machine: 'metal' }, beat: { bpm: 75, tick: '1.2.1.2.1.2.1.2.', wood: '1.......1.....1.', level: 1.4 }, now: [{ what: 'pencil', every: [1.2, 3], by: 'drawing' }, { what: 'ratchet', every: [8, 20], by: 'metal' }, { what: 'planet', every: [5, 12], by: 'planets' }, { what: 'rack', every: [7, 16], by: 'racks' }, { what: 'steam', every: [6, 14], by: 'steam' }, { what: 'glint', every: [7, 18], by: 'jewels' }, { what: 'windUp', every: [6, 15], by: 'toy' }, { what: 'plotter', every: [4, 11], by: 'computer' }, { what: 'pencil', every: [7, 16], by: 'paper' }, { what: 'sheet', every: [16, 36], by: 'paper' }], usual: { drawing: 0, metal: 1, jewels: 0, toy: 0, computer: 0, paper: 0, planets: 0, racks: 0, steam: 0, ovals: 0, tick: 0 } },
  frost: { mood: 'First ice', home: 'E', roads: ['E', 'A', 'C', 'G'], chord: 18, pad: 'glass', high: 12, under: 0, tune: 'bell', light: 0.95, busy: 0.7, air: { wind: 0.5 }, now: [{ what: 'glint', every: [6, 18] }, { what: 'crack', every: [5, 16] }] },
  gem: { mood: 'Inside a crystal', home: 'F', roads: ['F', 'G', 'A', 'C'], chord: 17, pad: 'strings', high: 9, under: 0.3, tune: 'glass', light: 0.8, busy: 1.2, air: {}, now: [{ what: 'glint', every: [4, 12] }] },
  // Music
  spectrum: { mood: 'Quiet club', home: 'A', roads: ['A', 'F', 'G', 'C'], chord: 9.6, pad: 'pad', under: 1, carpet: 0.6, tune: 'keys', light: 0.6, busy: 1.2, roll: { what: 'pluck', shape: 'pulse', step: 1, level: 0.7, high: 2 }, air: {}, beat: { bpm: 100, thump: '1...1...1...1...', tick: '..1...1...1...1.', wood: '...1..1....1..1.', level: 1.4 } },
};

/** Decibels that make every soundscape seem as loud as the others (measured by scripts/sound-check.mjs). */
const LOUDER = {
  spocks: 0.9, spiro: 1.1, knot: 5.3, ribbons: 0.7, starspin: 4.4, mandala: 3.4, layers: -1.3, fractals: -1.8,
  illusions: 4.4, coderain: 1.6, wormhole: -4.1, tunnel: 2.2, mirrors: -1.1, blocks: 3.5, cave: 3.1, aurora: -3,
  fireworks: 4, particles: 2.7, rain: 2.2, jelly: -3.8, smoke: 5.7, city: -0.9, water: -3.5, metaballs: 3.6,
  skygarden: -0.8, sunwindow: -0.4, gardentown: 0.3,
  marble: -6, reaction: -1.1, life: 4.9, cyclic: 1.6, gears: 2.7, frost: -1.4, gem: -1.7, spectrum: 1.4,
  galaxy: -1, 'galaxy Spiral': 1.2, 'galaxy Grand spiral': 1.3, 'galaxy Barred spiral': 1.5, 'galaxy Feathery': -3, 'galaxy Ring': 3.2, 'galaxy Wheel': 3,
  'galaxy Sombrero': 1.2, 'galaxy Star ball': 1.5, 'galaxy Two meeting': 1.4, 'galaxy With jets': 0.8, 'galaxy Star cloud': 0,
};

/** The orders in which a roll walks over the notes of the chord, counted from the lowest. */
const SHAPES = {
  up: [0, 1, 2, 3, 4, 5, 6, 7],
  down: [7, 6, 4, 5, 3, 2, 1, 0],
  circle: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1],
  wave: [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1],
  skip: [0, 3, 1, 4, 2, 5, 3, 1],
  pulse: [0, 0, 3, 0, 2, 0, 4, 2],
};
/** The chord as a ladder: its three notes, again and again, an octave higher each time. */
const rung = (n) => 7 * Math.floor(n / 3) + [0, 2, 4][n % 3];

/** kind: which galaxy, for the soundscape `galaxy`. */
export const recipeFor = (visual, kind) => ({ ...PLAIN, ...SOUNDSCAPES[visual], ...(visual === 'galaxy' ? GALAXY_KINDS[kind] : null) });
const louder = (visual, kind) => 10 ** ((LOUDER[visual === 'galaxy' && kind ? `galaxy ${kind}` : visual] ?? 0) / 20);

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
  snow: { noise: 'soft', filters: [['bandpass', 1500, 0.4]], level: 0.05, wave: [0.05, 0.5] }, // the hush of falling snow
  confetti: { noise: 'white', filters: [['highpass', 3000, 0.3]], level: 0.006, wave: [0.11, 0.5], extra: ['paper', 0.45] },
  stream: { noise: 'white', filters: [['bandpass', 900, 0.5]], level: 0.035, wave: [0.13, 0.25], extra: ['bubbles', 0.7] },
  cave: { noise: 'deep', filters: [['lowpass', 260, 0.9]], level: 0.24, wave: [0.041, 0.4] },
  space: { noise: 'soft', filters: [['bandpass', 210, 2.5]], level: 0.4, wave: [0.037, 0.55], sweep: [0.023, 120] },
  jets: { noise: 'white', filters: [['bandpass', 620, 1.8]], level: 0.07, wave: [0.19, 0.3], sweep: [0.083, 420] }, // two beams that never stop
  pull: { noise: 'soft', filters: [['bandpass', 130, 3]], level: 0.5, wave: [0.31, 0.8] }, // two galaxies that tug at each other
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
/** How much there is now of something in the picture, 0 to 1: `by` in a recipe, and what `scene` says about it. */
const muchOf = ({ by }, scene, recipe) => (by ? clamp01(scene?.[by] ?? recipe.usual?.[by] ?? 1) : 1);

/** The sounds of a place, as loud as the picture asks for. */
export function airOf(recipe, scene) {
  const by = recipe.airBy ?? {};
  return Object.fromEntries(Object.entries(recipe.air).map(([name, level]) => [name, level * muchOf({ by: by[name] }, scene, recipe)]));
}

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
  gust: (kit, at, { pan }) => kit.whoosh({ at, length: 3.5, from: 250, to: 900, level: 0.035, pan, panTo: -pan * 0.6, narrow: 1.6, echo: 0.5 }),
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
  // Two galaxies: one calls on the left, the other answers on the right. The closer they are, the closer their
  // notes, and near each other they end on the same one.
  callAnswer: (kit, at, { random, near = 0.5 }) => {
    const middle = 29 + Math.floor(random() * 3);
    const apart = Math.round(4 * (1 - near));
    [[0.85, 2], [-0.85, -2], [0.6, 1], [-0.6, -1], [0.35, 0], [-0.35, 0]].forEach(([side, up], i) => {
      const place = middle + up + Math.sign(side) * apart;
      const about = { at: at + i * 0.85, freq: noteToFreq(safeStep(place)), length: 1, light: 0.4, pan: -side * (1 - 0.6 * near), echo: 1, attack: 0.18 };
      if (side > 0) kit.flute({ ...about, level: 0.034 });
      else kit.reed({ ...about, level: 0.026 });
    });
  },
  // Out of the middle both ways: one beam up, one down.
  jet: (kit, at, { random }) => {
    const low = 23 + Math.floor(random() * 4);
    kit.whoosh({ at, length: 3.2, from: 260, to: 2300, level: 0.045, pan: 0, panTo: 0.8, narrow: 1.8, echo: 0.9, peak: 0.35 });
    kit.whoosh({ at: at + 0.15, length: 3.2, from: 900, to: 170, level: 0.04, pan: 0, panTo: -0.8, narrow: 1.8, echo: 0.9, peak: 0.35 });
    for (let i = 0; i < 6; i += 1) kit.glass({ at: at + 0.3 + i * 0.22, freq: noteToFreq(safeStep(low + i * 2)), length: 1, level: 0.024 * (1 - i / 9), pan: i * 0.14, light: 0.6, echo: 1 });
  },
  // The star in the middle that turns like a lighthouse: always exactly in time, and softly gone again.
  pulsar: (kit, at, { home, pan }) => {
    for (let i = 0; i < 9; i += 1) {
      const loud = Math.sin(((i + 0.7) / 9.4) * Math.PI);
      kit.thumb({ at: at + i * 0.5, freq: noteToFreq(home + 21), level: 0.034 * loud, pan: pan * 0.5, light: 0.2, ring: 0.5, echo: 0.8, attack: 0.02 });
    }
  },
  // A cloud lights up from inside: a note that swells, and a star on top of it.
  starBorn: (kit, at, { pan, light, random }) => {
    const step = 27 + Math.floor(random() * 7);
    kit.glass({ at, freq: noteToFreq(safeStep(step)), length: 2.6, level: 0.04, pan, light: 0.3, echo: 1 });
    kit.bell({ at: at + 1.5, freq: noteToFreq(safeStep(step + 5)), level: 0.02, pan, light, ring: 2.4, echo: 1.1, attack: 0.03 });
  },
  bird: (kit, at, { pan, random }) => {
    const base = 1900 + random() * 1500;
    const song = Array.from({ length: 2 + Math.floor(random() * 3) }, () => [0.85 + random() * 0.4, 0.9 + random() * 0.5]);
    for (let again = 0; again < 1 + random() * 2; again += 1) {
      song.forEach(([a, b], i) => kit.slide({ at: at + again * 0.95 + i * 0.17, from: base * a, to: base * b, length: 0.11, level: 0.014, pan, echo: 0.8, peak: 0.4 }));
    }
  },
  // The same sparkle left and right, one after the other, each time a little softer.
  twins: (kit, at, { light, random }) => {
    const top = 33 + Math.floor(random() * 6);
    const notes = [0, 2, 3].map((up) => top + up + Math.floor(random() * 2));
    for (let i = 0; i < 4; i += 1) {
      notes.forEach((step, k) => kit.bell({ at: at + i * 0.62 + k * 0.1, freq: noteToFreq(safeStep(step)), level: 0.036 * 0.6 ** i, pan: i % 2 ? 0.85 : -0.85, light, ring: 1.4, echo: 1 }));
    }
  },
  // One big stone pushes past another.
  grind: (kit, at, { pan, random }) => {
    const length = 1.2 + random();
    kit.whoosh({ at, length, from: 190, to: 110, level: 0.16, pan, narrow: 2.2, echo: 0.8, peak: 0.6 });
    kit.boom({ at: at + length, level: 0.11, pan, freq: 62, dull: 300, length: 0.7, echo: 0.8 });
  },
  ratchet: (kit, at, { pan, random }) => {
    const count = 7 + Math.floor(random() * 6);
    for (let i = 0; i < count; i += 1) kit.tick({ at: at + i * 0.075 + i * i * 0.004, level: 0.035, freq: 1700 + i * 60, pan, echo: 0.4 });
    kit.wood({ at: at + count * 0.075 + count * count * 0.004 + 0.06, freq: 147, level: 0.05, pan, ring: 0.4 });
  },
  // A pencil on paper: a few strokes, now and then a long one along a ruler.
  pencil: (kit, at, { pan, random }) => {
    const ruler = random() < 0.35;
    for (let i = 0, t = 0; i < (ruler ? 1 : 2 + random() * 4); i += 1) {
      const length = ruler ? 0.7 + random() * 0.6 : 0.1 + random() * 0.2;
      const from = 1900 + random() * 900;
      kit.whoosh({ at: at + t, length, from, to: from * (i % 2 ? 0.75 : 1.3), level: ruler ? 0.012 : 0.016, pan: pan * 0.5 - 0.1, panTo: pan * 0.5 + 0.1, narrow: 0.9, echo: 0.15, peak: 0.3 });
      t += length + 0.05 + random() * 0.12;
    }
  },
  // A wooden toy is wound up, and hops off.
  windUp: (kit, at, { pan, random }) => {
    for (let i = 0; i < 6; i += 1) kit.tick({ at: at + i * 0.13, level: 0.014, freq: 1100 + i * 90, pan, echo: 0.3 });
    const from = 25 + Math.floor(random() * 3);
    [0, 2, 1, 3, 2, 4].forEach((up, i) => kit.wood({ at: at + 1 + i * 0.19, freq: noteToFreq(safeStep(from + up)), level: 0.04 - 0.004 * i, pan: pan + i * 0.08, light: 0.5, ring: 0.4, echo: 0.4 }));
  },
  // A machine that draws for the computer: the pen goes down, two small motors hum it along, and it goes up.
  plotter: (kit, at, { pan, random }) => {
    let t = at;
    let step = 26 + Math.floor(random() * 5);
    kit.tick({ at: t, level: 0.012, freq: 1500, pan, echo: 0.2 });
    for (let i = 0; i < 3 + random() * 4; i += 1) {
      const next = 25 + Math.floor(random() * 8);
      const length = 0.16 + random() * 0.4;
      kit.slide({ at: t + 0.05, from: noteToFreq(safeStep(step)), to: noteToFreq(safeStep(next)), length, level: 0.014, pan: pan * 0.6 + (random() - 0.5) * 0.3, echo: 0.3, type: 'triangle', peak: 0.3 });
      step = next;
      t += length + 0.08;
    }
    kit.tick({ at: t + 0.05, level: 0.012, freq: 1900, pan, echo: 0.2 });
  },
  // A big sheet of paper is turned over.
  sheet: (kit, at, { pan }) => {
    kit.whoosh({ at, length: 0.7, from: 900, to: 2600, level: 0.013, pan, panTo: -pan * 0.5, narrow: 0.7, echo: 0.3, peak: 0.6 });
    kit.whoosh({ at: at + 0.55, length: 0.9, from: 2400, to: 700, level: 0.016, pan: -pan * 0.5, panTo: -pan, narrow: 0.7, echo: 0.3, peak: 0.25 });
  },
  // Ice that settles.
  crack: (kit, at, { pan, random }) => {
    for (let i = 0, t = 0; i < 2 + random() * 4; i += 1) {
      kit.tick({ at: at + t, level: 0.03 + random() * 0.03, freq: 2800 + random() * 3200, pan, echo: 1 });
      t += 0.03 + random() * 0.12;
    }
  },
  // Numbers that run by.
  data: (kit, at, { pan, random }) => {
    for (let i = 0; i < 10 + random() * 14; i += 1) {
      if (random() < 0.3) continue;
      kit.tick({ at: at + i * 0.055, level: 0.022, freq: [1300, 1950, 2600, 3900][Math.floor(random() * 4)], pan: pan * (1 - i / 14), echo: 0.5 });
    }
  },
  chatter: (kit, at, { tune, light, random }) => {
    for (let i = 0, t = 0; i < 6 + random() * 8; i += 1) {
      kit[tune]({ at: at + t, freq: noteToFreq(safeStep(28 + Math.floor(random() * 9))), level: 0.012 + random() * 0.014, pan: random() * 1.6 - 0.8, light, ring: 0.4 });
      t += random() < 0.3 ? 0.24 : 0.08;
    }
  },
};

/** The rest of what comes by: things of one visual each, see `now` in its recipe. */
Object.assign(SOUNDS_BY, {
  // Four wings of a windmill, the wood creaks a little.
  mill: (kit, at, { pan }) => {
    for (let i = 0; i < 6; i += 1) {
      kit.whoosh({ at: at + i * 0.62, length: 0.5, from: 220, to: 420, level: 0.03, pan: pan * 0.7, narrow: 1.4, echo: 0.4, peak: 0.5 });
      if (i % 2) kit.wood({ at: at + i * 0.62, freq: noteToFreq(safeStep(i % 4 === 1 ? 19 : 20)), level: 0.022, pan: pan * 0.7, light: 0.15, ring: 0.35, echo: 0.5 });
    }
  },
  // An airship: a deep calm horn, and its engines from one side to the other.
  ship: (kit, at, { pan, home }) => {
    kit.whoosh({ at, length: 6, from: 150, to: 190, level: 0.07, pan: -pan, panTo: pan, narrow: 3, echo: 0.6, peak: 0.5 });
    [0, 4].forEach((up, i) => kit.organ({ at: at + 1.4 + i * 0.12, freq: noteToFreq(home + 21 + up), length: 2.2, level: 0.03, pan: -pan * 0.3, light: 0.15, echo: 1.2 }));
  },
  // A balloon: two long breaths of its burner.
  burner: (kit, at, { pan }) => [0, 1.7].forEach((later, i) => kit.whoosh({ at: at + later, length: 1.1, from: 420, to: 300, level: 0.05 - 0.015 * i, pan, narrow: 0.7, echo: 0.6, peak: 0.25 })),
  // A flying car: past you and gone, much softer than a car on a road.
  flyby: (kit, at, { pan, random }) => {
    const step = 25 + Math.floor(random() * 6);
    kit.whoosh({ at, length: 2.4, from: 900, to: 420, level: 0.028, pan, panTo: -pan, narrow: 2.2, echo: 0.9, peak: 0.5 });
    kit.glass({ at: at + 0.2, freq: noteToFreq(safeStep(step)), length: 1.6, level: 0.02, pan: pan * 0.4, light: 0.7, echo: 1 });
  },
  // Small wheels that travel round in a ring: a tune that goes round your head and ends where it began.
  planet: (kit, at, { random }) => {
    const from = 28 + Math.floor(random() * 4);
    [0, 2, 3, 5, 3, 2].concat(0).forEach((up, i) => kit.thumb({ at: at + i * 0.2, freq: noteToFreq(safeStep(from + up)), level: 0.034, pan: 0.85 * Math.cos((i / 6) * 2 * Math.PI), light: 0.6, ring: 0.9, echo: 0.5 }));
  },
  // A long bar with teeth slides through, from one side to the other.
  rack: (kit, at, { pan, random }) => {
    const side = pan < 0 ? -1 : 1;
    const count = 12 + Math.floor(random() * 5);
    for (let i = 0; i < count; i += 1) kit.tick({ at: at + i * 0.11, level: 0.024, freq: 1250 + 350 * (i % 2), pan: side * (0.9 - (1.8 * i) / count), echo: 0.4 });
    kit.wood({ at: at + count * 0.11 + 0.05, freq: noteToFreq(safeStep(18)), level: 0.06, pan: -side * 0.8, light: 0.2, ring: 0.6 });
  },
  steam: (kit, at, { pan }) => kit.whoosh({ at, length: 1.8, from: 2600, to: 1500, level: 0.026, pan, panTo: pan * 0.4, narrow: 0.6, echo: 0.7, peak: 0.15 }),
});

/** The only ones that would startle somebody. Calm leaves them out. */
const SUDDEN = new Set(['farBurst', 'pass', 'grind', 'ratchet', 'crack', 'rack']);

// ---------- the composer ----------

const FULL_GROWN = 150; // seconds until everything has joined in
/** A seed must be left alone this long before its tune plays, or a slider on its way would play a hundred. */
const SEED_RESTS = 0.45; // seconds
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
   * seed: 0 makes up a new tune every time; any other number (Seed in Overall Look, or a new life of the
   * visual) has a tune and a row of chords of its own, always the same ones.
   * way: how it takes over (CUT or FLOW in showSound.js) from `before`, the soundscape that leaves.
   */
  constructor(kit, visual, memory, now, { seed = 0, galaxy = null, way = CUT, before = null } = {}) {
    this.kit = kit;
    this.visual = visual;
    this.kind = galaxy?.name;
    this.recipe = recipeFor(visual, this.kind);
    this.seed = seed;
    this.wantedSeed = { seed, at: now };
    this.reborn = -9;
    this.roads = this.seededRoads();
    this.memory = memory;
    this.born = now;
    this.voices = null;
    this.sung = null;
    this.road = 0;
    this.home = HOMES[this.recipe.home];
    this.root = this.home;
    this.way = way;
    // In a show it starts at once, on the chord that is still in the air.
    this.first = { soon: way.first, root: way === FLOW ? before?.root : undefined };
    this.nextChordAt = now + 0.1;
    this.nextTuneAt = now + way.tune + kit.random() * 3;
    this.nextBeatAt = now + 4;
    this.nextRollAt = now + 3;
    this.rolled = 0;
    this.beat = 0;
    this.motif = null;
    this.comeBy = this.plannedVisits(now);
    this.wave = kit.random() * 100;
    for (const { gain } of [kit.out, kit.room]) {
      gain.setValueAtTime(0, now);
      gain.linearRampToValueAtTime(louder(visual, this.kind), now + way.rise);
    }
    this.greet = true;
    this.guests = new Map(); // the visuals that lie on top as layers, and what comes by from them
    this.duet = null;
  }

  plannedVisits(now) {
    return (this.recipe.now ?? []).map((by) => ({ ...by, at: now + between(this.kit.random, by.every) * 0.6 }));
  }

  /** The chords it goes through. A seed walks the same roads in an order of its own, from the same home. */
  seededRoads() {
    const [home, ...rest] = this.recipe.roads;
    if (!this.seed) return [home, ...rest];
    const random = seededRandom(this.seed, 1);
    return [home, ...rest.map((road) => [random(), road]).sort(([a], [b]) => a - b).map(([, road]) => road)];
  }

  followSeed(now, world) {
    const { seed = 0 } = world;
    if (seed !== this.wantedSeed.seed) this.wantedSeed = { seed, at: now };
    if (seed === this.seed || now - this.wantedSeed.at < SEED_RESTS) return;
    this.seed = seed;
    this.roads = this.seededRoads();
    // A new life has just played its first notes already.
    if (now - this.reborn < 3) this.motif = this.newMotif();
    else this.turnPage(now, world);
  }

  /** The stars fly off and make another galaxy: a wind of stars, and the same tune on the instrument over there. */
  flyTo(kind, now, { calm, light: shine }) {
    this.kind = kind;
    this.recipe = recipeFor(this.visual, kind);
    this.home = HOMES[this.recipe.home];
    this.roads = this.seededRoads();
    this.road = 0;
    this.comeBy = this.plannedVisits(now + 3);
    const { kit } = this;
    const { random } = kit;
    for (const { gain } of [kit.out, kit.room]) {
      const { value } = gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(value, now);
      gain.setTargetAtTime(louder(this.visual, kind), now, 0.7);
    }
    if (now - this.born < 2) return;
    const light = clamp01(this.recipe.light * (0.5 + shine));
    const side = random() < 0.5 ? -1 : 1;
    kit.whoosh({ at: now + 0.05, length: 3, from: 300, to: 1500, level: calm ? 0.025 : 0.05, pan: -0.8 * side, panTo: 0.8 * side, narrow: 1, echo: 1, peak: 0.5 });
    for (let i = 0; i < 9; i += 1) {
      kit.bell({ at: now + 0.25 + i * 0.21 + random() * 0.08, freq: noteToFreq(safeStep(33 + Math.floor(random() * 9))), level: 0.013, pan: side * (i / 4.5 - 0.9), light: 0.5, ring: 1.2, echo: 1.1, attack: 0.02 });
    }
    this.nextChordAt = now + 1.4;
    this.nextRollAt = Math.max(this.nextRollAt, now + 2.6);
    this.motif ??= this.newMotif();
    this.nextTuneAt = now + 2.8;
    this.sayTheme = true;
  }

  /**
   * Layers join in without starting music of their own: the main visual keeps the chords, and a layer adds the
   * birds, cars or bubbles of its place, less often, and now and then plays one of the tunes.
   */
  hostGuests(layers, now, horizon, { life, about, calm, scenes }) {
    const { random } = this.kit;
    const here = layers.filter(({ visual }) => visual !== this.visual);
    for (const visual of this.guests.keys()) if (!here.some((layer) => layer.visual === visual)) this.guests.delete(visual);
    for (const { visual, level } of here) {
      if (!this.guests.has(visual)) this.guests.set(visual, (recipeFor(visual).now ?? []).map((by) => ({ ...by, at: now + between(random, by.every) })));
      for (const by of this.guests.get(visual)) {
        if (by.at > horizon) continue;
        const much = level < 0.15 ? 0 : muchOf(by, scenes?.[visual], recipeFor(visual));
        if (much < 0.04) {
          by.at = now + 1.5; // look again soon
          continue;
        }
        if (!(calm && SUDDEN.has(by.what))) SOUNDS_BY[by.what](this.kit, Math.max(by.at, now + 0.05), { ...about, pan: random() * 1.6 - 0.8 });
        by.at = now + between(random, by.every) * (2 - 0.7 * life) * (1 + 0.6 * here.length) / Math.max(0.3, level) / (0.4 + 0.6 * much);
      }
    }
    const near = here.filter(({ level }) => level > 0.4);
    this.duet = near.length ? near : null;
  }

  /** How much is going on, 0 to 1: grows in the first minutes, then comes and goes, and more when people play. */
  life(now, { full = 0.5, calm = false, grown: size = null, from = 0 } = {}) {
    const age = now - this.born;
    const part = from + (1 - from) * (size ?? clamp01(age / FULL_GROWN)); // a picture that lives a life sets the pace itself
    const grown = 0.22 + 0.45 * smooth(part);
    const tide = part * (0.14 * Math.sin((age + this.wave) / 33) + 0.08 * Math.sin((age + this.wave) / 13.7));
    const life = clamp01((grown + tide + 0.35 * this.memory.touched) * (0.35 + 1.3 * full));
    return calm ? Math.min(life, CALM_SOUND.life) : life;
  }

  update(now, world) {
    if (this.visual === 'galaxy' && world.galaxy && world.galaxy.name !== this.kind) this.flyTo(world.galaxy.name, now, world);
    this.followSeed(now, world);
    const { soft = 0, swirl = 0, loose = 0 } = world.feel ?? {};
    const scene = world.scenes?.[this.visual];
    const life = this.life(now, world);
    const horizon = now + 0.35;
    // A page that was asleep must not play everything it missed at once.
    for (const key of ['nextChordAt', 'nextTuneAt', 'nextBeatAt', 'nextRollAt']) if (this[key] < now) this[key] = now + 0.05;
    const pace = (0.7 + 0.6 * world.speed) * (world.pace ?? 1); // a faster picture plays faster
    const light = clamp01(this.recipe.light * (0.5 + world.light) * (1 - 0.6 * soft) * (0.5 + 0.5 * muchOf({ by: this.recipe.lightBy }, scene, this.recipe)));
    if (this.nextChordAt < horizon) this.playChord(this.nextChordAt, { life, pace, light, choir: world.choir, loose, carpet: world.carpet });
    if (this.nextTuneAt < horizon) this.playTune(this.nextTuneAt, { life, pace, light, calm: world.calm || soft > 0.4, loose });
    if (this.greet) this.arrive(now, light, world.calm);
    const about = { home: this.home, light, tune: this.recipe.tune, random: this.kit.random, near: world.galaxy?.near };
    for (const by of this.comeBy) {
      if (by.at > horizon) continue;
      const much = (world.deep?.main ?? 1) < 0.15 ? 0 : muchOf(by, scene, this.recipe);
      if (much < 0.04) {
        by.at = now + 1.5; // look again soon
        continue;
      }
      if (!((world.calm || world.gentle) && SUDDEN.has(by.what))) SOUNDS_BY[by.what](this.kit, Math.max(by.at, now + 0.05), { ...about, pan: this.kit.random() * 1.6 - 0.8 });
      by.at = now + (between(this.kit.random, by.every) * (1.6 - 0.9 * life)) / (1 + swirl) / (0.4 + 0.6 * much);
    }
    this.hostGuests(world.layers ?? [], now, horizon, { life, about, calm: world.calm || world.gentle, scenes: world.scenes });
    this.sinkInto(world.deep, now, { light, calm: world.calm });
    const { beat, roll } = this.recipe;
    const beats = world.calm ? 0 : world.beat ?? 1;
    if (beat && beats > 0.05) {
      if (life > 0.3) while (this.nextBeatAt < horizon) this.playBeat(beat, this.nextBeatAt, clamp01((life - 0.3) * 3) * beats, { light, life, scene });
    } else if (roll) {
      const step = beat ? (roll.step * 15) / beat.bpm : roll.step;
      while (this.nextRollAt < horizon) {
        // With the endless zoom, its stairs are the pattern.
        if (!world.deep) this.playRoll(this.nextRollAt, { life, light, calm: world.calm });
        this.nextRollAt += (step / pace) * (world.calm ? 1.7 : 1) * (0.97 + 0.06 * this.kit.random());
      }
    }
  }

  /** Endless zoom with more visuals: when the next one is all around you, it plays the tune on its own instrument. */
  sinkInto(deep, now, { light, calm }) {
    const page = deep?.page;
    const was = this.page;
    this.page = page;
    if (!page || !was || page === was || now - this.born < 3) return;
    const { tune } = recipeFor(page);
    this.motif ??= this.newMotif();
    let at = now + 0.3;
    for (const [index, wait] of this.motif.slice(0, 5)) {
      this.note(tune, { freq: noteToFreq(safeStep(index)), at, level: 0.055, pan: 0, light, soft: calm });
      at += wait * 1.2;
    }
    this.nextTuneAt = Math.max(this.nextTuneAt, at + 3);
  }

  /** The first thing you hear of a visual: three notes of its home chord. The rest comes up slowly under it. */
  arrive(now, light, calm) {
    this.greet = false;
    [0, 2, 4].forEach((up, i) => this.note(this.recipe.tune, {
      freq: noteToFreq(28 + this.home + up), at: now + 0.12 + i * 0.22, level: 0.05 * this.way.greet, pan: (i - 1) * 0.4, light, soft: calm,
    }));
  }

  /** The same visual in a new look: another tune, on another chord. */
  turnPage(now, { calm, light: shine }) {
    if (now - this.born < 2) return;
    this.motif = this.newMotif();
    this.nextChordAt = Math.min(this.nextChordAt, now + 0.9);
    this.nextTuneAt = Math.max(this.nextTuneAt, now + 2.5);
    const light = clamp01(this.recipe.light * (0.5 + shine));
    this.motif.slice(0, 3).forEach(([index], i) => this.note(this.recipe.tune, { freq: noteToFreq(safeStep(index)), at: now + 0.35 + i * 0.16, level: 0.05, pan: (i - 1) * 0.4, light, soft: calm }));
  }

  /** What belongs to this visual comes by a few times in a row: its birds, bubbles, stars or cogs. */
  gather(times, now, { calm, gentle, scenes }) {
    const { random } = this.kit;
    const list = (this.recipe.now ?? []).filter((by) => !((calm || gentle) && SUDDEN.has(by.what)) && muchOf(by, scenes?.[this.visual], this.recipe) > 0.04);
    if (!list.length) return;
    const about = { home: this.home, light: this.recipe.light, tune: this.recipe.tune, random };
    for (let i = 0; i < times; i += 1) SOUNDS_BY[list[i % list.length].what](this.kit, now + 0.6 + i * (0.9 + 0.8 * random()), { ...about, pan: random() * 1.6 - 0.8 });
  }

  /**
   * Its visual lives (src/lifeCycle.js). Every stage is heard: born again is a new tune, growing opens up
   * slowly, blooming runs up and brings everything that belongs to it, old goes down, and resting is one long low chord.
   */
  lived(news, now, { calm, gentle, light: shine, scenes }) {
    if (now - this.born < 6) return; // the arrival is playing already
    const light = clamp01(this.recipe.light * (0.5 + shine));
    const at = now + 0.1;
    if (news === 'born') {
      this.reborn = now;
      this.motif = this.newMotif();
      this.road = 0; // home again
      this.nextChordAt = Math.min(this.nextChordAt, now + 0.8);
      this.arrive(now, light, calm);
    } else if (news === 'growing') {
      const from = 22 + this.home % 3;
      [0, 2, 4].forEach((up, i) => this.kit.glass({ freq: noteToFreq(safeStep(from + up)), at: at + i * 0.9, level: 0.03 + 0.008 * i, length: 3.4, pan: (i - 1) * 0.5, light, echo: 1 }));
      this.gather(2, now + 1, { calm, gentle, scenes });
    } else if (news === 'resting') {
      [0, 4, 7].forEach((up, i) => this.kit.organ({ freq: noteToFreq(21 + this.home + up), at: at + i * 0.6, level: 0.05 - 0.01 * i, length: 7, pan: (i - 1) * 0.4, light: light * 0.4, echo: 0.9 }));
      this.nextTuneAt = Math.max(this.nextTuneAt, now + 6); // it sleeps
    } else if (news === 'blooming' || news === 'old') {
      const up = news === 'blooming';
      const steps = up ? [25, 27, 28, 30, 32, 35] : [32, 30, 28, 25];
      steps.forEach((index, i) => this.note(this.recipe.tune, {
        freq: noteToFreq(safeStep(index)), at: at + i * (up ? 0.17 : 0.55), level: up ? 0.03 + 0.005 * i : 0.045 - 0.007 * i, pan: (i / steps.length - 0.4) * (up ? 1 : -1), light, soft: calm,
      }));
      if (up) this.gather(4, now + 0.6, { calm, gentle, scenes });
    }
  }

  /** Somebody planted something: it sprouts, a note that climbs out of the ground. */
  sprout(now, { x, y, calm }) {
    const from = 24 + Math.round(y * 8);
    [0, 1, 2, 4].forEach((up, i) => this.note(this.recipe.tune, { freq: noteToFreq(safeStep(from + up)), at: now + 0.7 + i * (0.2 + 0.05 * i), level: 0.022 + 0.006 * i, pan: x * 1.6 - 0.8, light: this.recipe.light, soft: calm }));
  }

  /** One note of the pattern that keeps turning. It comes and goes, so there is room for the tunes. */
  playRoll(at, { life, light, calm }) {
    const { kit } = this;
    const { what, shape, level, high } = this.recipe.roll;
    const order = SHAPES[shape];
    const n = this.rolled;
    this.rolled += 1;
    const here = clamp01((life - 0.24) * 4) * (0.6 + 0.4 * Math.sin((at + this.wave) / 11));
    // When much is going on, clicks and tunes need the room more.
    if (here < 0.05 || kit.store.voices > 30 || kit.random() < 0.1) return;
    const place = order[n % order.length];
    const accent = n % order.length === 0 ? 1 : 0.62 + 0.2 * kit.random();
    const loud = { bell: 0.05, harp: 0.06, wood: 0.08, glass: 0.06, drop: 0.055, thumb: 0.065, pluck: 0.055 }[what];
    this.note(what, {
      freq: noteToFreq(28 + this.root + high + rung(place)), at, level: loud * level * here * accent * (calm ? 0.7 : 1),
      pan: this.recipe.orbit ? 0.85 * Math.cos((n * 2 * Math.PI) / this.recipe.orbit) : 0.7 * Math.sin(n * 0.37), light, soft: calm,
    });
  }

  playChord(at, { life, pace, light, choir, loose = 0, carpet = 0 }) {
    const { kit, recipe } = this;
    const { random } = kit;
    const { first } = this;
    this.first = null;
    const length = recipe.chord / pace;
    this.nextChordAt = at + length;
    // Mostly along its roads, always coming home again.
    if (first?.root !== undefined) this.root = first.root;
    else {
      this.root = HOMES[this.roads[this.road % this.roads.length]];
      this.road += random() < 0.2 ? 2 : 1;
    }
    this.voices = nextChord(this.root, this.voices, { count: 4, low: 24 + recipe.high, high: 40 + recipe.high });
    if (recipe.under) kit.drone({ freq: noteToFreq(14 + this.root - (this.root > 4 ? 7 : 0) + 7), at, length: length * 1.1, level: 0.075 * recipe.under, light, soon: first?.soon });
    // The upper voices come in one after the other as the piece grows.
    const count = 1 + Math.round(3 * clamp01(life * 1.9));
    this.voices.slice(0, count).forEach((step, i) => {
      const instrument = recipe.pad === 'sing' && choir < 0.02 ? 'pad' : recipe.pad;
      const level = Math.max(recipe.carpet, carpet) * { pad: 0.065, strings: 0.065, organ: 0.05, glass: 0.055, sing: 0.13 }[instrument] * (0.6 + 0.5 * life);
      kit[instrument]({
        freq: noteToFreq(step), at: at + (first?.soon ? 0 : i * 0.35 + random() * (0.3 + 1.6 * loose)), length: length * 0.95, level, light, pan: (i - 1.5) * 0.4, vowel: pick(random, ['ua', 'ou', 'oa']),
        ...(first?.soon && { soon: first.soon, attack: first.soon }),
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
  playTune(at, { life, pace, light, calm, loose = 0 }) {
    const { kit, recipe, memory } = this;
    const { random } = kit;
    const plain = this.sayTheme;
    this.sayTheme = false;
    let tune = !plain && random() < 0.45 ? memory.phrase(random) : null;
    if (plain) tune = this.motif;
    else if (!tune && this.seed) {
      // The tune of this seed: every other time as it is, so people get to know it, and always starting from it.
      this.motif = this.newMotif();
      tune = random() < 0.5 ? this.motif : this.change(this.motif);
    } else if (!tune) {
      if (!this.motif || random() < 0.18) this.motif = this.newMotif();
      else if (random() < 0.6) this.motif = this.change(this.motif);
      tune = this.motif;
    }
    let t = at;
    const guest = this.duet && random() < 0.4 ? pick(random, this.duet) : null;
    const tuneOf = guest ? recipeFor(guest.visual).tune : recipe.tune;
    const pan = random() * 1.2 - 0.6;
    const level = { bell: 0.08, harp: 0.09, wood: 0.12, glass: 0.085, drop: 0.075, sing: 0.12, flute: 0.075, reed: 0.06, thumb: 0.1, keys: 0.09, pluck: 0.085 }[tuneOf] * (0.6 + 0.6 * life);
    tune.forEach(([index, wait], i) => {
      const loud = level * (0.7 + 0.3 * random()) * (i === 0 ? 1.1 : 1);
      this.note(tuneOf, { freq: noteToFreq(safeStep(index)), at: t, level: loud, pan, light, soft: calm });
      // Its echo an octave higher, once everything has grown.
      if (life > 0.65 && random() < 0.3) this.note(recipe.tune, { freq: noteToFreq(safeStep(index + 5)), at: t + wait / 2, level: loud * 0.4, pan: -pan, light, soft: calm });
      t += (wait / pace) * (1 + loose * (random() - 0.4));
    });
    const rest = (3 + (1 - life) * 13) / recipe.busy;
    this.nextTuneAt = t + rest * (0.6 + random() * 0.8);
  }

  note(instrument, { soft, ...note }) {
    if (instrument === 'glass') this.kit.glass({ ...note, length: 1.6 });
    else if (instrument === 'sing') this.kit.sing({ ...note, length: 1.4, singers: 2, slide: 70 });
    else this.kit[instrument]({ ...note, ...(soft ? { attack: 0.08 } : {}) });
  }

  newMotif() {
    // The same seed is another tune in another visual.
    const random = this.seed ? seededRandom(this.seed, 2 + [...this.visual].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)) : this.kit.random;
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

  playBeat({ bpm, level, thump, tick, wood }, at, presence, { light, life, scene }) {
    const { kit } = this;
    const { roll } = this.recipe;
    if (roll && this.beat % roll.step === 0) this.playRoll(at, { life, light });
    const { random } = kit;
    const step = this.beat % 16;
    const loud = level * presence;
    const mark = (pattern) => (pattern?.[step] === '1' ? 1 : pattern?.[step] === '2' ? 0.5 : 0);
    if (mark(thump)) kit.boom({ at, level: 0.16 * loud * mark(thump), freq: 68, length: 0.34, dull: 260, echo: 0.12 });
    if (mark(tick)) kit.tick({ at, level: 0.03 * loud * mark(tick) * (1 + 0.6 * (scene?.tick ?? 0)), freq: mark(tick) === 1 ? 3400 : 2500, pan: step % 4 ? 0.3 : -0.3 });
    if (mark(wood)) kit.wood({ at, freq: noteToFreq(this.voices ? this.voices[1 + Math.floor(random() * 3)] + 7 : safeStep(25)), level: 0.045 * loud * mark(wood), pan: random() - 0.5, light, ring: 0.5 });
    this.beat += 1;
    // Oval gears: faster and slower in every turn, and after a whole bar it is even again.
    this.nextBeatAt = at + (60 / bpm / 4) * (1 + 0.28 * (scene?.ovals ?? 0) * Math.sin(((step + 0.5) / 8) * Math.PI));
  }

  /** Another visual is here: fade away under it. */
  leave(now, way = CUT) {
    for (const { gain } of [this.kit.out, this.kit.room]) {
      const { value } = gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(value, now);
      gain.setTargetAtTime(0, now + way.hold, way.fade);
    }
    this.goneAt = now + way.gone;
  }

  end() {
    this.kit.out.disconnect();
    this.kit.room.disconnect();
  }
}
