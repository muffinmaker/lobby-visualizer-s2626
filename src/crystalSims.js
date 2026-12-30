import { turnMatrix } from './turning.js';
import * as THREE from 'three';
import { seededRandom } from './seed.js';
import { rdSupported } from './reactionDiffusion.js';

/**
 * The growing part of Crystal 2D and Crystal 3D. Each frame the Visualizer calls step(), then
 * apply() hands the result to the visual's shader. Both go round the same way: a crystal grows,
 * stays for a while, melts away, and a new one starts from another seed.
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** How much the Speed slider hurries growth: 1 at Speed 18, 0 stands still, never more than 3. */
const hurry = (speed) => Math.min(3, Math.sqrt(Math.max(0, speed ?? 0) / 0.06));

/* ------------------------------ Crystal 2D ------------------------------ */

const FROST_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}`;

/**
 * Kobayashi's model of freezing (1993). Two things live in every spot of the grid:
 *   R = ice (0 is water, 1 is ice) and G = heat (0 is cold water, 1 is the melting point).
 * Water below the melting point freezes, and freezing gives off heat that has to flow away before
 * more can freeze. A tip that sticks out into the cold sheds its heat faster, so it runs ahead:
 * that is why ice grows arms. ε makes the surface a little keener to grow in N directions.
 *   B = which crystal the spot belongs to, A = when it froze (still counting while it is water).
 */
const FROST_FRAG = `
precision highp float;
precision highp sampler2D;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uAspect;
uniform float uClock;
uniform float uArms;
uniform float uSharp;
uniform float uHeat;
uniform float uNoise;
uniform float uMixed;
uniform float uRand;
uniform vec4 uSeed; // xy = where, z = crystal number, w = radius (0 = no new seed)
varying vec2 vUv;

const float DX = 0.03;
const float DT = 0.0002;
const float TAU_P = 0.0003;
const float EPS = 0.01;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float gTurn;
// Flow of ice through one side of a cell, from the slope g there. acrossX: is it the right/left side?
float flux(vec2 g, float acrossX) {
  if (dot(g, g) < 1e-6) return 0.0;
  float a = uArms * (atan(g.y, g.x) - gTurn);
  float e = EPS * (1.0 + uSharp * cos(a));
  float de = -EPS * uSharp * uArms * sin(a);
  return acrossX > 0.5 ? e * e * g.x - e * de * g.y : e * e * g.y + e * de * g.x;
}

void main() {
  vec4 c = texture2D(uPrev, vUv);
  vec2 dx = vec2(uTexel.x, 0.0), dy = vec2(0.0, uTexel.y);
  vec4 r = texture2D(uPrev, vUv + dx), l = texture2D(uPrev, vUv - dx);
  vec4 u = texture2D(uPrev, vUv + dy), d = texture2D(uPrev, vUv - dy);
  vec4 ru = texture2D(uPrev, vUv + dx + dy), lu = texture2D(uPrev, vUv - dx + dy);
  vec4 rd = texture2D(uPrev, vUv + dx - dy), ld = texture2D(uPrev, vUv - dx - dy);

  // Water next to ice takes over that ice's crystal number, so every crystal keeps its own direction.
  float id = c.b;
  if (c.r < 0.02) {
    float most = c.r;
    if (r.r > most) { most = r.r; id = r.b; }
    if (l.r > most) { most = l.r; id = l.b; }
    if (u.r > most) { most = u.r; id = u.b; }
    if (d.r > most) { most = d.r; id = d.b; }
  }
  gTurn = 1.5707963 + (fract(id * 64.0 * 0.618034 + 0.31) - 0.5) * uMixed * 6.2831853 / uArms;

  float h = 1.0 / DX, q = 0.25 / DX;
  float fr = flux(vec2((r.r - c.r) * h, (ru.r + u.r - rd.r - d.r) * q), 1.0);
  float fl = flux(vec2((c.r - l.r) * h, (lu.r + u.r - ld.r - d.r) * q), 1.0);
  float fu = flux(vec2((ru.r + r.r - lu.r - l.r) * q, (u.r - c.r) * h), 0.0);
  float fd = flux(vec2((rd.r + r.r - ld.r - l.r) * q, (c.r - d.r) * h), 0.0);
  float grow = (fr - fl + fu - fd) * h;

  float p = c.r, t = c.g;
  float drive = 0.9 / 3.14159265 * atan(10.0 * (1.0 - t));
  float shake = uNoise * (hash(floor(gl_FragCoord.xy / 3.0) + uRand) - 0.5);
  float dp = (grow + p * (1.0 - p) * (p - 0.5 + drive + shake)) * DT / TAU_P;
  float lap = (4.0 * (r.g + l.g + u.g + d.g) + ru.g + lu.g + rd.g + ld.g - 20.0 * t) / 6.0;
  float next = clamp(p + dp, 0.0, 1.0);
  t += lap * DT / (DX * DX) + uHeat * (next - p);

  float frozeAt = p > 0.5 ? c.a : uClock;
  if (uSeed.w > 0.0) {
    vec2 s = vUv - uSeed.xy;
    s -= floor(s + 0.5); // the grid wraps around
    s.x *= uAspect;
    if (length(s) < uSeed.w && next < 0.5) { next = 1.0; id = uSeed.z; frozeAt = uClock; }
  }
  gl_FragColor = vec4(next, t, id, frozeAt);
}`;

const FROST_CLEAR = 'void main() { gl_FragColor = vec4(0.0); }';

// A tiny copy of the grid, read back now and then to see how far the ice has come.
const FROST_LOOK = `
precision highp sampler2D;
uniform sampler2D uPrev;
varying vec2 vUv;
void main() { gl_FragColor = vec4(step(0.5, texture2D(uPrev, vUv).r)); }`;

const LOOK_W = 64;
const LOOK_H = 36;
/** Clock ticks per simulation step: the clock runs from 0 to about 1 while a crystal grows. */
const TICK = 1 / 9000;
/** A fresh crystal hurries through its first moments, so the screen is not empty for long. */
const HEAD_START = 260 * TICK;

export class FrostSim {
  constructor(renderer) {
    /** Fresh starts since the Seed slider moved. */
    this.starts = 0;
    this.renderer = renderer;
    this.targets = [];
    this.texel = new THREE.Vector2(1, 1);
    this.lastStep = -1;
    this.carry = 0;
    const ext = renderer.extensions;
    const fine = ext.has('EXT_color_buffer_float') && ext.has('OES_texture_float_linear');
    this.type = fine ? THREE.FloatType : rdSupported(renderer) ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const make = (fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({
      uniforms, vertexShader: FROST_VERT, fragmentShader, depthTest: false, depthWrite: false,
    });
    this.simMaterial = make(FROST_FRAG, {
      uPrev: { value: null },
      uTexel: { value: this.texel },
      uAspect: { value: 1 },
      uClock: { value: 0 },
      uArms: { value: 6 },
      uSharp: { value: 0.03 },
      uHeat: { value: 1.5 },
      uNoise: { value: 0.01 },
      uMixed: { value: 0 },
      uRand: { value: 0 },
      uSeed: { value: new THREE.Vector4() },
    });
    this.clearMaterial = make(FROST_CLEAR);
    this.lookMaterial = make(FROST_LOOK, { uPrev: { value: null } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.simMaterial);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.lookTarget = new THREE.WebGLRenderTarget(LOOK_W, LOOK_H, { depthBuffer: false });
    this.lookPixels = new Uint8Array(LOOK_W * LOOK_H * 4);
  }

  ensureSize(aspect, lite) {
    const h = lite ? 280 : 440;
    const w = Math.max(64, Math.round(h * clamp(aspect || 1, 0.3, 4)));
    if (w === this.width && h === this.height) return false;
    this.width = w;
    this.height = h;
    this.targets.forEach((rt) => rt.dispose());
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, {
      type: this.type,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
    }));
    this.texel.set(1 / w, 1 / h);
    this.simMaterial.uniforms.uAspect.value = w / h;
    return true;
  }

  /** Clear water, and a new list of spots where crystals will start. */
  restart(settings) {
    this.draw(this.clearMaterial, this.targets[0]);
    this.phase = 'grow';
    this.clock = 0;
    this.shown = 2;
    this.wait = 0;
    this.iced = 0;
    this.stalled = 0;
    this.lookTimer = 0;
    this.round = (this.round ?? 0) + 1;
    this.random = seededRandom(this.seed, this.starts);
    this.grown = settings;
    const aspect = this.width / this.height;
    this.tapped = false;
    const seeds = this.nextSpot ? [this.nextSpot] : [];
    this.nextSpot = null;
    // One crystal starts in the middle. More are spread out: each takes the emptiest of a few random spots.
    for (let i = seeds.length; i < settings.crystals; i += 1) {
      if (settings.crystals === 1) { seeds.push([0.5, 0.5]); break; }
      let best = null;
      let bestGap = -1;
      for (let n = 0; n < 14; n += 1) {
        const spot = [this.random(), this.random()];
        const gap = Math.min(9, ...seeds.map(([x, y]) => {
          const ax = Math.abs(spot[0] - x);
          const ay = Math.abs(spot[1] - y);
          return Math.hypot(Math.min(ax, 1 - ax) * aspect, Math.min(ay, 1 - ay));
        }));
        if (gap > bestGap) { bestGap = gap; best = spot; }
      }
      seeds.push(best);
    }
    this.spots = seeds; // for scripts/qa.mjs
    // Most start together, the rest a little later, so they end up in different sizes.
    this.seeds = seeds.map((spot, i) => ({ spot, id: (i + 0.5) / 64, at: i < seeds.length * 0.6 ? 0 : this.random() * 500 * TICK }));
  }

  /** The life cycle starts a new life (src/lifeCycle.js). */
  rebirth() {
    this.starts += 1;
    if (this.targets.length && this.grown) this.restart(this.grown);
  }

  /** The Seed slider (src/seed.js): start over from this number. */
  plant(seed) {
    this.seed = seed;
    this.starts = -1;
    this.rebirth();
  }

  /** Someone clicked (src/taps.js): a crystal starts there, or the next one does if there is no water left. */
  tap(x, y, size, calm, { uZoom, uPanX, uPanY }) {
    if (!this.targets.length) return;
    const zoom = Math.max(uZoom.value, 0.1); // as in frost.js
    const spot = [
      (x - 0.5) / zoom + 0.5 - (uPanX.value * 0.05) / (this.width / this.height),
      (y - 0.5) / zoom + 0.5 - uPanY.value * 0.05,
    ].map((v) => v - Math.floor(v));
    if (this.phase === 'melt' || this.iced > LOOK_W * LOOK_H * 0.9) {
      this.nextSpot = spot;
      if (this.phase !== 'melt') { this.phase = 'melt'; this.shown = this.clock; }
      return;
    }
    this.tapCount = (this.tapCount ?? 0) + 1;
    this.seeds.unshift({ spot, id: (40.5 + (this.tapCount % 23)) / 64, at: 0, size });
    this.tapped = true;
    this.stalled = 0;
    this.phase = 'grow';
  }

  draw(material, target) {
    const { renderer } = this;
    const before = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(before);
  }

  /** Is the crystal done? One crystal stops before it reaches the edge, many when nothing more freezes. */
  look() {
    if (this.looking) return;
    this.looking = true;
    const { round } = this;
    this.lookMaterial.uniforms.uPrev.value = this.targets[0].texture;
    this.draw(this.lookMaterial, this.lookTarget);
    // Async, so the picture never waits for the graphics card.
    this.renderer.readRenderTargetPixelsAsync(this.lookTarget, 0, 0, LOOK_W, LOOK_H, this.lookPixels).then((px) => {
      this.looking = false;
      if (this.disposed || round !== this.round || this.phase !== 'grow') return;
      let iced = 0;
      let atEdge = false;
      for (let y = 0; y < LOOK_H; y += 1) {
        for (let x = 0; x < LOOK_W; x += 1) {
          if (!px[(y * LOOK_W + x) * 4]) continue;
          iced += 1;
          if (x < 4 || y < 4 || x >= LOOK_W - 4 || y >= LOOK_H - 4) atEdge = true;
        }
      }
      const speed = (iced - this.iced) / Math.max(1e-6, this.clock - (this.lookedAt ?? 0));
      this.fastest = Math.max(this.iced ? this.fastest ?? 0 : 0, speed);
      const slow = this.grown.crystals === 1 && !this.tapped ? iced <= this.iced : speed < this.fastest * 0.05;
      this.stalled = this.clock > 0.1 && slow ? this.stalled + 1 : 0;
      this.iced = iced;
      this.lookedAt = this.clock;
      if ((this.grown.crystals === 1 && atEdge && !this.tapped) || this.stalled >= 4 || iced > LOOK_W * LOOK_H * 0.985) this.finish();
    }).catch(() => { this.looking = false; });
  }

  finish() {
    this.phase = 'stay';
    this.wait = 0;
  }

  step(dt, { uniforms: u, lite, aspect, life = null }, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    const settings = {
      arms: Math.round(u.uIceArms.value),
      crystals: clamp(Math.round(u.uIceSeeds.value), 1, 40),
      heat: u.uIceBranch.value,
      sharp: u.uIceSharp.value,
      noise: u.uIceTwigs.value,
      mixed: u.uIceTurn.value,
    };
    const resized = this.ensureSize(aspect, lite);
    const old = this.grown;
    // Another number of arms or crystals can't be changed halfway, so a new one starts at once.
    if (resized || !old || old.arms !== settings.arms || old.crystals !== settings.crystals) this.restart(settings);

    const pace = hurry(u.uSpeed.value);
    const s = this.simMaterial.uniforms;
    if (life && (this.phase !== 'grow' || life.old > 0)) {
      // Life cycle: it stays while it is in bloom, and thaws as slowly as that life gets old.
      this.phase = 'melt';
      this.shown = this.clock * (1.03 - life.old);
      return;
    }
    if (this.phase === 'grow') {
      let perSecond = u.uIceGrow.value * pace * (lite ? 0.65 : 1);
      if (life && pace > 0) perSecond = Math.max(perSecond, 5000 / (0.4 * life.seconds)); // ready when it blooms
      const rush = pace > 0 && this.clock < HEAD_START;
      this.carry = Math.min(this.carry + (rush ? 1600 : perSecond) * dt, lite ? 12 : 26);
      const steps = Math.floor(this.carry);
      this.carry -= steps;
      s.uArms.value = settings.arms;
      s.uSharp.value = settings.sharp;
      s.uHeat.value = settings.heat;
      s.uNoise.value = settings.noise;
      s.uMixed.value = settings.mixed;
      for (let i = 0; i < steps; i += 1) {
        this.clock += TICK;
        const next = this.seeds.findIndex((seed) => seed.at < this.clock);
        if (next >= 0) {
          const [{ spot, id, size = 1 }] = this.seeds.splice(next, 1);
          s.uSeed.value.set(spot[0], spot[1], id, (2.6 * Math.max(size, 0.6)) / this.height);
        } else s.uSeed.value.w = 0;
        s.uPrev.value = this.targets[0].texture;
        s.uClock.value = this.clock;
        // Each push lasts a dozen steps: shorter ones cancel each other out.
        if ((this.ticks = (this.ticks ?? 0) + 1) % 12 === 1) s.uRand.value = Math.floor(this.random() * 500);
        this.draw(this.simMaterial, this.targets[1]);
        this.targets.reverse();
      }
      this.lookTimer += dt * pace;
      if (this.lookTimer > 0.7) { this.lookTimer = 0; this.look(); }
      if (this.clock > (this.tapped ? 2 : 1)) this.finish();
      return;
    }
    if (this.phase === 'stay') {
      this.wait += dt * Math.min(1, pace);
      // A clearly different setting only shows in a new crystal, so don't keep the old one waiting.
      const changed = Math.abs(settings.heat - old.heat) > 0.08 || Math.abs(settings.sharp - old.sharp) > 0.004
        || Math.abs(settings.noise - old.noise) > 0.08 || Math.abs(settings.mixed - old.mixed) > 0.08;
      if (this.wait > u.uIceStay.value || changed) { this.phase = 'melt'; this.shown = this.clock; }
      return;
    }
    // Melting: what froze last goes first, back to the seed.
    this.shown -= dt * pace * this.clock * 0.22;
    if (this.shown < -0.02) {
      this.starts += 1;
      this.restart(settings);
    }
  }

  apply(u) {
    u.uState.value = this.targets[0].texture;
    u.uStateTexel.value.copy(this.texel);
    u.uIceNow.value = this.clock;
    u.uIceShown.value = this.phase === 'melt' ? this.shown : 2;
  }

  dispose() {
    this.disposed = true;
    this.targets.forEach((rt) => rt.dispose());
    this.targets = [];
    this.lookTarget.dispose();
    for (const material of [this.simMaterial, this.clearMaterial, this.lookMaterial]) material.dispose();
    this.quad.geometry.dispose();
  }
}

/* ------------------------------ Crystal 3D ------------------------------ */

export const MAX_GEMS = 12;
export const MAX_SLABS = 10;

const DEG = Math.PI / 180;
/** The direction a face looks: tilt away from the crystal's long axis, then around it. */
const face = (tilt, around) => [
  Math.sin(tilt * DEG) * Math.cos(around * DEG), Math.sin(tilt * DEG) * Math.sin(around * DEG), Math.cos(tilt * DEG),
];
const unit = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const sin = (deg) => Math.sin(deg * DEG);
const ring = (n, make) => Array.from({ length: n }, (_, i) => make(i));

/**
 * Wulff's rule (1901): a crystal is what is left when you cut space with one flat plane per face,
 * each as far from the middle as that face has grown. Slow faces end up big, fast ones grow
 * themselves away. So a mineral here is a list of faces: [direction, distance at Corner faces c].
 * Every face also has its twin on the opposite side. Angles are the real ones of each mineral.
 * long: grows into columns; the others stay about as long as they are wide.
 */
const OCTA = [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]].map((v) => unit(...v));
const CUBE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const DODECA = [[1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]].map((v) => unit(...v));

export const MINERALS = [
  // Quartz: six-sided column with a six-sided point; three of the point's faces can win.
  { long: true, faces: [
    ...ring(3, (i) => [face(90, i * 60), () => 0.3]),
    ...ring(6, (i) => [face(51.8, i * 60), (c) => 0.3 * sin(51.8) * (i % 2 ? 1 + 0.75 * c : 1)]),
  ] },
  // Emerald (beryl): six-sided column with a flat end and slanted edges.
  { long: true, faces: [
    ...ring(3, (i) => [face(90, i * 60), () => 0.34]),
    ...ring(6, (i) => [face(45, i * 60), (c) => 0.34 * sin(45) - 0.2 * c]),
    [face(0, 0), () => 0],
  ] },
  // Topaz: a diamond-shaped column with a roof.
  { long: true, faces: [
    ...[31, -31].map((a) => [face(90, a), () => 0.3]),
    ...[62, -62].map((a) => [face(90, a), (c) => 0.45 - 0.13 * c]),
    ...[31, 149, 211, 329].map((a) => [face(48, a), (c) => 0.3 * sin(48) - 0.1 * c]),
    [face(0, 0), () => 0.1],
  ] },
  // Calcite: twelve steep faces, called dogtooth.
  { long: true, faces: [
    ...ring(6, (i) => [face(69, Math.floor(i / 2) * 120 + (i % 2 ? 19.1 : -19.1)), () => 0.34]),
    ...ring(3, (i) => [face(44.6, i * 120), (c) => 0.7 - 0.42 * c]),
  ] },
  // Fluorite: a cube with its corners cut.
  { faces: [...CUBE.map((n) => [n, () => 0.44]), ...OCTA.map((n) => [n, (c) => 0.762 - 0.29 * c])] },
  // Diamond: two pyramids back to back with their points cut.
  { faces: [...OCTA.map((n) => [n, () => 0.42]), ...CUBE.map((n) => [n, (c) => 0.727 - 0.32 * c])] },
  // Garnet: twelve diamond-shaped faces, points cut.
  { faces: [...DODECA.map((n) => [n, () => 0.5]), ...CUBE.map((n) => [n, (c) => 0.707 - 0.24 * c])] },
];

/** Keep growing at 100 makes the growth of Crystal 3D last this many times as long. */
const LONGEST = 12;
const longer = (keep) => 1 + (LONGEST - 1) * keep;

/** The same "random" number every time for the same pair, from 0 to 1. */
const dice = (a, b) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class GemSim {
  constructor() {
    this.centers = Array.from({ length: MAX_GEMS }, () => new THREE.Vector4());
    this.turns = Array.from({ length: MAX_GEMS * 2 }, () => new THREE.Vector3());
    this.normals = Array.from({ length: MAX_SLABS }, () => new THREE.Vector3(0, 0, 1));
    // Two faces and their two twins per vec4, so it fits in the uniforms of any phone.
    this.reach = Array.from({ length: MAX_GEMS * Math.ceil(MAX_SLABS / 2) }, () => new THREE.Vector4());
    this.order = Array.from({ length: MAX_GEMS }, (_, i) => i);
    this.lastStep = -1;
    this.angle = 0.4;
    this.sway = 0;
    this.phase = 'grow';
    this.grown = 0.35; // the first one starts partly grown, so the screen is never empty
    this.wait = 0;
    this.seed = Math.floor(Math.random() * 1000);
    this.m = new THREE.Matrix4();
    this.world = new THREE.Matrix4();
    this.hand = new THREE.Matrix4();
    this.vec = new THREE.Vector3();
    this.root = new THREE.Vector3();
  }

  step(dt, { uniforms: u, life = null }, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    const pace = hurry(u.uSpeed.value);
    const keep = u.uGemKeep.value;
    this.angle = (this.angle + dt * pace * u.uSpin.value) % (Math.PI * 2);
    this.sway = (this.sway + dt * pace * 0.17) % (Math.PI * 2);
    if (life) {
      // Life cycle: as big as this life says. It gets there gently, also when it was just switched on.
      // With Keep growing it isn't done when it blooms, but goes on until it gets old.
      const wanted = Math.max(0.1, (life.grow + (life.slow - life.grow) * Math.min(1, keep * 2)) * (1 - 0.9 * life.old));
      this.grown += Math.max(-dt * 0.3, Math.min(dt * 0.3, wanted - this.grown));
      this.phase = 'stay';
      this.wait = 0;
    } else if (this.phase === 'grow') {
      this.grown = Math.min(1, this.grown + (dt * pace) / (u.uGrowTime.value * longer(keep)));
      if (this.grown >= 1) { this.phase = 'stay'; this.wait = 0; }
    } else if (this.phase === 'stay') {
      this.wait += dt * Math.min(1, pace);
      if (this.wait > u.uGrownStay.value) this.phase = 'melt';
    } else {
      this.grown -= (dt * pace) / Math.min(9, u.uGrowTime.value);
      if (this.grown <= 0) {
        this.grown = 0;
        this.phase = 'grow';
        this.seed = (this.seed + 1) % 1000;
      }
    }
    this.build(u);
  }

  /** The life cycle starts a new life (src/lifeCycle.js). */
  rebirth() {
    this.grown = 0;
    this.phase = 'grow';
    this.seed = (this.seed + 1) % 1000;
  }

  /** The Seed slider (src/seed.js): the cluster of this number, as big as the one before. */
  plant(seed) {
    this.seed = Math.floor(seededRandom(seed)() * 1000);
  }

  /** Work out where every face of every crystal is now. */
  build(u) {
    const mineral = MINERALS[clamp(Math.round(u.uMineral.value), 0, MINERALS.length - 1)];
    const wanted = clamp(u.uStoneCount.value, 1, MAX_GEMS);
    const count = Math.round(wanted);
    const { faces } = mineral;
    const spread = u.uFan.value;
    const variety = u.uVariety.value;
    const uneven = u.uUneven.value;
    const corner = u.uCorners.value;
    const stretch = mineral.long ? 0.12 + 1.5 * u.uLength.value ** 1.4 : 0.62 * u.uLength.value - 0.17;
    // How far the tip is from the middle: the lowest point where a slanted face meets the long axis.
    const tip = Math.min(...faces.filter(([n]) => Math.abs(n[2]) > 0.1).map(([n, distance]) => distance(corner) / Math.abs(n[2])));
    const middle = Math.max(0.35, tip + stretch);
    faces.forEach(([n], i) => this.normals[i].set(...n));

    this.world.makeRotationX(0.32 + 0.12 * Math.sin(this.sway));
    this.world.multiply(this.m.makeRotationY(this.angle));
    // Turned by hand (src/turning.js), on top of its own slow turning.
    const [turnX, turnY] = [u.uTurnX?.value ?? 0, u.uTurnY?.value ?? 0];
    if (turnX || turnY) this.world.premultiply(turnMatrix(this.hand, this.m, turnX, turnY, 1));

    // Keep growing: the growth lasts long times as long. New crystals keep coming all that time (from all
    // sides in turn, or in a bundle from the middle out), and the ones that are there never stop. 0 = all of them in one go, then done.
    const keep = u.uGemKeep.value;
    const long = longer(keep);
    const slowPart = 0.5 * (1 - 1 / long);
    const past = 1 + 0.25 * keep; // in the end it is a bit bigger than without
    const now = this.grown * long;
    let stride = Math.max(1, Math.round(count * 0.382));
    while (count % stride === 0 && stride > 1) stride -= 1;
    const turnOf = Array(count).fill(-1);
    for (let turn = 0, i = 0; turn < count; turn += 1, i = (i + stride) % count) {
      while (turnOf[i] >= 0) i = (i + 1) % count;
      turnOf[i] = turn;
    }

    const gems = [];
    // The fully grown cluster: how high, how low and how wide it gets.
    let top = -9;
    let bottom = 9;
    let wide = 0.3;
    for (let i = 0; i < count; i += 1) {
      const roll = (k) => dice(this.seed + i * 17.3, k);
      // Directions spread evenly over a ball (golden angle), pulled up into a bundle when Spread is low.
      const y = 1 - (2 * i + 0.6) / Math.max(count, 2);
      const a = i * 2.399963 + dice(this.seed, 1) * 6.28;
      const flat = Math.sqrt(Math.max(0, 1 - y * y));
      const lone = count === 1;
      const lean = lone ? 0 : spread;
      const dir = new THREE.Vector3(flat * Math.cos(a) + (roll(2) - 0.5) * 0.3, y, flat * Math.sin(a) + (roll(3) - 0.5) * 0.3).multiplyScalar(lean);
      dir.y += 1.001 - lean;
      dir.normalize();
      const size = 1 - (i === 0 ? 0 : variety * 0.72 * roll(4));
      // Seeds don't all start at once. Growth is quick at first and slows down as the solution runs out.
      const early = lone ? 0 : (i / count) * 0.45;
      const born = early + (lone ? 0 : ((i + (turnOf[i] - i) * spread) / count) ** 1.4 * 0.8 * (long - 1));
      const age = clamp((now - born) / (1 - early), 0, 1);
      const slow = clamp((now - born) / (long - born), 0, 1);
      const grown = ((1 - (1 - age) ** 1.8) * (1 - slowPart) + slow * slowPart) * past;
      const thick = size * grown ** 1.15;
      const tall = size * grown ** 0.8;
      // In a bundle the crystals stand side by side; when spread out they share one root.
      const beside = lone ? 0 : (1 - spread) * 0.32 * Math.sqrt(i) * (mineral.long ? 1 : 1.3);
      const root = new THREE.Vector3(Math.cos(i * 2.4) * beside, (roll(5) - 0.5) * 0.5 * (1 - spread) * (lone ? 0 : 1), Math.sin(i * 2.4) * beside);
      const push = lone ? 0 : spread * middle * 0.82;
      for (const end of [push + middle, push - middle]) {
        const x = root.x + dir.x * end * size;
        const h = root.y + dir.y * end * size;
        const z = root.z + dir.z * end * size;
        const girth = (mineral.long ? 0.25 : 0.4) * size;
        top = Math.max(top, h + girth);
        bottom = Math.min(bottom, h - girth);
        wide = Math.max(wide, Math.hypot(x, z));
      }
      const center = root.addScaledVector(dir, push * tall);
      gems.push({ dir, center, thick, tall, roll });
    }

    // Zoom and shift so that it just fills the screen.
    const fit = 1.0 / Math.max(wide * 0.8, (top - bottom) / 2 + 0.1);
    const lift = (top + bottom) / 2;
    gems.forEach(({ dir, center, thick, tall, roll }, i) => {
      // The crystal's own axes: z along its length.
      const side = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const x = side.cross(dir).normalize();
      x.applyAxisAngle(dir, roll(6) * 6.28);
      const y = new THREE.Vector3().crossVectors(dir, x);
      let radius = 0;
      for (let s = 0; s < faces.length; s += 1) {
        const [n, distance] = faces[s];
        const along = Math.abs(n[2]) * stretch * tall;
        const own = (k) => 1 + uneven * (roll(20 + s * 2 + k) - 0.45) * 0.9;
        const base = distance(corner) * thick;
        const up = Math.max(0.0005, (base * own(0) + along) * fit);
        const down = Math.max(0.0005, (base * own(1) + along) * fit);
        const slot = this.reach[i * 5 + (s >> 1)];
        if (s % 2) { slot.z = up; slot.w = down; } else { slot.x = up; slot.y = down; }
        radius = Math.max(radius, up, down);
      }
      // The shader always walks along all the faces: those this mineral doesn't have are out of the way.
      for (let s = faces.length; s < MAX_SLABS; s += 1) {
        const slot = this.reach[i * 5 + (s >> 1)];
        if (s % 2) slot.z = slot.w = 1e5; else slot.x = slot.y = 1e5;
      }
      // Corners stick out past the faces; this ball surely holds them all.
      const ball = Math.hypot(thick * 0.85, tip * thick + Math.max(0, stretch) * tall) * fit * (1.05 + uneven * 0.6);
      center.y -= lift;
      this.vec.copy(center).multiplyScalar(fit).applyMatrix4(this.world);
      this.centers[i].set(this.vec.x, this.vec.y, this.vec.z, Math.max(ball, radius));
      this.turns[i * 2].copy(x).applyMatrix4(this.world);
      this.turns[i * 2 + 1].copy(y).applyMatrix4(this.world);
    });
    this.root.set(0, -lift * fit, 0).applyMatrix4(this.world);
    // From front to back (the eye is at z = -4), so that the shader finds the nearest one first and can skip the rest.
    const front = ({ x, y, z, w }) => Math.hypot(x, y, z + 4) - w;
    this.order = gems.map((_, i) => i).sort((a, b) => front(this.centers[a]) - front(this.centers[b]));
    while (this.order.length < MAX_GEMS) this.order.push(0);
    this.count = count;
  }

  apply(u) {
    u.uXCenter.value = this.centers;
    u.uXTurn.value = this.turns;
    u.uXNormal.value = this.normals;
    u.uXReach.value = this.reach;
    u.uXRoot.value = this.root;
    u.uXOrder.value = this.order;
    u.uXCount.value = this.count;
  }

  dispose() {}
}
