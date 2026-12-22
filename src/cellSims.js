import * as THREE from 'three';

/**
 * Cellular-automaton simulations (Game of Life and Cyclic) on a small ping-pong
 * pair of render targets, the same way reactionDiffusion.js works. Each frame the
 * Visualizer calls step(); the display shader then reads `texture` and colours it.
 *
 * Every sim takes a "population" from 0 to 1. 0.5 is the normal rule; lower thins
 * the cells out until the picture dies back, higher crowds it.
 */

const SIM_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}`;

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

  float r = hash(vUv * 917.0 + uRand);
  // High population: crowded cells sometimes survive, so colonies grow thicker.
  if (me > 0.5 && n > 3.5 && n < 4.5 && hash(vUv * 523.0 + uRand * 2.3) < uCrowd) next = 1.0;
  if (r < uSpawn) next = 1.0;               // a few random births keep it going
  if (r > 1.0 - uCull) next = 0.0;          // low population: random deaths thin it out

  if (uSeedOn > 0.5) {
    vec2 d = vUv - uSeedPos;
    d -= floor(d + 0.5);
    d.x *= uAspect;
    if (length(d) < uSeedRadius && hash(vUv * 331.0 + uRand * 1.7) < 0.45) next = 1.0;
  }

  float trail = max(next, c.g * uFade);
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
varying vec2 vUv;
${HASH}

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
    if (length(d) < uSeedRadius) {
      ns = floor(hash(vUv * 211.0 + uRand) * uStates);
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

/* ------------------------------ Shared base ---------------------------- */

class CellSim {
  constructor(renderer, simFrag, initFrag, simUniforms, initUniforms) {
    this.renderer = renderer;
    this.targets = [];
    this.width = 0;
    this.height = 0;
    this.stepCarry = 0;
    this.seedTimer = 0;
    this.beatCooldown = 0;
    this.lastStep = -1;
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
      vertexShader: SIM_VERT,
      fragmentShader: simFrag,
      depthTest: false,
      depthWrite: false,
    });
    this.initMaterial = new THREE.ShaderMaterial({
      uniforms: { uSeed: { value: 0 }, ...initUniforms },
      vertexShader: SIM_VERT,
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

  get texel() {
    return this.simMaterial.uniforms.uTexel.value;
  }

  ensureSize(rows, aspect) {
    const a = Math.max(0.3, Math.min(4, aspect || 1));
    const h = Math.max(16, Math.round(rows));
    const w = Math.max(16, Math.round(h * a));
    if (w === this.width && h === this.height && this.targets.length === 2) return;
    this.width = w;
    this.height = h;
    this.targets.forEach((rt) => rt.dispose());
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, {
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
    this.initMaterial.uniforms.uSeed.value = Math.random() * 100;
    this.quad.material = this.initMaterial;
    const prevTarget = this.renderer.getRenderTarget();
    // Both grids get the same cells, so nothing animates in from an old or empty grid.
    for (const target of this.targets) {
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, this.camera);
    }
    this.renderer.setRenderTarget(prevTarget);
    this.quad.material = this.simMaterial;
  }

  dropSeed(radius) {
    const u = this.simMaterial.uniforms;
    u.uSeedOn.value = 1;
    u.uSeedPos.value.set(Math.random(), Math.random());
    u.uSeedRadius.value = radius;
  }

  /** Seed drops on a timer (Seed drops slider) and on Music Mode beats. */
  updateSeeds(dt, params, radius) {
    const seedRate = Math.max(0, params.seeds ?? 0);
    this.seedTimer += dt * seedRate * 0.8;
    this.beatCooldown -= dt;
    if (this.seedTimer >= 1) {
      this.seedTimer -= 1;
      this.dropSeed(radius * (0.7 + Math.random() * 0.6));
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
      const fast = smoothstep(0.35, 0.8, perSecond * this.frameTime);
      this.phase = this.stepCarry + (1 - this.stepCarry) * fast;
    }
    if (!steps) return;
    const u = this.simMaterial.uniforms;
    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    for (let i = 0; i < steps; i++) {
      const [src, dst] = this.targets;
      u.uPrev.value = src.texture;
      u.uRand.value = Math.random() * 100;
      this.renderer.setRenderTarget(dst);
      this.renderer.render(this.scene, this.camera);
      this.targets.reverse();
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
    }, { uDensity: { value: 0.3 } });
    this.lastRule = -1;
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

    this.updateSeeds(dt, { ...params, seeds: (params.seeds ?? 0) * (0.3 + pop * 1.4) }, 0.05);
    const speed = Math.max(0, params.speed ?? 0);
    if (speed < 0.002) return;
    this.runSteps(dt, 3 + speed * 60, params.lite ? 2 : 4);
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
    }, { uStates: { value: 3 } });
    this.lastStyle = -1;
  }

  /** params: { style, population, seeds, cells, trail, speed, beat, lite, aspect } */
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

    this.updateSeeds(dt, params, 0.06);
    const speed = Math.max(0, params.speed ?? 0);
    if (speed < 0.002) return;
    this.runSteps(dt, 6 + speed * 80, params.lite ? 2 : 4);
  }
}
