// The vibe of a Kiosk show: a few questions (src/kioskSetup.js) become a playlist of presets.
// This file has the answers, what each of them plays, and the plan that goes through it.
//
// A mood is a list of lines like the ones in src/dayShow.js: one visual and the presets it shows in one
// life. Moods can be combined: then they take turns. Every round has another order, other shapes (Seed)
// and other colors. Presets are found by name, so rename one here too.
import { DAY_PARTS } from './dayShow.js';
import { SHOW_IDS } from './shaders/index.js';
import { seededRandom } from './seed.js';

const STORAGE_KEY = 'lobby-kiosk-vibe';
const CUSTOM_PALETTE = 25; // colors someone picked stay
const LOOKS_IN_A_ROW = 3; // of one visual, for moods that take whatever there is

export const MOODS = [
  {
    id: 'dreamy', name: 'Calm & dreamy', says: 'smoke, silk, slow water',
    plays: [
      ['smoke', ['Dream Clouds', 'Silk Smoke']],
      ['jelly', ['Moon Jellies', 'Lagoon Drift']],
      ['ribbons', ['Drifting Veils', 'Moonlight Silk']],
      ['metaballs', ['Lava Lamp', 'Mint Merge']],
      ['lace', ['Aurora Lace', 'Pearl Net']],
      ['water', ['Still Water', 'Moon Glitter']],
      ['flow', ['Gentle Drift', 'Lumis Stream']],
      ['layers', ['Underwater Pond', 'Pond Cross']],
      ['spiro', ['Calm Orbits', 'Slow Ink']],
      ['marble', ['Soap Pearl', 'Reef Marble']],
    ],
  },
  {
    id: 'nature', name: 'Nature', says: 'hills, forests, lakes, northern lights',
    plays: [
      ['landscape', ['Quiet Hills', 'Forest from Seed']],
      ['aurora', ['Cabin by the Lake', 'One Night in the North']],
      ['water', ['A Day at the Lake', 'Still Water']],
      ['particles', ['Fireflies in the Valley']],
      ['frost', ['Window Frost', 'Snow Star']],
      ['cave', ['Crystal Lake', 'Firefly Grotto']],
      ['smoke', ['Fire in the Woods']],
      ['jelly', ['Lagoon Drift', 'Jelly Nursery']],
      ['mandala', ['Flower Sun at Sea']],
      ['rain', ['Cafe Window', 'Passing Storm']],
      ['reaction', ['Coral Growth']],
    ],
  },
  {
    id: 'space', name: 'Space', says: 'galaxies, planets, stars',
    plays: [
      ['particles', ['Spiral Galaxy', 'Feather Galaxy', 'Milky Way']],
      ['orb', ['Ringed Planet', 'Giant Planet Rising']],
      ['wormhole', ['A Star Opens', 'Slow Drift']],
      ['particles', ['Two Galaxies Meet', 'Star Nursery', 'Whirlpool']],
      ['aurora', ['Falling Stars', 'Lapland Night']],
      ['starspin', ['Spiral Stars', 'Star Garden']],
      ['particles', ['Life of a Galaxy', 'Ring of Stars', 'Sombrero']],
      ['orb', ['Birth of a World']],
      ['tunnel', ['Light in the Tunnel', 'Quiet Tunnel']],
    ],
  },
  {
    id: 'cozy', name: 'Cozy evening', says: 'campfire, lanterns, sunset',
    plays: [
      ['smoke', ['Campfire Smoke', 'Fire in the Woods']],
      ['mirrors', ['Lantern Festival', 'Endless Lanterns']],
      ['skygarden', ['Sunset Harbor', 'Lamps over the Clouds']],
      ['rain', ['Cafe Window', 'Night Bus']],
      ['gardentown', ['Round Town at Dusk', 'Lanterns Going Home']],
      ['metaballs', ['Lava Lamp']],
      ['aurora', ['Cabin by the Lake']],
      ['orb', ['Ember Orb']],
      ['ribbons', ['Sunset Zigzag', 'Copper Lines']],
      ['particles', ['Golden Fountain', 'Fireflies in the Valley']],
    ],
  },
  {
    id: 'elegant', name: 'Elegant', says: 'marble, gold, crystal, lace',
    plays: [
      ['marble', ['Gold Veins', 'Soap Pearl']],
      ['knot', ['Golden Knot', 'Pearl String']],
      ['gem', ['Diamond Fire', 'Emerald Columns']],
      ['ribbons', ['Copper Lines', 'Moonlight Silk', 'Silk Turn']],
      ['gears', ['Fine Watch', 'Brass Works']],
      ['lace', ['Rose Window', 'Pearl Net']],
      ['fireworks', ['Golden Willow']],
      ['spiro', ['Deep Velvet', 'Wide Petals']],
      ['sunwindow', ['Straight and Golden', 'Evening Glass']],
      ['mandala', ['Lotus Mandala']],
    ],
  },
  {
    id: 'fresh', name: 'Fresh & hopeful', says: 'gardens in the sky, things that grow',
    plays: [
      ['skygarden', ['From Rock to Garden', 'Morning Islands', 'Little Farms']],
      ['sunwindow', ['Set Pane by Pane', 'Sunflower Window', 'Meadow in Glass']],
      ['mandala', ['Bud to Seed', 'Lotus Mandala']],
      ['gardentown', ['A Town Takes Root', 'Gardens from Above', 'Balloon Morning']],
      ['landscape', ['Forest from Seed']],
      ['kaleido', ['Growing Crystal', 'Jade Carousel']],
      ['city', ['A City Is Born']],
      ['metaballs', ['One Drop, Many Drops', 'Mint Merge']],
      ['jelly', ['Jelly Nursery']],
    ],
  },
  {
    id: 'playful', name: 'Playful', says: 'candy, toys, bubbles, tricks',
    plays: [
      ['gears', ['Toy Factory']],
      ['metaballs', ['Bubble Bath', 'Comic Dots']],
      ['skygarden', ['Candy Archipelago']],
      ['illusions', ['Rolling Dots', 'Checker Bulge']],
      ['knot', ['Candy Rope']],
      ['particles', ['Shape Shifter', 'Floating Bubbles']],
      ['kaleido', ['Crystal Swap', 'Pixel Arcade']],
      ['jelly', ['Tiny Jellyfish']],
      ['mandala', ['Comic Mandala', 'Mirror Donut']],
      ['ribbons', ['Candy Tangle']],
      ['layers', ['Candy Grid', 'Fisheye Mosaic']],
      ['fireworks', ['Falling Hearts']],
      ['marble', ['Candy Coil']],
    ],
  },
  {
    id: 'party', name: 'Party', says: 'neon, fireworks, music bars',
    plays: [
      ['spectrum', ['Club Bars', 'The Concert', 'Arcade Bars']],
      ['kaleido', ['Neon Kaleido', 'Star Chamber']],
      ['fireworks', ['Ring Parade', 'Crackling Palms']],
      ['tunnel', ['Neon Tunnel', 'Helix Tunnel']],
      ['spiro', ['Hyperspin', 'Neon Rings']],
      ['marble', ['Neon Stir']],
      ['cyclic', ['Spiral Storm', 'Mosaic Tide']],
      ['flow', ['Particle Storm', 'Neon Dust']],
      ['starspin', ['Star Dance', 'Lissajous Stars']],
      ['knot', ['Light Runner']],
      ['wormhole', ['Sliders Vortex', 'Violet Gate']],
      ['jelly', ['Neon Deep']],
    ],
  },
  {
    id: 'future', name: 'Futuristic', says: 'neon cities, code, machines',
    plays: [
      ['city', ['Downtown', 'Planet City']],
      ['coderain', ['Green Terminal', 'Neon Downpour']],
      ['blocks', ['Neon Grid Hall', 'Night City']],
      ['gears', ['Neon Machine', 'Gear Blueprint']],
      ['wormhole', ['Stargate Transit', 'Dial Home Run']],
      ['rain', ['Neon Alley']],
      ['mirrors', ['Cube Reflections', 'Halo Room']],
      ['life', ['Blueprint', 'Game of Life']],
      ['tunnel', ['Lost Signal', 'Quiet Tunnel']],
      ['orb', ['Neon Outline', 'Glass Orb']],
      ['metaballs', ['Neon Links', 'Neon Drops']],
    ],
  },
  {
    id: 'hypnotic', name: 'Hypnotic', says: 'spirals and patterns that pull you in',
    plays: [
      ['illusions', ['Hypno Spiral', 'Moire Rings']],
      ['fractals', ['Julia Drift', 'Dream Fractal']],
      ['tunnel', ['Ribbed Tunnel', 'Light in the Tunnel']],
      ['cyclic', ['Silk Spiral', 'Ember Spirals']],
      ['kaleido', ['Kaleidoscope without End']],
      ['layers', ['Dense Moire', 'Forest Ripple']],
      ['spocks', ['Vulcan Grid', 'Korax Lattice']],
      ['reaction', ['Fingerprint', 'Chemical Waves']],
      ['mandala', ['Temple Mandala', 'Endless Petals']],
      ['starspin', ['Rose Drift']],
    ],
  },
];

/** Answers of the first question that are not lists of presets. Alone: they can't be combined. */
export const EVERYTHING = 'everything';
export const BY_DAY = 'day';
export const MINE = 'mine';

/** seconds: times Seconds per preset (a look needs time for sliders to come and go). speed: times its own Speed. */
export const ENERGIES = [
  { id: 'slow', name: 'Slow', seconds: 2.2, speed: 0.7, phrase: 9 },
  { id: 'medium', name: 'Easy-going', seconds: 1.6, speed: 1, phrase: 6 },
  { id: 'lively', name: 'Lively', seconds: 1.1, speed: 1.3, phrase: 4 },
];

/** Palettes by number (src/uniformSpecs.js). */
export const COLORS = [
  { id: 'own', name: 'As they are', palettes: [] },
  { id: 'warm', name: 'Warm', palettes: [26, 36, 38, 30, 52] },
  { id: 'cool', name: 'Cool', palettes: [33, 34, 47, 29, 55] },
  { id: 'soft', name: 'Soft', palettes: [28, 30, 29, 46, 33] },
  { id: 'bright', name: 'Bright', palettes: [44, 32, 35, 40, 31] },
  { id: 'gold', name: 'Gold', palettes: [42, 51, 38, 39] },
];

/** Sliders that play by themselves (src/fewAtATime.js): how many at the same time. */
export const AUTOS = [
  { id: 'off', name: 'Off', voices: 0 },
  { id: 'few', name: 'A few at a time', voices: 2 },
  { id: 'more', name: 'More at a time', voices: 4 },
];

export const FIRST_VIBE = { moods: [EVERYTHING], energy: 'medium', colors: 'own', auto: 'few' };

const known = (list, id, otherwise) => (list.some((each) => each.id === id) ? id : otherwise);
export const answer = (list, id) => list.find((each) => each.id === id);

export function cleanVibe(vibe) {
  const alone = [EVERYTHING, BY_DAY].find((id) => vibe?.moods?.includes?.(id));
  const moods = alone ? [alone] : [...MOODS.map(({ id }) => id), MINE].filter((id) => vibe?.moods?.includes?.(id));
  return {
    moods: moods.length ? moods : [EVERYTHING],
    energy: known(ENERGIES, vibe?.energy, FIRST_VIBE.energy),
    colors: known(COLORS, vibe?.colors, FIRST_VIBE.colors),
    auto: known(AUTOS, vibe?.auto, FIRST_VIBE.auto),
  };
}

/** The answers of last time in this browser, or null when nobody has answered yet. */
export function loadVibe() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return stored ? cleanVibe(stored) : null;
  } catch {
    return null;
  }
}

export function saveVibe(vibe) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vibe));
  } catch {
    /* private mode: it asks again next time */
  }
}

/** Presets that only look right in their own colors: brass gears, a wooden harbor, Emerald Columns. */
const KEEP_COLORS = new Set(DAY_PARTS.flatMap((part) => part.plays
  .filter(([, , more]) => more?.keep)
  .flatMap(([visual, presets]) => presets.map((name) => `${visual}/${name}`))));
const NAMED_COLOR = /\b(green|blue|pink|violet|gold|golden|copper|brass|mercury|pearl|jade|emerald|amethyst|topaz|garnet|diamond|crystal|ice|lava|ember|neon)\b/i;

/** What the answers make of a preset's values. Looks people saved play as they were saved. */
export function dressVibe(values, { vibe, item, preset, look, round }) {
  if (item.saved) return values;
  const out = { ...values };
  const { speed } = answer(ENERGIES, vibe.energy);
  if (out.uSpeed !== undefined) out.uSpeed = Math.min(100, Math.round(out.uSpeed * speed * 100) / 100);
  // The first round has the shapes as they were made. After that every round has its own.
  out.uVariant = round ? 1 + ((round * 13) % 100) : 0;
  const { palettes } = answer(COLORS, vibe.colors);
  const keeps = out.uPalette === CUSTOM_PALETTE || NAMED_COLOR.test(preset) || KEEP_COLORS.has(`${item.visual}/${preset}`);
  if (palettes.length && !keeps) out.uPalette = palettes[(item.place + round + look) % palettes.length];
  return out;
}

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const inRows = (names) => Array.from({ length: Math.ceil(names.length / LOOKS_IN_A_ROW) }, (_, i) => names.slice(i * LOOKS_IN_A_ROW, (i + 1) * LOOKS_IN_A_ROW));

/**
 * Goes through the playlist of a vibe. presetsOf(visual, saved) gives the names of its presets,
 * savedVisuals() the visuals that have presets of your own, and
 * playable(visual, preset, saved) says whether that look can be shown on this device.
 */
export class VibePlan {
  constructor({ presetsOf, savedVisuals = () => [], playable = () => true, seed = 1 + Math.floor(Math.random() * 100000) }) {
    Object.assign(this, { presetsOf, savedVisuals, playable, seed });
    this.stop();
  }

  start(vibe) {
    this.stop();
    this.vibe = vibe;
  }

  stop() {
    this.vibe = null;
    this.item = null;
    this.look = 0;
    this.at = -1;
    this.round = 0;
    this.list = null;
  }

  /** The lines of one mood: [{ visual, presets, saved }]. */
  linesOf(id) {
    if (id === EVERYTHING || id === MINE) {
      const saved = id === MINE;
      const visuals = saved ? this.savedVisuals() : SHOW_IDS();
      return visuals.flatMap((visual) => inRows(this.presetsOf(visual, saved)).map((presets) => ({ visual, presets, saved })));
    }
    return answer(MOODS, id).plays.map(([visual, presets]) => ({ visual, presets, saved: false }));
  }

  /** One round: the moods take turns, no look twice, and no visual twice after each other when that can be helped. */
  playlist(vibe, round = 0) {
    const random = seededRandom(this.seed, round);
    const seen = new Set();
    const decks = vibe.moods.map((id) => shuffled(this.linesOf(id), random).map((line) => ({
      ...line,
      presets: line.presets.filter((name) => {
        const key = `${line.visual}/${name}/${line.saved}`;
        return !seen.has(key) && this.playable(line.visual, name, line.saved) && seen.add(key);
      }),
    })).filter((line) => line.presets.length));
    const out = [];
    for (let turn = 0; decks.some((deck) => deck.length); turn += 1) {
      const deck = decks[turn % decks.length];
      if (!deck.length) continue;
      const fresh = deck.findIndex((line) => line.visual !== out.at(-1)?.visual);
      out.push({ ...deck.splice(Math.max(0, fresh), 1)[0], place: out.length });
    }
    return out;
  }

  /** The next look: { visual, preset, saved, first, look, round, item, vibe }. Null when there is nothing to play. */
  next(showing = this.item?.visual) {
    if (this.item && this.look + 1 < this.item.presets.length) {
      this.look += 1;
      return this.say(false);
    }
    this.list ??= this.playlist(this.vibe, this.round);
    this.at += 1;
    if (this.at >= this.list.length) {
      this.at = 0;
      this.round += 1;
      this.list = this.playlist(this.vibe, this.round);
    }
    if (this.list[this.at]?.visual === showing && this.at + 1 < this.list.length) this.at += 1;
    this.item = this.list[this.at] ?? null;
    this.look = 0;
    return this.item && this.say(true);
  }

  /** What next() is going to say, without going there. */
  peek(showing) {
    return Object.assign(Object.create(VibePlan.prototype), this).next(showing);
  }

  say(first) {
    const { item, look, round, vibe } = this;
    return { visual: item.visual, preset: item.presets[look], saved: item.saved, first, look, round, item, vibe };
  }
}
