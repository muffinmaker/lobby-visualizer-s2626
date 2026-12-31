// "Auto, a few at a time": the sliders play like instruments in a piece of music. One comes in, then
// another; when enough of them play, the oldest goes back to where the preset had it and a new one takes
// over. So the picture keeps changing, but it stays the look it is. (Auto moves every slider at once.)
//
// Some of them are sliders that are up already and move a little, others are guests: something the look
// doesn't have, such as floating lights, that comes in softly and leaves again. Guests that suit a visual
// come from its story (STORIES in src/lifeCycle.js), so a new visual joins in by itself.
//
// It moves the sliders themselves, like Drift. When something else moves one of them (a hand, a knob, a
// preset), it sees that the value is not the one it gave, and lets go of it.
import { inDriftAll } from './driftUtils.js';
import { worksNow } from './idleRows.js';
import { STORIES } from './lifeCycle.js';
import { randomizeUniform } from './randomize.js';

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const ease = (t) => t * t * (3 - 2 * t);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** How many may play at each step of the piece, as a part of the most there may be: it builds up, and breathes. */
const PIECE = [0.5, 1, 1, 1, 1, 0.5];
const REMEMBERED = 6; // this many others play before the same one comes back
const REMEMBERED_SMALL = 14; // and before the same light, color or movement does: every visual has those
/** How often each family is chosen. A shape or a guest is something new to see, the others only tint what is there. */
const CHANCE = { shape: 4, guest: 3, light: 1, color: 1, move: 1 };
const isSmall = (family) => family === 'light' || family === 'color' || family === 'move';
const CALM_SLOWER = 1.6;

/** How far a slider goes from its preset's value, as a part of its whole length. */
const REACH = { shape: 0.26, color: 0.16, light: 0.12, move: 0.12 };

const LIGHT = new Set(['uBloom', 'uGlow', 'uEdgeGlow', 'uHorizonGlow', 'uChevronGlow', 'uGloss', 'uGearShine', 'uDaylight', 'uLaceShimmer']);
const COLOR = new Set(['uSaturation', 'uColorSpread', 'uHueShift', 'uColorPhase']);
const MOVE = new Set(['uSpeed', 'uViewZoom']);

/** Never: too bright or too dark, out of the picture, a plan of its own (an hour of the day), or a board that starts over. */
const NOT_THESE = new Set(['uBrightness', 'uWhiteness', 'uBlackness', 'uPanX', 'uPanY', 'uVariant', 'uObjectScale', 'uZoom', 'uTrailDecay',
  'uDayHour', 'uOwnSkyHour', 'uLogoColliderBounce', 'uTransparency', 'uCellSize']);

/**
 * Never: the shader multiplies these by its clock, so after an hour one step swings the whole picture round.
 * Measured on every visual: one step at clock 0 against one at clock 3000. Those two are so nearly everywhere.
 */
const SWINGS = new Set(['uSpin', 'uColorSpeed']);
const SWINGS_IN = {
  spocks: ['uRotate'], ribbons: ['uTwistAmount'], mandala: ['uWarp'], coderain: ['uStreamLength', 'uStreamMix', 'uLetterChange'],
  spiro: ['uTwist'], layers: ['uSpeedOffset'], wormhole: ['uSpeed', 'uTunnelDepth', 'uSwirl'], rain: ['uSlide', 'uTraffic'],
  tunnel: ['uSpeed', 'uTwist', 'uDetail'], metaballs: ['uDrift'], kaleido: ['uSpeed'], illusions: ['uSway', 'uIllusionsRainbow'], smoke: ['uRise'],
};

/** What any look can get on top, softly: [slider, how far at most]. Only when it is off in the look. */
const GUESTS = [
  ['uFxBokeh', 20], ['uFxSparkle', 22], ['uFxLeak', 24], ['uFxGlow', 26], ['uViewSway', 26], ['uViewOrbit', 34], ['uFx3dSway', 22],
];

export class FewAtATime {
  /**
   * specs(): every setting there is, own(): only those of the visual on screen, visual(): its id.
   * heard({ key, family, comes }): one comes in, or goes back (its own sound follows along).
   * taken(key): something else moves it, or its section is locked. warm(values): these are about to be drawn.
   */
  constructor({ specs, own, values, visual, taken = () => false, warm = () => {}, heard = () => {} }) {
    Object.assign(this, { specs, own, values, visual, taken, warm, heard });
    this.voices = []; // the oldest first: { key, family, base, to, pos, gave, at, way }
    this.recent = [];
    this.on = false;
    this.most = 3;
    this.phrase = 7;
    this.restart();
  }

  /** most: sliders at the same time. phrase: seconds between one coming in and the next. */
  setOn(on, { most = 3, phrase = 7 } = {}) {
    this.on = Boolean(on);
    this.most = most;
    this.phrase = phrase;
    this.forget();
  }

  restart() {
    this.step = 0;
    this.wait = 1.5; // a new look first shows itself
    this.coming = null;
  }

  /** A new look is here: its sliders are where they belong. */
  forget() {
    this.voices = [];
    this.restart();
  }

  /** Where the sliders that play would be without it, for when it stops. */
  home() {
    const values = this.values();
    return Object.fromEntries(this.voices.filter((voice) => values[voice.key] === voice.gave).map(({ key, base }) => [key, base]));
  }

  familyOf(key) {
    if (LIGHT.has(key)) return 'light';
    if (COLOR.has(key)) return 'color';
    return MOVE.has(key) ? 'move' : 'shape';
  }

  /** Everything that could come in now: { family: [{ key, base, to }] }. */
  choices() {
    const specs = this.specs();
    const values = this.values();
    const visual = this.visual();
    const own = this.own();
    const out = {};
    const busy = (key) => this.voices.some((voice) => voice.key === key) || this.recent.slice(isSmall(this.familyOf(key)) ? 0 : -REMEMBERED).includes(key)
      || SWINGS.has(key) || SWINGS_IN[visual]?.includes(key) || this.taken(key);
    const works = (key) => worksNow(key, { ...values, shader: visual });
    const add = (family, key, to) => {
      const base = values[key];
      if (Math.abs(to - base) >= 3) (out[family] ??= []).push({ key, family, base, to: Math.round(to) });
    };
    for (const [key, spec] of Object.entries(specs)) {
      if (NOT_THESE.has(key) || !inDriftAll(spec) || spec.kind === 'rgb' || spec.kind === 'count' || busy(key)) continue;
      if (!(key in own) && !LIGHT.has(key) && !COLOR.has(key) && !MOVE.has(key)) continue;
      // What a look has switched off stays off (Noise on a planet makes it a lump), unless it is a guest below.
      if (values[key] === undefined || values[key] === spec.min || !works(key)) continue;
      const family = this.familyOf(key);
      const span = spec.max - spec.min;
      let reach = REACH[family] * span;
      // What a look has only a little of stays little: at most twice as much.
      reach = Math.min(reach, Math.max(8, values[key] - spec.min));
      if (key === 'uSpeed') reach = Math.min(reach, values[key] * 0.35);
      // Spirograph and Spiro Flow have a smaller range in which they look good: randomizeUniform knows it.
      const rolled = randomizeUniform(key, spec, { shaderId: visual });
      const away = rolled - values[key];
      // The camera only comes closer: farther away, the edges of the picture show.
      const far = (key === 'uViewZoom' ? 1 : Math.sign(away || 1)) * clamp(Math.abs(away), reach * 0.45, reach);
      const lo = spec.min + span * 0.05;
      const hi = (spec.randomMax ?? spec.max) - span * 0.1;
      add(family, key, clamp(values[key] + far, Math.min(lo, values[key]), Math.max(hi, values[key])));
    }
    const { grown, bloom } = STORIES[visual] ?? {};
    const guests = Object.entries({ ...grown, ...bloom }).filter(([, by]) => by > 12);
    for (const [key, most] of [...guests, ...GUESTS]) {
      const spec = specs[key];
      if (!spec || spec.kind === 'count' || busy(key) || values[key] !== spec.min || !works(key)) continue;
      add('guest', key, most * (0.6 + Math.random() * 0.4));
    }
    return out;
  }

  /** Mostly something new to see: shapes and guests. Of light, color and movement only one plays at a time. */
  choose() {
    const choices = this.choices();
    const families = Object.keys(choices);
    if (!families.length) return null;
    const tinted = this.voices.some((voice) => isSmall(voice.family) && voice.way > 0);
    const fresh = families.filter((family) => !tinted || !isSmall(family));
    const from = (fresh.length ? fresh : families).flatMap((family) => Array(CHANCE[family]).fill(family));
    return pick(choices[pick(from)]);
  }

  /** The next values of the sliders that play, or null. */
  update(dt, { calm = false } = {}) {
    if (!this.on) return null;
    const phrase = this.phrase * (calm ? CALM_SLOWER : 1);
    const values = this.values();
    this.voices = this.voices.filter((voice) => values[voice.key] === voice.gave && !this.taken(voice.key));

    this.wait -= dt;
    // Known a moment before it comes in, so that what it needs is built when it does.
    if (!this.coming && this.wait < 1.4) {
      this.coming = this.choose();
      if (this.coming) this.warm({ ...values, [this.coming.key]: this.coming.to });
    }
    if (this.wait <= 0) this.turn(phrase, values, calm);

    const next = {};
    for (const voice of this.voices) {
      voice.at = clamp(voice.at + (dt / (phrase * 1.1)) * voice.way, 0, 1);
      const spec = this.specs()[voice.key];
      voice.gave = clamp(Math.round(voice.base + (voice.to - voice.base) * ease(voice.at)), spec.min, spec.max);
      next[voice.key] = voice.at <= 0 && voice.way < 0 ? voice.base : voice.gave;
    }
    this.voices = this.voices.filter((voice) => voice.at > 0 || voice.way > 0);
    return Object.keys(next).length ? next : null;
  }

  /** One phrase is over: someone comes in, and someone leaves when it gets too full. */
  turn(phrase, values, calm) {
    this.wait = phrase;
    const most = calm ? Math.min(2, this.most) : this.most;
    const room = Math.max(1, Math.round(most * PIECE[this.step % PIECE.length]));
    this.step += 1;
    const { coming } = this;
    this.coming = null;
    if (coming && values[coming.key] === coming.base && !this.taken(coming.key)) {
      this.voices.push({ ...coming, at: 0, way: 1, gave: coming.base });
      this.heard({ key: coming.key, family: coming.family, comes: true });
      this.recent.push(coming.key);
      if (this.recent.length > REMEMBERED_SMALL) this.recent.shift();
    }
    const playing = this.voices.filter((voice) => voice.way > 0);
    for (const voice of playing.slice(0, Math.max(0, playing.length - room))) {
      voice.way = -1;
      this.heard({ key: voice.key, family: voice.family, comes: false });
    }
  }
}
