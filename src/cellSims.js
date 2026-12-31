import * as THREE from 'three';
import { seededRandom } from './seed.js';
import { FLAT_VERTEX } from './shaders/common.js';

/**
 * Cellular-automaton simulations (Game of Life and Cyclic) on a small ping-pong
 * pair of render targets, the same way reactionDiffusion.js works. Each frame the
 * Visualizer calls step(); the display shader then reads `texture` and colours it.
 *
 * Every sim takes a "population" from 0 to 1. 0.5 is the normal rule; lower thins
 * the cells out until the picture dies back, higher crowds it.
 */

const HASH = `
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}`;

/* ---------------------------- Game of Life ---------------------------- */

// R = alive (0/1), G = glow trail (fades after death), B = age (how long alive).
const LIFE_FRAG = `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uBirth;
uniform float uSurvive;
uniform float uRand;
uniform float uSpawn;
uniform float uCull;
uniform float uCrowd;
uniform float uFade;
uniform float uSeedOn;
uniform vec2 uSeedPos;
uniform float uSeedRadius;
uniform float uAspect;
uniform float uBomb; // 0: a plain seed drop, 1: someone clicked, 2: the same without the glow (Calm)
varying vec2 vUv;
${HASH}

float alive(vec2 o) {
  return step(0.5, texture2D(uPrev, vUv + o * uTexel).r);
}

// Is bit n set in an integer mask stored as a float?
float bit(float mask, float n) {
  return mod(floor(mask / pow(2.0, n) + 0.001), 2.0);
}

void main() {
  vec4 c = texture2D(uPrev, vUv);
  float me = step(0.5, c.r);
  float n = alive(vec2(-1.0, -1.0)) + alive(vec2(0.0, -1.0)) + alive(vec2(1.0, -1.0))
          + alive(vec2(-1.0, 0.0)) + alive(vec2(1.0, 0.0))
          + alive(vec2(-1.0, 1.0)) + alive(vec2(0.0, 1.0)) + alive(vec2(1.0, 1.0));
  float next = me > 0.5 ? bit(uSurvive, n) : bit(uBirth, n);

  float glow = 0.0;
  float r = hash(vUv * 917.0 + uRand);
  // High population: crowded cells sometimes survive, so colonies grow thicker.
  if (me > 0.5 && n > 3.5 && n < 4.5 && hash(vUv * 523.0 + uRand * 2.3) < uCrowd) next = 1.0;
  if (r < uSpawn) next = 1.0;               // a few random births keep it going
  if (r > 1.0 - uCull) next = 0.0;          // low population: random deaths thin it out

  if (uSeedOn > 0.5) {
    vec2 d = vUv - uSeedPos;
    d -= floor(d + 0.5);
    d.x *= uAspect;
    if (uBomb < 0.5) {
      if (length(d) < uSeedRadius && hash(vUv * 331.0 + uRand * 1.7) < 0.45) next = 1.0;
    } else {
      // A seed bomb: the same cells in all four corners, so it opens like a flower, in a hole blown
      // into what was there. Four gliders fly out of it (in the rules that have them).
      vec2 cell = abs(floor(vUv / uTexel) - floor(uSeedPos / uTexel));
      cell = min(cell, 1.0 / uTexel - cell);
      float reach = floor(uSeedRadius / uTexel.y);
      float away = length(cell);
      if (away < reach + 6.0) {
        next = away < reach ? step(hash(cell * 0.137 + uRand), 0.42) : 0.0;
        if (uBomb < 1.5) glow = 1.0 - 0.6 * away / (reach + 6.0);
        vec2 g = cell - floor(reach * 0.7071 + 1.5);
        if (min(g.x, g.y) > -0.5 && max(g.x, g.y) < 2.5) {
          next = g.y > 1.5 ? 1.0 : (g.y > 0.5 ? step(1.5, g.x) : step(abs(g.x - 1.0), 0.5));
        }
      }
    }
  }

  float trail = max(max(next, glow), c.g * uFade);
  float age = next > 0.5 ? (me > 0.5 ? min(c.b + 0.02, 1.0) : 0.0) : c.b;
  gl_FragColor = vec4(next, trail, age, 1.0);
}`;

const LIFE_INIT = `
precision highp float;
uniform float uSeed;
uniform float uDensity;
varying vec2 vUv;
${HASH}
void main() {
  float on = step(hash(vUv * 1000.0 + uSeed), uDensity);
  gl_FragColor = vec4(on, on, 0.0, 1.0);
}`;

/** Birth / survive neighbour counts. Order matches uRule in uniformSpecs.js. */
export const LIFE_RULES = [
  { name: 'Conway', birth: [3], survive: [2, 3] },
  { name: 'HighLife', birth: [3, 6], survive: [2, 3] },
  { name: 'Day & Night', birth: [3, 6, 7, 8], survive: [3, 4, 6, 7, 8] },
  { name: 'Maze', birth: [3], survive: [1, 2, 3, 4, 5] },
  { name: 'Coral', birth: [3], survive: [4, 5, 6, 7, 8] },
  { name: 'Amoeba', birth: [3, 5, 7], survive: [1, 3, 5, 8] },
];

const mask = (counts) => counts.reduce((m, n) => m + 2 ** n, 0);

/* ------------------------------ Cyclic CA ----------------------------- */

// R = state / states, G = flash when a cell just moved on (fades), B = 1 for an empty cell.
const CYCLIC_FRAG = `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uStates;
uniform float uThreshold;
uniform float uMoore;
uniform float uRand;
uniform float uGo;
uniform float uEasy;
uniform float uCull;
uniform float uRevive;
uniform float uFade;
uniform float uSeedOn;
uniform vec2 uSeedPos;
uniform float uSeedRadius;
uniform float uAspect;
uniform float uSeedShape;
varying vec2 vUv;
${HASH}

// Where a spot is in the dropped shape: 0 in the middle, 1 on the rim, more outside. y is up.
float dropDepth(vec2 q) {
  vec2 a = abs(q);
  if (uSeedShape < 0.5) return length(q);                       // circle
  if (uSeedShape < 1.5) return max(a.x, a.y) / 0.85;            // square
  if (uSeedShape < 2.5) return (a.x + a.y) / 1.15;              // diamond
  if (uSeedShape < 3.5) return max(-q.y / 0.6, a.x * 1.75 + q.y); // triangle
  if (uSeedShape < 4.5) {                                       // star
    float slice = 6.2831853 / 5.0;
    float turn = abs(mod(atan(q.x, q.y) + slice * 0.5, slice) - slice * 0.5);
    return length(q) * (cos(turn) + sin(turn) * 2.1) / 1.15;
  }
  if (uSeedShape < 5.5) return length(vec2(q.x, q.y * 1.1 + 0.1 - 0.6 * sqrt(a.x))) / 0.9; // heart
  if (uSeedShape < 6.5) return abs(length(q) - 0.75) / 0.25;    // ring
  return max(min(a.x, a.y) / 0.32, max(a.x, a.y));              // cross
}

// State of a neighbour, or -10 when it is empty (so it never matches).
float stateAt(vec2 o) {
  vec4 t = texture2D(uPrev, vUv + o * uTexel);
  return t.b > 0.5 ? -10.0 : floor(t.r * uStates + 0.5);
}

void main() {
  vec4 c = texture2D(uPrev, vUv);
  float empty = step(0.5, c.b);
  float s = mod(floor(c.r * uStates + 0.5), uStates);
  float want = mod(s + 1.0, uStates);
  float sR = stateAt(vec2(1.0, 0.0));
  float sL = stateAt(vec2(-1.0, 0.0));
  float sU = stateAt(vec2(0.0, 1.0));
  float sD = stateAt(vec2(0.0, -1.0));
  float n = step(abs(sR - want), 0.5) + step(abs(sL - want), 0.5)
          + step(abs(sU - want), 0.5) + step(abs(sD - want), 0.5);
  if (uMoore > 0.5) {
    n += step(abs(stateAt(vec2(1.0, 1.0)) - want), 0.5);
    n += step(abs(stateAt(vec2(-1.0, 1.0)) - want), 0.5);
    n += step(abs(stateAt(vec2(1.0, -1.0)) - want), 0.5);
    n += step(abs(stateAt(vec2(-1.0, -1.0)) - want), 0.5);
  }

  float r = hash(vUv * 733.0 + uRand);
  float r2 = hash(vUv * 191.0 + uRand * 3.1);
  // Above 50% population, cells one neighbour short of the threshold sometimes move on anyway.
  float moves = step(uThreshold, n) * step(r, uGo);
  moves = max(moves, step(uThreshold - 1.0, n) * step(n, uThreshold - 0.5) * step(r, uEasy));
  float ns = moves > 0.5 ? want : s;
  float flash = max(moves, c.g * uFade);

  // Below 50% population, cells drop out and leave dark holes; neighbours refill them slowly.
  if (empty > 0.5) {
    float nb = sR >= 0.0 ? sR : (sL >= 0.0 ? sL : (sU >= 0.0 ? sU : sD));
    if (nb >= 0.0 && r2 < uRevive) {
      ns = nb;
      empty = 0.0;
      flash = 1.0;
    } else {
      ns = s;
      flash = c.g * uFade;
    }
  } else if (r2 > 1.0 - uCull) {
    empty = 1.0;
  }

  if (uSeedOn > 0.5) {
    vec2 d = vUv - uSeedPos;
    d -= floor(d + 0.5);
    d.x *= uAspect;
    float depth = dropDepth(d / uSeedRadius);
    if (depth < 1.0) {
      float pick = floor(hash(vUv * 211.0 + uRand) * uStates);
      // The circle is a burst of random cells. In the other shapes that would hide the outline,
      // so they are bands of color, each one step ahead of the band around it: the shape
      // shows clearly and then spreads outward as a wave.
      if (uSeedShape > 0.5) pick = mod(floor(hash(vec2(uRand, 7.0)) * uStates) + 2.0 - floor(depth * 3.0), uStates);
      ns = pick;
      empty = 0.0;
      flash = 1.0;
    }
  }

  gl_FragColor = vec4((ns + 0.001) / uStates, flash, empty, 1.0);
}`;

const CYCLIC_INIT = `
precision highp float;
uniform float uSeed;
uniform float uStates;
varying vec2 vUv;
${HASH}
void main() {
  float s = floor(hash(vUv * 1000.0 + uSeed) * uStates);
  gl_FragColor = vec4((s + 0.001) / uStates, 0.0, 0.0, 1.0);
}`;

/** Order matches uStyle in uniformSpecs.js. */
export const CYCLIC_STYLES = [
  { name: 'Spirals', states: 3, threshold: 3, moore: true },
  { name: 'Waves', states: 14, threshold: 1, moore: false },
  { name: 'Crystals', states: 5, threshold: 2, moore: false },
  { name: 'Storm', states: 8, threshold: 2, moore: true },
];

/** Drop shapes the shader can draw (see dropDepth). Circle is the normal one. */
const DROP_SHAPES = 8;
/** Drop shape menu: 0 = Circle, 1 = Mixed (a new shape each time), then the other shapes in order. */
const DROP_MIXED = 1;

/** Part of the Speed slider (0..1) from which Cyclic runs at its full pace: slider 30. */
const CYCLIC_FULL_PACE = 0.3;

/**
 * How much slower than its normal pace Cyclic runs at low Speed. The rules used to take at least
 * 6 steps a second, so slow was never slow. Now it goes from a tenth of that at 0 up to 1 (no
 * change) at 30, without a jump on the way.
 */
function cyclicPace(speed) {
  const slider = Math.pow(speed / 1.2, 1 / 1.75); // undo the slider's curve: 0..1
  const below = 1 - clamp01(slider / CYCLIC_FULL_PACE);
  return Math.pow(10, -below * below);
}

/** Zoomed in further than this, cells are so big on screen that Calm slows them down, and Life watches for an empty view. */
const CLOSE_UP = 5;

/** Calm: the bigger the cells on screen, the fewer changes a second, so big squares never flicker. */
function calmPace(params) {
  if (!params.calm) return 1;
  return Math.min(1, CLOSE_UP / Math.max(params.uniforms?.uZoom?.value ?? 1, 0.3));
}

/* ------------------------------ Shared base ---------------------------- */

class CellSim {
  /** grids: how many steps are kept, newest first. Two is enough to animate from one to the next. */
  constructor(renderer, simFrag, initFrag, simUniforms, initUniforms, grids = 2) {
    this.renderer = renderer;
    this.grids = grids;
    /** 0: a cell changes within one step. 1: its change runs on over later steps (see runSteps). */
    this.overlap = 0;
    this.targets = [];
    this.width = 0;
    this.height = 0;
    this.stepCarry = 0;
    this.seedTimer = 0;
    this.beatCooldown = 0;
    this.lastStep = -1;
    this.taps = [];
    this.random = Math.random;
    /** How far the picture is from the previous step (0) to the newest one (1). */
    this.phase = 1;
    this.frameTime = 1 / 60;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const common = {
      uPrev: { value: null },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uRand: { value: 0 },
      uFade: { value: 0.9 },
      uSeedOn: { value: 0 },
      uSeedPos: { value: new THREE.Vector2(0.5, 0.5) },
      uSeedRadius: { value: 0.05 },
      uAspect: { value: 1 },
    };
    this.simMaterial = new THREE.ShaderMaterial({
      uniforms: { ...common, ...simUniforms },
      vertexShader: FLAT_VERTEX,
      fragmentShader: simFrag,
      depthTest: false,
      depthWrite: false,
    });
    this.initMaterial = new THREE.ShaderMaterial({
      uniforms: { uSeed: { value: 0 }, ...initUniforms },
      vertexShader: FLAT_VERTEX,
      fragmentShader: initFrag,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.simMaterial);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get texture() {
    return this.targets[0]?.texture ?? null;
  }

  /** The grid one step ago, so a shader can animate from it to `texture`. */
  get previousTexture() {
    return this.targets[1]?.texture ?? null;
  }

  /** The grid this many steps ago (0 = the newest). */
  textureAgo(steps) {
    return this.targets[steps]?.texture ?? null;
  }

  get texel() {
    return this.simMaterial.uniforms.uTexel.value;
  }

  ensureSize(rows, aspect) {
    const a = Math.max(0.3, Math.min(4, aspect || 1));
    const h = Math.max(16, Math.round(rows));
    const w = Math.max(16, Math.round(h * a));
    if (w === this.width && h === this.height && this.targets.length === this.grids) return;
    // Another cell size is a fresh board, all noise at first: the Visualizer blends it in.
    if (this.targets.length && h !== this.height) this.startedOver = true;
    this.width = w;
    this.height = h;
    this.targets.forEach((rt) => rt.dispose());
    this.targets = Array.from({ length: this.grids }, () => new THREE.WebGLRenderTarget(w, h, {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    }));
    this.simMaterial.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.simMaterial.uniforms.uAspect.value = w / h;
    this.reseed();
  }

  reseed() {
    if (!this.targets.length) return;
    this.random = seededRandom(this.seed, this.round);
    this.initMaterial.uniforms.uSeed.value = this.random() * 100;
    this.quad.material = this.initMaterial;
    const prevTarget = this.renderer.getRenderTarget();
    // All grids get the same cells, so nothing animates in from an old or empty grid.
    for (const target of this.targets) {
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, this.camera);
    }
    this.renderer.setRenderTarget(prevTarget);
    this.quad.material = this.simMaterial;
  }

  /** The life cycle starts a new life (src/lifeCycle.js). */
  rebirth() {
    this.round = (this.round ?? 0) + 1;
    this.reseed();
  }

  /** The Seed slider (src/seed.js): start over from this number. */
  plant(seed) {
    this.seed = seed;
    this.round = 0;
    this.seedTimer = 0;
    this.reseed();
  }

  dropSeed(radius) {
    const u = this.simMaterial.uniforms;
    u.uSeedOn.value = 1;
    u.uSeedPos.value.set(this.random(), this.random());
    u.uSeedRadius.value = radius;
  }

  /** Someone clicked (src/taps.js). One seed fits in a step, so quick clicks wait in line. */
  tap(x, y, size, calm, uniforms) {
    const at = (value, zoom, pan) => {
      const v = (value - 0.5) / Math.max(zoom, 0.3) + 0.5 + pan * 0.02; // as in the visuals' shaders
      return v - Math.floor(v);
    };
    const zoom = uniforms.uZoom.value;
    this.taps.push({ x: at(x, zoom, uniforms.uPanX.value), y: at(y, zoom, uniforms.uPanY.value), size, calm });
    if (this.taps.length > 6) this.taps.shift();
  }

  /** Put the next click in the grid, and take a step right away so it shows. */
  dropTap(radius) {
    const tap = this.taps.shift();
    if (!tap) return null;
    this.dropSeed(radius * tap.size);
    this.simMaterial.uniforms.uSeedPos.value.set(tap.x, tap.y);
    this.stepCarry = Math.max(this.stepCarry, 1);
    return tap;
  }

  /** Seed drops on a timer (Seed drops slider) and on Music Mode beats. */
  updateSeeds(dt, params, radius) {
    const seedRate = Math.max(0, params.seeds ?? 0);
    this.seedTimer += dt * seedRate * 0.8;
    this.beatCooldown -= dt;
    if (this.seedTimer >= 1) {
      this.seedTimer -= 1;
      this.dropSeed(radius * (0.7 + this.random() * 0.6));
    } else if ((params.beat ?? 0) > 0.5 && this.beatCooldown <= 0) {
      this.beatCooldown = 0.3;
      this.dropSeed(radius);
    }
  }

  runSteps(dt, perSecond, cap) {
    this.stepCarry = Math.min(this.stepCarry + dt * perSecond, cap);
    const steps = Math.floor(this.stepCarry);
    this.stepCarry -= steps;
    if (dt > 0) {
      // stepCarry is how much of the wait for the next step has passed. When steps come almost
      // every frame there is no time to animate between them, so show the newest one directly.
      this.frameTime += (dt - this.frameTime) * 0.05;
      // Changes that run on over several steps have time enough, so they keep the exact moment.
      const fast = smoothstep(0.35, 0.8, perSecond * this.frameTime) * (1 - this.overlap);
      this.phase = this.stepCarry + (1 - this.stepCarry) * fast;
    }
    if (!steps) return;
    const u = this.simMaterial.uniforms;
    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    for (let i = 0; i < steps; i++) {
      const src = this.targets[0];
      const dst = this.targets[this.targets.length - 1]; // the oldest grid makes room for the new one
      u.uPrev.value = src.texture;
      u.uRand.value = this.random() * 100;
      this.renderer.setRenderTarget(dst);
      this.renderer.render(this.scene, this.camera);
      this.targets.unshift(this.targets.pop());
      u.uSeedOn.value = 0;
    }
    this.renderer.autoClear = prevAutoClear;
    this.renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.targets.forEach((rt) => rt.dispose());
    this.targets = [];
    this.simMaterial.dispose();
    this.initMaterial.dispose();
    this.quad.geometry.dispose();
  }
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));

const smoothstep = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Rows of cells from the Cell size slider (0 = big cells, 1 = tiny cells). */
function cellRows(cells, lite) {
  const t = clamp01(cells ?? 0.5);
  const rows = 50 + Math.round(t * 10) * 25; // 50..300, in steps so dragging doesn't reseed every pixel
  return lite ? Math.min(rows, 180) : rows;
}

export class LifeSim extends CellSim {
  constructor(renderer) {
    super(renderer, LIFE_FRAG, LIFE_INIT, {
      uBirth: { value: mask([3]) },
      uSurvive: { value: mask([2, 3]) },
      uSpawn: { value: 0 },
      uCull: { value: 0 },
      uCrowd: { value: 0 },
      uBomb: { value: 0 },
    }, { uDensity: { value: 0.3 } });
    this.lastRule = -1;
    this.lookTimer = 0;
    this.looking = false;
    this.viewEmpty = false;
  }

  /**
   * Close up only a few cells fit on screen, and now and then none of them is alive. So every half second,
   * look whether anything lives in view. The graphics card answers a few frames later, so nothing waits for it.
   */
  watchView(dt, uniforms) {
    const zoom = uniforms?.uZoom?.value ?? 1;
    if (zoom <= CLOSE_UP) {
      this.viewEmpty = false;
      return;
    }
    this.lookTimer += dt;
    if (this.looking || this.lookTimer < 0.5) return;
    this.lookTimer = 0;
    this.looking = true;
    const { width, height } = this;
    const cells = new Uint8Array(width * height * 4);
    const x = 0.5 + uniforms.uPanX.value * 0.02; // the middle of the view, as in life.js
    const y = 0.5 + uniforms.uPanY.value * 0.02;
    const answer = this.renderer.readRenderTargetPixelsAsync(this.targets[0], 0, 0, width, height, cells);
    // three.js leaves its buffer connected while it waits, which would break other reads (src/taps.js).
    const gl = this.renderer.getContext();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    answer.then(() => {
      let living = 0;
      const wrap = (value, size) => ((value % size) + size) % size;
      for (let row = Math.floor((y - 0.5 / zoom) * height); row < (y + 0.5 / zoom) * height; row += 1) {
        for (let col = Math.floor((x - 0.5 / zoom) * width); col < (x + 0.5 / zoom) * width; col += 1) {
          if (cells[(wrap(row, height) * width + wrap(col, width)) * 4] > 127) living += 1;
        }
      }
      this.viewEmpty = living === 0;
    }).catch(() => {}).finally(() => { this.looking = false; }); // graphics memory lost: look again later
  }

  /** Nothing alive in view: let a seed drop land there. */
  dropInView(uniforms) {
    const zoom = uniforms.uZoom.value;
    const spot = (pan) => {
      const at = 0.5 + pan * 0.02 + (this.random() - 0.5) * 0.6 / zoom;
      return at - Math.floor(at);
    };
    this.dropSeed(0.05);
    this.simMaterial.uniforms.uSeedPos.value.set(spot(uniforms.uPanX.value), spot(uniforms.uPanY.value));
    this.viewEmpty = false;
  }

  /** params: { rule, population, seeds, cells, trail, speed, beat, lite, aspect } */
  step(dt, params, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    const pop = clamp01(params.population ?? 0.5);
    this.initMaterial.uniforms.uDensity.value = 0.04 + pop * 0.5;
    this.ensureSize(cellRows(params.cells, params.lite), params.aspect);

    const ruleIdx = Math.max(0, Math.min(LIFE_RULES.length - 1, Math.round(params.rule ?? 0)));
    const rule = LIFE_RULES[ruleIdx];
    const u = this.simMaterial.uniforms;
    u.uBirth.value = mask(rule.birth);
    u.uSurvive.value = mask(rule.survive);
    if (this.lastRule !== -1 && this.lastRule !== ruleIdx) this.reseed();
    this.lastRule = ruleIdx;

    // Population: 0.5 = the plain rule. Below, random deaths; above, random births.
    const low = clamp01((0.5 - pop) * 2);
    const high = clamp01((pop - 0.5) * 2);
    u.uCull.value = low * low * 0.12;
    u.uSpawn.value = 0.00004 + high * 0.0002;
    u.uCrowd.value = high * 0.15;
    u.uFade.value = 0.55 + clamp01(params.trail ?? 0.5) * 0.44;

    const tap = this.dropTap(0.09);
    if (tap) {
      u.uBomb.value = tap.calm ? 2 : 1;
    } else if (!u.uSeedOn.value) {
      u.uBomb.value = 0;
      this.updateSeeds(dt, { ...params, seeds: (params.seeds ?? 0) * (0.3 + pop * 1.4) }, 0.05);
      if (this.viewEmpty && !u.uSeedOn.value) this.dropInView(params.uniforms);
    }
    const speed = Math.max(0, params.speed ?? 0);
    if (speed < 0.002 && !tap) return;
    this.watchView(dt, params.uniforms);
    this.runSteps(dt, (3 + speed * 60) * calmPace(params), params.lite ? 2 : 4);
  }
}

export class CyclicSim extends CellSim {
  constructor(renderer) {
    super(renderer, CYCLIC_FRAG, CYCLIC_INIT, {
      uStates: { value: 3 },
      uThreshold: { value: 3 },
      uMoore: { value: 1 },
      uGo: { value: 1 },
      uEasy: { value: 0 },
      uCull: { value: 0 },
      uRevive: { value: 0.3 },
      uSeedShape: { value: 0 },
    }, { uStates: { value: 3 } }, 5); // the newest grid and the four before it, for Smoother steps
    this.lastStyle = -1;
  }

  /** params: { style, population, seeds, dropShape, smoother, cells, trail, speed, beat, lite, aspect } */
  step(dt, params, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    const styleIdx = Math.max(0, Math.min(CYCLIC_STYLES.length - 1, Math.round(params.style ?? 0)));
    const style = CYCLIC_STYLES[styleIdx];
    const u = this.simMaterial.uniforms;
    u.uStates.value = style.states;
    u.uThreshold.value = style.threshold;
    u.uMoore.value = style.moore ? 1 : 0;
    this.initMaterial.uniforms.uStates.value = style.states;
    this.ensureSize(cellRows(params.cells, params.lite), params.aspect);
    if (this.lastStyle !== -1 && this.lastStyle !== styleIdx) this.reseed();
    this.lastStyle = styleIdx;

    const pop = clamp01(params.population ?? 0.5);
    const low = clamp01((0.5 - pop) * 2);
    const high = clamp01((pop - 0.5) * 2);
    u.uGo.value = 1 - low * 0.3;
    u.uEasy.value = high * 0.35;
    u.uCull.value = low * 0.1;
    u.uRevive.value = 0.35 * (1 - low) * (1 - low);
    u.uFade.value = 0.55 + clamp01(params.trail ?? 0.5) * 0.44;

    this.overlap = clamp01((params.smoother ?? 0) * 3);
    const speed = Math.max(0, params.speed ?? 0);
    const pace = cyclicPace(speed) * calmPace(params);
    // Drops slow down with the rest, and wait for the next step so none gets lost.
    if (!u.uSeedOn.value) {
      const choice = Math.round(params.dropShape ?? 0);
      // Shapes are drawn larger than the circle, so their outline shows on big cells too.
      const radius = choice === 0 ? 0.06 : 0.12;
      if (!this.dropTap(radius * 2)) this.updateSeeds(dt, { ...params, seeds: (params.seeds ?? 0) * pace }, radius);
      if (u.uSeedOn.value) {
        u.uSeedShape.value = choice === DROP_MIXED
          ? Math.floor(this.random() * DROP_SHAPES)
          : Math.max(0, choice - 1);
      }
    }
    this.runSteps(dt, (6 + speed * 80) * pace, params.lite ? 2 : 4);
  }
}
