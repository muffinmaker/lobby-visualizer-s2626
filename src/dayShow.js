// "Follow the time of day": a show (Performance, Kiosk, ?background) that picks what it plays by the
// clock and the season, so a lobby screen has a reason for what it shows when. Things wake up at dawn,
// the morning is light and calm, the day is lively, the evening warm, and at night there are stars and
// galaxies. It is off until someone turns it on (Visual & Presets → Performance & kiosk options).
//
// Everything here exists already: built-in presets, scenes, lives (src/lifeCycle.js), Seed (src/seed.js)
// and weather. A part of the day plays its programme from top to bottom, one visual after the other, and
// then again with the next Seed and other colors. Looks people saved are never played or changed.
import { gene } from './lifeCycle.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const NEW_YEAR = [[12, 31, 31], [1, 1, 1]];

/**
 * The parts of a day.
 * from:     the hour it starts, and how much earlier (-) or later (+) in winter and in summer, when the
 *           days are short and long.
 * pace:     how long each look stays (1 is Seconds per preset), speed: times the look's own Speed.
 * sky:      Time of day of a sky of its own (Landscape, City, Water) at the start and the end of this part.
 * palettes: colors that belong to this time. Every look wears one of them, each time round another one.
 * plays:    [visual, presets, more]. The presets of one line are one life of that visual.
 *           more.keep: always its own colors (also for looks that turn white in pale ones). more.sky: outdoors, so it can have the weather of the season.
 *           more.season / more.dates: only then ([month, first day, last day]).
 * No two lines after each other have the same visual, also from the last to the first (npm run qa checks).
 */
export const DAY_PARTS = [
  {
    id: 'dawn', name: 'Dawn', mood: 'everything wakes up', from: 6, winter: 1, summer: -1, pace: 1.25, speed: 0.75, sky: [36, 74],
    palettes: [26, 27, 28, 30, 33],
    plays: [
      ['water', ['Still Water', 'A Day at the Lake'], { sky: true }],
      ['mandala', ['Bud to Seed', 'Lotus Mandala']],
      ['frost', ['Winter Window', 'Window Frost'], { season: 'winter', keep: true }],
      ['flow', ['Swarm at Dawn', 'Gentle Drift']],
      ['landscape', ['Quiet Hills'], { sky: true }],
      ['smoke', ['From Spark to Smoke', 'Silk Smoke']],
      ['jelly', ['Jelly Nursery']],
      ['ribbons', ['Ribbons Unrolled', 'Drifting Veils']],
      ['lace', ['The Weaver', 'Aurora Lace']],
    ],
  },
  {
    id: 'morning', name: 'Morning', mood: 'light and calm', from: 9, winter: 0, summer: -1, pace: 1.15, speed: 0.85, sky: [76, 94],
    palettes: [29, 33, 31, 30, 28],
    plays: [
      ['landscape', ['Forest from Seed'], { sky: true }],
      ['skygarden', ['From Rock to Garden', 'Morning Islands', 'Little Farms'], { keep: true }],
      ['marble', ['Drops of Paint', 'Reef Marble', 'Soap Pearl']],
      ['metaballs', ['Mint Merge', 'One Drop, Many Drops']],
      ['lace', ['Pearl Net', 'Rose Window']],
      ['layers', ['Sheet over Sheet', 'Pond Cross']],
      ['jelly', ['Lagoon Drift']],
      ['spiro', ['Pen after Pen', 'Wide Petals', 'Calm Orbits'], { keep: true }],
      ['gem', ['Emerald Columns', 'Fluorite Cubes']],
      ['mandala', ['Flower Sun at Sea'], { keep: true }],
      ['reaction', ['Coral Growth']],
      ['knot', ['Pearl String', 'Tied and Untied']],
    ],
  },
  {
    id: 'midday', name: 'Midday', mood: 'bright and busy', from: 11.5, winter: 0, summer: 0, pace: 1, speed: 1, sky: [92, 96],
    palettes: [32, 39, 40, 31, 45],
    plays: [
      ['city', ['A City Is Born'], { sky: true }],
      ['gears', ['The Machine', 'Brass Works', 'Fine Watch'], { keep: true }],
      ['kaleido', ['Growing Crystal', 'Jade Carousel']],
      ['orb', ['World over the Sea', 'Birth of a World'], { keep: true }],
      ['gardentown', ['A Town Takes Root', 'Gardens from Above', 'City of Canals'], { keep: true }],
      ['blocks', ['Waking Walls', 'Moving Stairs']],
      ['illusions', ['Magic Trick', 'Rolling Dots']],
      ['reaction', ['From Spot to Bone', 'Fingerprint']],
      ['layers', ['Forest Ripple', 'Candy Grid']],
      ['life', ['A Few Cells']],
      ['mandala', ['Temple Mandala', 'Mandala Blocks']],
    ],
  },
  {
    id: 'afternoon', name: 'Afternoon', mood: 'lively', from: 14, winter: 0, summer: 1, pace: 0.85, speed: 1.1, sky: [96, 64],
    palettes: [44, 32, 31, 46, 40],
    plays: [
      ['spectrum', ['The Concert', 'Sound Ring', 'Sound Wave'], { keep: true }],
      ['kaleido', ['Prism Drift', 'Crystal Swap', 'Ember Fold']],
      ['rain', ['Cafe Window'], { season: 'autumn', keep: true }],
      ['gears', ['Toy Factory', 'Neon Machine']],
      ['tunnel', ['Light in the Tunnel', 'Quiet Tunnel']],
      ['sunwindow', ['Set Pane by Pane', 'Sunflower Window', 'Blue Sun Panels'], { keep: true }],
      ['fractals', ['Wild Fractal', 'Bubble Foam']],
      ['knot', ['Candy Rope', 'Oil Flower']],
      ['starspin', ['Rose Drift', 'Star Garden']],
      ['cyclic', ['Waves to Stone', 'Silk Spiral']],
      ['spocks', ['Tellar Ember', 'Ring by Ring']],
      ['ribbons', ['Candy Tangle', 'Silk Turn']],
      ['marble', ['Marble Cube']],
    ],
  },
  {
    id: 'evening', name: 'Evening', mood: 'warm and golden', from: 17.5, winter: -1.5, summer: 1.5, pace: 1.1, speed: 0.85, sky: [60, 16],
    palettes: [26, 36, 38, 42, 51, 52],
    plays: [
      ['water', ['A Day at the Lake'], { sky: true, keep: true }],
      ['fireworks', ['New Year', 'Fireworks over the Hills', 'Harbor Fireworks'], { dates: NEW_YEAR, keep: true }],
      ['mirrors', ['Lantern Festival', 'Endless Lanterns']],
      ['smoke', ['Fire in the Woods', 'Campfire Smoke'], { keep: true }],
      ['knot', ['Golden Knot']],
      ['rain', ['Holiday Lights'], { dates: [[12, 1, 26]], keep: true }],
      ['particles', ['Golden Fountain', 'Fireflies in the Valley'], { keep: true }],
      ['metaballs', ['Lava Lamp']],
      ['skygarden', ['Sunset Harbor'], { keep: true }],
      ['fireworks', ['Fireworks Evening', 'Golden Willow'], { keep: true }],
      ['marble', ['Gold Veins']],
      ['city', ['Downtown'], { sky: true, keep: true }],
      ['gardentown', ['Round Town at Dusk'], { keep: true }],
      ['orb', ['Ember Orb']],
      ['ribbons', ['Sunset Zigzag', 'Copper Lines']],
      ['cave', ['Firefly Grotto', 'Crystal Season']],
      ['gem', ['Sun Topaz', 'Stone to Gem']],
    ],
  },
  {
    // The galaxies are the heart of the night: they come back after every two others.
    id: 'night', name: 'Night', mood: 'stars and galaxies', from: 22, winter: -1, summer: 1, pace: 1.4, speed: 0.75, sky: [4, 14],
    palettes: [34, 35, 33, 53, 47],
    plays: [
      ['fireworks', ['New Year', 'Harbor Fireworks'], { dates: NEW_YEAR, keep: true }],
      ['particles', ['Life of a Galaxy', 'Spiral Galaxy', 'Milky Way']],
      ['aurora', ['City under Northern Lights', 'Cabin by the Lake', 'One Night in the North'], { sky: true, keep: true }],
      ['orb', ['Giant Planet Rising', 'Ringed Planet'], { keep: true }],
      ['particles', ['Spiral Galaxy', 'Feather Galaxy', 'Two Galaxies Meet']],
      ['water', ['Moon Glitter'], { sky: true }],
      ['starspin', ['Star Dance', 'Spiral Stars']],
      ['particles', ['Star Nursery', 'Stardust', 'Spiral Galaxy']],
      ['wormhole', ['A Star Opens', 'Slow Drift']],
      ['city', ['Sleeping City'], { sky: true, keep: true }],
      ['particles', ['Whirlpool', 'Ring of Stars', 'Sombrero']],
      ['skygarden', ['Lamps over the Clouds'], { keep: true }],
      ['jelly', ['Moon Jellies']],
      ['cave', ['Crystal Lake', 'Amethyst Cave']],
    ],
  },
];

/** What the season brings to looks that are outdoors (`sky`) and have no weather of their own. Always only a little. */
export const SEASON_WEATHER = {
  winter: { uFxSnow: 26 },
  spring: { uFxSnow: 16, uSnowShape: 3, uSnowSize: 72, uSnowSway: 40, uFxWind: 58 }, // cherry petals
  summer: { uFxBokeh: 16, uLightsSize: 38 }, // lights in the warm air
  autumn: { uFxSnow: 14, uSnowShape: 4, uSnowSize: 74, uSnowSway: 45, uFxWind: 62 }, // leaves
};
const WEATHER = ['uFxSnow', 'uFxRain', 'uFxConfetti', 'uFxSparkle', 'uFxBokeh', 'uFxLeak', 'uFxLightning'];
const CUSTOM_PALETTE = 25; // colors someone picked stay

/** South of the equator the seasons are the other way round: there, summer time falls around New Year. */
export function isSouth(year = new Date().getFullYear()) {
  return new Date(year, 0, 1).getTimezoneOffset() < new Date(year, 6, 1).getTimezoneOffset();
}

export function seasonOf(date, south = isSouth(date.getFullYear())) {
  const quarter = Math.floor(((date.getMonth() + 10) % 12) / 3); // March, April and May are 0
  return SEASONS[(quarter + (south ? 2 : 0)) % 4];
}

export const startOf = (part, season) => part.from + (part[season] ?? 0);

const hourOf = (date) => date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

/** The part of the day it is, and how many hours it lasts. */
export function partOf(date, season = seasonOf(date)) {
  const hour = hourOf(date);
  let at = DAY_PARTS.findLastIndex((part) => hour >= startOf(part, season));
  if (at < 0) at = DAY_PARTS.length - 1; // after midnight it is still night
  const next = DAY_PARTS[(at + 1) % DAY_PARTS.length];
  const from = startOf(DAY_PARTS[at], season);
  return { part: DAY_PARTS[at], from, hours: (startOf(next, season) - from + 24) % 24 };
}

/** What a part of the day plays on this date. */
export function programme(part, date, season = seasonOf(date)) {
  const [month, day] = [date.getMonth() + 1, date.getDate()];
  return part.plays
    .map(([visual, presets, more = {}]) => ({ visual, presets, ...more }))
    .filter((each) => (!each.season || each.season === season)
      && (!each.dates || each.dates.some(([m, from, to]) => m === month && day >= from && day <= to)));
}

const dayNumber = (date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

/** Visuals with an hour of their own (Time of day), next to those with Own sky. */
const HAS_HOUR = new Set(['skygarden', 'gardentown']);

/** What the time of day makes of a preset's values: pace, the Seed of this day and round, colors, weather. */
export function dress(values, { part, item, look = 0, round, date, season, done = 0.5 }) {
  const out = { ...values };
  if (out.uSpeed !== undefined) out.uSpeed = Math.min(100, Math.round(out.uSpeed * part.speed * 100) / 100);
  // The first round has the shapes as they were made. After that every day and round has its own.
  out.uVariant = round ? 1 + ((dayNumber(date) * 37 + round * 13) % 100) : 0;
  if (!item.keep && out.uPalette !== CUSTOM_PALETTE) {
    const from = Math.floor(gene((dayNumber(date) % 97) / 97, item.visual) * part.palettes.length);
    out.uPalette = part.palettes[(from + round + look) % part.palettes.length];
  }
  const hour = Math.round(part.sky[0] + (part.sky[1] - part.sky[0]) * done);
  if (out.uOwnSky > 0) out.uOwnSkyHour = hour;
  if (HAS_HOUR.has(item.visual)) out.uDayHour = hour;
  if (item.sky && !WEATHER.some((key) => out[key] > 0)) Object.assign(out, SEASON_WEATHER[season]);
  return out;
}

export const PREVIEW_LOOKS = 3; // of each part of the day
export const PREVIEW_SECONDS = 8; // for each of them

/**
 * Goes through the day. `now` gives the time, `playable(visual, preset)` says whether that look can be
 * shown (it may have been deleted, or be too heavy for this device).
 */
export class DayPlan {
  constructor({ now = () => new Date(), playable = () => true } = {}) {
    this.now = now;
    this.playable = playable;
    this.stop();
  }

  stop() {
    this.part = null;
    this.item = null;
    this.look = 0;
    this.at = -1;
    this.round = 0;
    this.preview = null;
  }

  startPreview() {
    this.stop();
    this.preview = { part: 0, look: -1, day: this.now() };
  }

  list(part, date, season) {
    return programme(part, date, season)
      .map((item) => ({ ...item, presets: item.presets.filter((name) => this.playable(item.visual, name)) }))
      .filter((item) => item.presets.length);
  }

  /** The next look: { visual, preset, first, look, part, item, round, date, season, done }. Null when nothing is left (the preview is over). */
  next(showing = this.item?.visual) {
    return this.preview ? this.nextInPreview() : this.nextInDay(showing);
  }

  /** What next() is going to say, without going there. */
  peek(showing) {
    const ahead = Object.assign(new DayPlan(this), this, { preview: this.preview && { ...this.preview } });
    return ahead.next(showing);
  }

  nextInDay(showing) {
    const date = this.now();
    const season = seasonOf(date);
    // One visual has all its looks before anything else comes, also when the time of day changes meanwhile.
    if (this.item && this.look + 1 < this.item.presets.length) {
      this.look += 1;
      return this.say(date, season, false);
    }
    const { part } = partOf(date, season);
    const list = this.list(part, date, season);
    if (!list.length) return null;
    if (part !== this.part) {
      this.part = part;
      this.at = -1;
      this.round = 0;
    }
    for (let tries = 0; tries < list.length; tries += 1) {
      this.at += 1;
      if (this.at >= list.length) {
        this.at = 0;
        this.round += 1;
      }
      if (list[this.at].visual !== showing) break;
    }
    this.item = list[this.at];
    this.look = 0;
    return this.say(date, season, true);
  }

  /** The first looks of every part of the day, each a visual of its own. */
  nextInPreview() {
    const { day } = this.preview;
    const season = seasonOf(day);
    this.preview.look += 1;
    if (this.preview.look >= PREVIEW_LOOKS) {
      this.preview.look = 0;
      this.preview.part += 1;
    }
    this.part = DAY_PARTS[this.preview.part];
    if (!this.part) return null;
    const list = this.list(this.part, day, season);
    this.item = list[this.preview.look % list.length];
    this.look = 0;
    this.round = 0;
    return this.item ? this.say(day, season, true) : null;
  }

  say(date, season, first) {
    const { item, part, round, look, preview } = this;
    let done; // how far this part of the day is, 0-1
    if (preview) done = (preview.look + 0.5) / PREVIEW_LOOKS;
    else {
      const { from, hours } = partOf(date, season);
      done = ((hourOf(date) - from + 24) % 24) / hours;
    }
    return { visual: item.visual, preset: item.presets[look], first, look, part, item, round, date, season, done };
  }

  /** In a preview: what time it is there. done: 0-1, how far the look on screen is. */
  previewTime(done) {
    if (!this.preview || !this.part) return null;
    const season = seasonOf(this.preview.day);
    const from = startOf(this.part, season);
    const next = DAY_PARTS[(DAY_PARTS.indexOf(this.part) + 1) % DAY_PARTS.length];
    const hours = (startOf(next, season) - from + 24) % 24;
    const minutes = Math.round((from + hours * (this.preview.look + Math.min(1, done)) / PREVIEW_LOOKS) * 60 / 5) * 5;
    const two = (n) => String(n).padStart(2, '0');
    return { part: this.part, season, clock: `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}` };
  }
}

/** The line at the bottom of the screen that says what time it is in the preview. */
export function createDayLabel() {
  let el = null;
  return {
    show(time) {
      if (!time) return;
      if (!el) {
        el = document.createElement('div');
        el.id = 'day-label';
        el.append(document.createElement('strong'), document.createElement('span'));
        document.body.append(el);
      }
      el.hidden = false;
      el.firstChild.textContent = time.clock;
      el.lastChild.textContent = `${time.part.name}: ${time.part.mood}`;
    },
    hide() {
      if (el) el.hidden = true;
    },
  };
}
