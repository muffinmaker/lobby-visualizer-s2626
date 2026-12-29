import * as THREE from 'three';
import { seededRandom } from './seed.js';

/**
 * Gray-Scott reaction-diffusion on a small ping-pong pair of render targets.
 * The grid is far smaller than the screen (about 300 rows, 180 in Lite) and the
 * display shader upscales it with filtering, so it stays cheap on lobby PCs.
 */

const SIM_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}`;

const SIM_FRAG = `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform vec2 uFeedKill;
uniform float uSpread;
uniform float uSeedOn;
uniform vec2 uSeedPos;
uniform float uSeedRadius;
uniform float uAspect;
varying vec2 vUv;

void main() {
  vec2 c = texture2D(uPrev, vUv).rg;
  // Karl Sims 3x3 Laplacian weights.
  vec2 lap = -c;
  lap += 0.2 * texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).rg;
  lap += 0.2 * texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)).rg;
  lap += 0.2 * texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).rg;
  lap += 0.2 * texture2D(uPrev, vUv - vec2(0.0, uTexel.y)).rg;
  lap += 0.05 * texture2D(uPrev, vUv + uTexel).rg;
  lap += 0.05 * texture2D(uPrev, vUv - uTexel).rg;
  lap += 0.05 * texture2D(uPrev, vUv + vec2(uTexel.x, -uTexel.y)).rg;
  lap += 0.05 * texture2D(uPrev, vUv + vec2(-uTexel.x, uTexel.y)).rg;

  // Feed and kill drift a little across the screen so several looks coexist.
  float f = uFeedKill.x + uSpread * 0.006 * sin(vUv.x * 6.2831853);
  float k = uFeedKill.y + uSpread * 0.003 * cos(vUv.y * 6.2831853);
  float u = c.r;
  float v = c.g;
  float uvv = u * v * v;
  u += 1.0 * lap.r - uvv + f * (1.0 - u);
  v += 0.5 * lap.g + uvv - (f + k) * v;

  if (uSeedOn > 0.5) {
    vec2 d = vUv - uSeedPos;
    d -= floor(d + 0.5); // wrap around the torus
    d.x *= uAspect;
    if (length(d) < uSeedRadius) v = max(v, 0.5);
  }
  gl_FragColor = vec4(clamp(u, 0.0, 1.0), clamp(v, 0.0, 1.0), 0.0, 1.0);
}`;

const INIT_FRAG = `
precision highp float;
uniform float uSeed;
uniform float uAspect;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453);
}

void main() {
  vec2 grid = vUv * vec2(14.0 * uAspect, 14.0);
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  float on = step(0.72, hash(cell)) * step(length(f), 0.28);
  gl_FragColor = vec4(1.0, on * 0.5, 0.0, 1.0);
}`;

/** Feed / kill pairs. Order matches RD_PATTERN_OPTIONS in shapeOptions.js. */
export const RD_PATTERNS = [
  [0.0545, 0.062], // Coral
  [0.0367, 0.0631], // Mitosis (at 0.0649 the first spots died before they could split)
  [0.029, 0.057], // Maze
  [0.025, 0.06], // Spots
  [0.018, 0.051], // Waves
  [0.039, 0.058], // Holes
];

export function rdSupported(renderer) {
  const ext = renderer.extensions;
  return ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
}

export class ReactionDiffusionSim {
  constructor(renderer) {
    this.renderer = renderer;
    this.targets = [];
    this.width = 0;
    this.height = 0;
    this.stepCarry = 0;
    this.time = 0;
    this.seedTimer = 0;
    this.beatCooldown = 0;
    this.lastStep = -1;
    this.taps = [];
    this.random = Math.random;
    this.type = rdSupported(renderer) ? THREE.HalfFloatType : THREE.UnsignedByteType;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.simMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uFeedKill: { value: new THREE.Vector2(0.0545, 0.062) },
        uSpread: { value: 0 },
        uSeedOn: { value: 0 },
        uSeedPos: { value: new THREE.Vector2(0.5, 0.5) },
        uSeedRadius: { value: 0.03 },
        uAspect: { value: 1 },
      },
      vertexShader: SIM_VERT,
      fragmentShader: SIM_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.initMaterial = new THREE.ShaderMaterial({
      uniforms: { uSeed: { value: 0 }, uAspect: { value: 1 } },
      vertexShader: SIM_VERT,
      fragmentShader: INIT_FRAG,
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

  get texel() {
    return this.simMaterial.uniforms.uTexel.value;
  }

  ensureSize(aspect, lite) {
    const rows = lite ? 180 : 300;
    const a = Math.max(0.3, Math.min(4, aspect || 1));
    const h = rows;
    const w = Math.max(32, Math.round(rows * a));
    if (w === this.width && h === this.height && this.targets.length === 2) return;
    this.width = w;
    this.height = h;
    this.targets.forEach((rt) => rt.dispose());
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, {
      type: this.type,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    }));
    this.simMaterial.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.simMaterial.uniforms.uAspect.value = w / h;
    this.initMaterial.uniforms.uAspect.value = w / h;
    this.reseed();
  }

  reseed() {
    if (!this.targets.length) return;
    this.random = seededRandom(this.seed, this.round);
    this.initMaterial.uniforms.uSeed.value = this.random() * 100;
    this.quad.material = this.initMaterial;
    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.targets[0]);
    this.renderer.render(this.scene, this.camera);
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
    this.time = 0;
    this.reseed();
  }

  dropSeed(radius = 0.035) {
    const u = this.simMaterial.uniforms;
    u.uSeedOn.value = 1;
    u.uSeedPos.value.set(this.random(), this.random());
    u.uSeedRadius.value = radius;
  }

  /** Someone clicked (src/taps.js): a new spot grows there. */
  tap(x, y, size, calm, uniforms) {
    if (!uniforms.uZoom || uniforms.uTunnelLiving) return; // on Tunnel's walls the spot would be wrong
    const zoom = Math.max(uniforms.uZoom.value, 0.3); // as in reaction.js
    this.taps.push({
      x: (x - 0.5) / zoom + 0.5 + uniforms.uPanX.value * 0.02,
      y: (y - 0.5) / zoom + 0.5 + uniforms.uPanY.value * 0.02,
      radius: 0.045 * size,
    });
    if (this.taps.length > 6) this.taps.shift();
  }

  /**
   * Advance the simulation. params: { pattern, morph, seeds, population, speed, beat, lite, aspect }
   * frameId stops a shader shown twice in one frame (main + mixer layer) from stepping twice.
   */
  step(dt, params, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    this.ensureSize(params.aspect, params.lite);
    this.time += dt;

    const idx = Math.max(0, Math.min(RD_PATTERNS.length - 1, Math.round(params.pattern ?? 0)));
    // A pattern often dies out under another one's rules and leaves an empty screen (after Waves for good), so start it fresh.
    if (this.lastPattern !== undefined && this.lastPattern !== idx) this.reseed();
    this.lastPattern = idx;
    const [f0, k0] = RD_PATTERNS[idx];
    const morph = Math.max(0, params.morph ?? 0);
    const u = this.simMaterial.uniforms;
    // Population: 0.5 = the pattern as designed. Lower raises the kill rate so the
    // shapes shrink and dissolve; higher lowers it so they crowd the screen.
    const pop = Math.max(0, Math.min(1, params.population ?? 0.5));
    const killShift = (0.5 - pop) * (pop < 0.5 ? 0.016 : 0.006);
    u.uFeedKill.value.set(
      f0 + Math.sin(this.time * 0.05) * 0.004 * morph,
      k0 + Math.cos(this.time * 0.037) * 0.0022 * morph + killShift,
    );
    u.uSpread.value = morph;

    // Seed drops keep the pattern alive; Music Mode beats add more.
    const seedRate = Math.max(0, params.seeds ?? 0) * Math.min(1, pop * 2);
    this.seedTimer += dt * seedRate * 0.8;
    this.beatCooldown -= dt;
    const tap = this.taps.shift();
    if (tap) {
      this.dropSeed(tap.radius);
      u.uSeedPos.value.set(tap.x, tap.y);
      this.stepCarry = Math.max(this.stepCarry, 4); // shows right away, also at Speed 0
    } else if (this.seedTimer >= 1) {
      this.seedTimer -= 1;
      this.dropSeed(0.03 + this.random() * 0.03);
    } else if ((params.beat ?? 0) > 0.5 && this.beatCooldown <= 0) {
      this.beatCooldown = 0.3;
      this.dropSeed(0.03);
    }

    const speed = Math.max(0, params.speed ?? 0);
    if (speed < 0.002 && !tap) return;
    const perSecond = 300 + speed * 1100;
    const cap = params.lite ? 8 : 16;
    this.stepCarry = Math.min(this.stepCarry + dt * perSecond, cap);
    const steps = Math.floor(this.stepCarry);
    this.stepCarry -= steps;
    if (!steps) return;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    for (let i = 0; i < steps; i++) {
      const [src, dst] = this.targets;
      u.uPrev.value = src.texture;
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
