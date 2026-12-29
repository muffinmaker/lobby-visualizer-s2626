// "Life cycle": a visual grows, blooms, gets old, rests and starts again as a new one, instead of
// moving the same way for ever. Off at its normal value, so every look stays as it was saved.
//
// One clock (LifeCycle, kept by Visualizer.js) runs through a life and gives out six numbers. A visual
// takes part in one or both of two ways:
// - in its shader: put LIFE_GLSL in it and draw less of itself while it is young or old, with
//   lifePart(). These numbers are built into the shader as "fully grown" while the life cycle is off,
//   so they cost nothing then.
// - in STORIES below: which sliders are lower while it is small, higher in bloom, or change when it is
//   old, counted in slider steps on top of what the sliders say. Never put a slider here that the
//   shader multiplies by the time (a turning speed): the picture would swing round.
//
// Clicks feed it (feed), and in some visuals they plant something that lives on until this life ends.
// Everything that happens is told to whoever listens (on), for example for sound.

/** Where in a life (0-1) each stage starts. */
const STAGES = [
  ['seed', 0],
  ['growing', 0.05],
  ['blooming', 0.42],
  ['old', 0.7],
  ['resting', 0.94],
];
export const STAGE_NAMES = STAGES.map(([name]) => name);
const STAGE_START = Object.fromEntries(STAGES);

const STAGE_TEXT = { seed: 'a seed', growing: 'growing', blooming: 'in full bloom', old: 'getting old', resting: 'resting' };

export const MAX_PLANTS = 12; // the size of uLifePlants in the shaders
const FEED_STEP = 0.02; // the part of a life one click is worth
const FEED_MOST = 0.07; // clicks in a row don't add up to more than this at once
const FEED_SECONDS = 1.6; // it is taken up in about this time
export const START_AGE = 0.16; // where a life starts that was just switched on, or in a visual that was just picked
export const SHOW_LIFE_FROM = 0.04; // in a show, where every visual is there for one life
const HURRY = 0.12; // lives a second, for nextStage()
const STRENGTH_SECONDS = 1.2;
/** Old things can be brought back into bloom with clicks, but not for ever. */
const EXTRA_BLOOM = 0.6; // of a life
export const REBIRTH_BLEND = 2; // seconds

/**
 * uLifeOn: 1 while a life is going on. The rest is 0-1:
 * uLifeGrow: how far it has grown (stays 1 afterwards). uLifeOld: how far it has withered.
 * uLifeBloom: 1 in full bloom. uLifeTired: old and pale; back to 0 before the end.
 * uLifeSeed: a number of this life alone, to make each one different.
 * lifePart(born, gone): how much there is of one part of the picture. born 0 comes first and 1 last;
 * gone 0 is lost first and 1 last.
 * lifeBorn and lifeGone are its two halves.
 * uLifePlants[i]: what clicks have planted. xy as in uTaps (src/taps.js), z = how grown it is, w = its own random number.
 */
export const LIFE_GLSL = `
uniform float uLifeOn;
uniform float uLifeGrow;
uniform float uLifeOld;
uniform float uLifeBloom;
uniform float uLifeTired;
uniform float uLifeSeed;
float lifeBorn(float order) {
  float from = clamp(order, 0.0, 1.0) * 0.72;
  return smoothstep(from, from + 0.28, uLifeGrow);
}
float lifeGone(float order) {
  float from = clamp(order, 0.0, 1.0) * 0.72;
  return smoothstep(from, from + 0.28, uLifeOld);
}
float lifePart(float born, float gone) {
  return uLifeOn < 0.5 ? 1.0 : lifeBorn(born) * (1.0 - lifeGone(gone));
}
`;
/**
 * After LIFE_GLSL. Petals or leaves that come loose while it gets old and sail down. p: from the middle, in picture
 * heights; spread: how far out they start; size: of one petal. Returns how much there is, and a random number.
 */
export const FALLING_GLSL = `
vec2 lifeFalling(vec2 p, float spread, float size) {
  vec2 found = vec2(0.0);
  if (uLifeOld < 0.001) return found;
  for (int i = 0; i < 16; i++) {
    vec3 r = fract(sin((float(i) + 1.0) * vec3(127.1, 311.7, 74.7) + uLifeSeed * 91.0) * 43758.5453);
    float f = (uLifeOld - 0.62 * r.x) / 0.38;
    if (f <= 0.0 || f >= 1.0) continue;
    vec2 at = spread * (0.3 + 0.7 * r.y) * vec2(cos(r.z * 6.2831853), sin(r.z * 6.2831853));
    at += vec2(0.09 * sin(f * 8.0 + r.y * 6.0) * f + 0.12 * (r.y - 0.5) * f, -1.15 * f * (0.35 + 0.65 * f));
    vec2 d = (p - at) / size;
    if (dot(d, d) > 2.0) continue;
    float a = r.z * 6.0 + f * (3.0 + 5.0 * r.x);
    d = vec2(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x);
    d.y /= 0.25 + 0.75 * abs(cos(f * 9.0 + r.x * 6.0)); // it tumbles
    float petal = length(vec2(d.x, d.y * (1.7 + 0.8 * d.x)));
    float here = smoothstep(1.0, 0.75, petal) * smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.85, f);
    if (here > found.x) found = vec2(here, r.x);
  }
  return found;
}
`;
export const PLANTS_GLSL = `
uniform vec4 uLifePlants[${MAX_PLANTS}];
uniform int uLifePlantCount;
`;

export const usesPlants = (shader) => [shader.vertex, shader.fragment].some((source) => /uniform\s+vec4\s+uLifePlants\b/.test(source ?? ''));

/** The uniforms of LIFE_GLSL, and what they are while there is no life cycle. */
export const LIFE_OFF = { uLifeOn: 0, uLifeGrow: 1, uLifeOld: 0, uLifeBloom: 0, uLifeTired: 0, uLifeSeed: 0 };

/**
 * What a life looks like in each visual. `is` is one sentence for the menu; `stages` names the five
 * stages of STAGES there. small / bloom / old: slider steps added while it is small (as a seed and
 * again at the end), in bloom and old; grown: the more it has grown. genes: settings that are a bit different in every life, by at
 * most this many steps ('any' picks from the whole list); they change between two lives.
 */
export const STORIES = {};

/** Colors that go round: past the end of the slider they start again at the other side. */
export const GO_ROUND = new Set(['uGlobalHue', 'uColorPhase', 'uHueShift']);

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The numbers of one moment in a life, at full strength. */
export function lifeAt(age) {
  const grow = clamp01(age / STAGE_START.blooming);
  const old = clamp01((age - STAGE_START.old) / (0.995 - STAGE_START.old));
  return {
    // Quick at first, so the screen is never empty for long, then settling.
    grow: grow * (1.45 - 0.45 * grow),
    old: old * old * 0.35 + old * 0.65,
    bloom: smooth(0.36, 0.5, age) * (1 - smooth(0.64, 0.78, age)),
    tired: smooth(0.68, 0.84, age) * (1 - smooth(0.93, 1, age)),
  };
}

export function stageAt(age) {
  return STAGES.reduce((now, [name, from]) => (age >= from ? name : now), 'seed');
}

/** Always the same number for the same life and setting: 0-1. */
function gene(seed, key) {
  let h = Math.floor(seed * 1e9) >>> 0;
  for (let i = 0; i < key.length; i += 1) h = Math.imul(h ^ key.charCodeAt(i), 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export class LifeCycle {
  constructor(THREE, random = Math.random) {
    this.random = random;
    this.uniforms = {
      uLifePlants: { value: Array.from({ length: MAX_PLANTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uLifePlantCount: { value: 0 },
    };
    this.listeners = new Set();
    /** 0-1: how much of it shows. The rest comes from the settings, see update(). */
    this.strength = 0;
    this.seconds = 240;
    this.differ = 0.5;
    this.appetite = 1;
    this.plants = [];
    this.begin();
    this.generation = 0;
  }

  get running() {
    return this.strength > 0.001;
  }

  /** Hear about it: { type: 'stage' | 'fed' | 'planted' | 'born', stage, generation, age, visual, x, y }. Returns a function that stops it. */
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  tell(type, more = {}) {
    const event = { type, stage: this.stage, generation: this.generation, age: this.age, visual: this.visual, ...more };
    for (const fn of this.listeners) fn(event);
  }

  /** The first life of a visual: the look just as it was chosen. */
  start(age) {
    this.generation = 0;
    this.begin(age);
    if (this.running) this.tell('stage');
  }

  /** Start a new life. `age` above 0 starts further on. */
  begin(age = 0) {
    this.age = age;
    this.stage = stageAt(age);
    this.seed = 0.001 + 0.998 * this.random();
    this.generation = (this.generation ?? 0) + 1;
    this.food = 0;
    this.hurryTo = null;
    this.extra = 0;
    this.plants = [];
  }

  /**
   * One frame. Returns 'born' when a new life starts (the picture then blends over), else null.
   * strength 0-1, minutes: how long a life takes, differ 0-1, appetite: what clicks do (1 is normal).
   */
  update(dt, { strength, minutes, differ, appetite, visual, calm = false }) {
    const was = this.running;
    // Comes and goes gently, so switching it on or off never makes the picture jump.
    this.strength += (clamp01(strength) - this.strength) * (1 - Math.exp(-dt / STRENGTH_SECONDS));
    if (strength < 0.001 && this.strength < 0.004) this.strength = 0;
    this.seconds = Math.max(10, minutes * 60);
    this.differ = differ;
    this.appetite = appetite;
    this.visual = visual;
    this.calm = calm;
    if (!this.running) return null;
    if (!was) {
      // Just turned on: young enough to see it grow right away.
      this.start(START_AGE);
      return null;
    }
    const step = dt / this.seconds;
    this.age += step;
    if (this.hurryTo !== null) {
      this.age = Math.min(this.hurryTo, this.age + dt * HURRY);
      if (this.age >= this.hurryTo) this.hurryTo = null;
    }
    if (this.food > 0) {
      const bite = Math.min(this.food, (dt / FEED_SECONDS) * Math.max(this.food, FEED_STEP * 0.25) * (calm ? 0.5 : 1));
      this.food -= bite;
      this.eat(bite, step);
    }
    for (const plant of this.plants) plant.age += dt;
    if (this.age >= 1) {
      this.hurryTo = null;
      this.begin();
      this.tell('born');
      this.tell('stage');
      return 'born';
    }
    const stage = stageAt(this.age);
    if (stage !== this.stage) {
      this.stage = stage;
      this.tell('stage');
    }
    return null;
  }

  /** Don't wait for the next stage: go there in a few seconds. */
  nextStage() {
    const next = STAGES.find(([, from]) => from > this.age + 0.004);
    this.hurryTo = next ? next[1] + 0.002 : 1;
  }

  /** Over with this one: the next frame starts a new life. */
  endNow() {
    this.age = 1;
  }

  /** One line for the menu: where this life is, and what happens there. */
  describe(visual) {
    const story = STORIES[visual];
    if (!this.running) return story?.is ? `Life cycle is off. ${story.is}` : 'Life cycle is off.';
    const stage = story?.stages?.[STAGE_NAMES.indexOf(this.stage)] ?? STAGE_TEXT[this.stage];
    return `Now: ${stage} (life ${this.generation}, ${Math.round(this.age * 100)}%)`;
  }

  /** Young things grow faster, things in bloom stay longer, old ones come back into bloom, resting ones wake up. */
  eat(bite, step) {
    const { blooming, old, resting } = STAGE_START;
    if (this.age < blooming || this.age >= resting) this.age += bite;
    else if (this.extra < EXTRA_BLOOM) {
      const back = this.age < old ? Math.min(bite * 0.6, this.age - blooming - 0.06) : bite * 1.6 + step;
      if (back <= 0) return;
      this.age -= back;
      this.extra += back;
    }
  }

  /**
   * A click. x and y: where on the screen, 0-1, y up. spot: the same place in the visual's own picture
   * (as in uTaps), for visuals that let something grow there, else null.
   */
  feed(x, y, spot) {
    if (!this.running || this.appetite < 0.01) return;
    this.food = Math.min(FEED_MOST * this.appetite, this.food + FEED_STEP * this.appetite);
    this.tell('fed', { x, y });
    if (!spot) return;
    if (this.plants.length >= MAX_PLANTS) this.plants.shift();
    this.plants.push({ x: spot.x, y: spot.y, age: 0, rnd: this.random() });
    this.tell('planted', { x, y });
  }

  /** Which settings of a visual this may move, so that they are never built into its shader meanwhile. */
  moves(visual) {
    const story = STORIES[visual] ?? {};
    return [SHARED, story].flatMap(({ small, grown, bloom, old: gone, genes }) => [small, grown, bloom, gone, genes].flatMap((part) => Object.keys(part ?? {})));
  }

  /** The six numbers for the shaders. */
  numbers() {
    if (!this.running) return LIFE_OFF;
    const { grow, old, bloom, tired } = lifeAt(this.age);
    const s = this.strength;
    return {
      uLifeOn: 1,
      uLifeGrow: 1 - (1 - grow) * s,
      uLifeOld: old * s,
      uLifeBloom: bloom * s,
      uLifeTired: tired * s,
      uLifeSeed: this.seed,
    };
  }

  /** How far a plant has come: it grows for a while, and goes with everything else. */
  plantSize(plant) {
    const { old } = lifeAt(this.age);
    const seconds = Math.min(14, 4 + this.seconds * 0.04) * (this.calm ? 1.6 : 1);
    return smooth(0, 1, plant.age / seconds) * (1 - smooth(0.2 + 0.5 * plant.rnd, 0.5 + 0.5 * plant.rnd, old));
  }

  uploadPlants() {
    const { uLifePlants, uLifePlantCount } = this.uniforms;
    uLifePlantCount.value = this.running ? this.plants.length : 0;
    this.plants.forEach((plant, i) => uLifePlants.value[i].set(plant.x, plant.y, this.plantSize(plant), plant.rnd));
  }

  /**
   * What the sliders of one visual are right now: slider steps to add, by setting. `specs` are its
   * settings and `ui` the slider values without all this.
   */
  steps(visual, specs, ui) {
    if (!this.running) return null;
    const { grow, old, bloom, tired } = lifeAt(this.age);
    const s = this.strength;
    const small = 1 - grow * (1 - old);
    const out = {};
    const add = (key, steps) => {
      if (specs[key] && steps) out[key] = (out[key] ?? 0) + steps;
    };
    const story = STORIES[visual] ?? {};
    for (const [amount, part, shared] of [[small, story.small, SHARED.small], [1 - small, story.grown], [bloom, story.bloom, SHARED.bloom], [tired, story.old, SHARED.old]]) {
      if (amount <= 0) continue;
      for (const [key, steps] of Object.entries({ ...shared, ...part })) add(key, steps * amount * s);
    }
    for (const [key, reach] of Object.entries({ ...SHARED.genes, ...story.genes })) {
      const spec = specs[key];
      if (!spec) continue;
      const r = gene(this.seed, key);
      // The first life is the look as it was chosen; the ones after it differ.
      if (this.generation <= 1 || this.differ < 0.01) continue;
      if (reach === 'any') {
        if (gene(this.seed, `${key}?`) < this.differ) add(key, spec.min + Math.floor(r * (spec.max - spec.min + 1)) - (ui[key] ?? spec.value));
      } else {
        const steps = (r * 2 - 1) * reach * this.differ;
        add(key, spec.kind === 'count' ? Math.round(steps) : steps);
      }
    }
    return out;
  }
}

/** What every visual does. A story can put its own number in place of one of these. */
const SHARED = {
  small: {},
  bloom: { uBloom: 12, uSaturation: 6 },
  old: { uSaturation: -26, uBrightness: -9, uSpeed: -4 },
  genes: { uGlobalHue: 45, uColorPhase: 60 },
};
