import { turnMatrix } from './turning.js';
import * as THREE from 'three';
import { seededRandom } from './seed.js';
import { BALL, GALAXIES, GALAXY_GLSL, galaxyOf, JETS, middles, PAIR, pitchFrom, TAKING_TURNS, TURNS } from './galaxies.js';

/**
 * The moving part of the visual Particles. Every particle has one pixel in two small pictures that
 * live on the graphics card: where it is (xyz, and how far through its life it is) and how it moves
 * (xyz, and how excited it is after a push). Each frame a shader reads both and writes the next ones,
 * so particles remember a push and find their way back.
 *
 * step() moves them on, apply() hands the pictures to the visual's shader, poke() pushes them away
 * from a spot on the screen.
 */

export const SIDE = 256; // particles in one row of the pictures
export const MOST = SIDE * SIDE;
const MOST_LITE = 16384;

/** What they do, in the order of the choice uDance in uniformSpecs.js. */
export const CURRENTS = 0, GALAXY = 1, FOUNTAIN = 2, TORNADO = 3, SHAPES = 4, SEA = 5;
/** How far the view looks down on each, and whether it turns all the way round or only sways. fit: smaller on an upright phone, so its sides stay in the picture. */
const VIEW = [
  { pitch: 0, sway: 0.2 }, { fit: true } /* the galaxies have their own */, { pitch: 0.14 }, { pitch: 0.16, fit: true },
  { pitch: 0.22, fit: true }, { pitch: 0.36, sway: 0.16 },
];
const FORMS = 5;
/**
 * The clocks start over here, before they get so big that the graphics card rounds them. Every
 * speed that is multiplied by one is a whole number of hundredths, so nothing jumps when they do.
 */
const LAP = 200 * Math.PI;
const POKES = 4;

/** How many particles the slider asks for: few steps at the low end, big ones at the top. */
export function particleCount(share, lite = false) {
  return Math.round(Math.min(lite ? MOST_LITE : MOST, Math.max(200, share * share * MOST)));
}

/** Used by both shaders: the random numbers of particle `id`, and the 3D view. */
export const GRAIN_GLSL = /* glsl */ `
uint stir(uint v) {
  v = v * 747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return (v >> 22u) ^ v;
}
uniform float uGrainSeed; // the Seed slider: 0 is the particles as they were made
vec4 grainRandom(float id, float again) {
  uint a = stir(uint(id) + uint(again) * 65536u + uint(uGrainSeed) * 2654435769u);
  uint b = stir(a), c = stir(b), d = stir(c);
  return vec4(a >> 8u, b >> 8u, c >> 8u, d >> 8u) / 16777216.0;
}
// Turn a point the way the view stands. Its reverse is a multiplication from the other side.
mat3 viewTurn(vec2 view) {
  float cy = cos(view.x), sy = sin(view.x), cp = cos(view.y), sp = sin(view.y);
  return mat3(cy, sp * sy, -cp * sy, 0.0, cp, sp, sy, -sp * cy, cp * cy);
}
// The same, leaning over to one side by view.z.
mat3 viewStand(vec3 view) {
  float c = cos(view.z), s = sin(view.z);
  return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0) * viewTurn(view.xy);
}
// Where it is on the screen (in screen heights from the middle), and how much bigger near things look.
vec3 onScreen(vec3 turned) {
  float near = 2.4 / max(2.4 - turned.z, 0.25);
  return vec3(turned.xy * near, near);
}
`;

const VERT = 'void main() { gl_Position = vec4(position, 1.0); }';

const MOVE_FRAG = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location = 0) out vec4 outWhere;
layout(location = 1) out vec4 outMove;
uniform sampler2D uWhere;
uniform sampler2D uMove;
uniform float uStep;     // seconds
uniform float uClock;
uniform float uTurned;   // like the clock, but Energy sets its speed
uniform float uAspect;
uniform float uDance;
uniform float uFormOld;
uniform float uFormNew;
uniform float uFormShare; // how many have left for the new form
uniform float uForce;
uniform float uSwirl;
uniform float uHold;
uniform float uFresh;    // 1: put everything in its place
uniform float uCoarse;   // 1: the pictures store half precision
uniform float uTick;     // a new number every step
uniform vec3 uView;
uniform mat3 uHandTurn; // turned by hand (src/turning.js), on top of the view
uniform vec4 uPokes[${POKES}]; // where (xy), how strong, how wide
uniform vec3 uPointer;   // where (xy), how strong; below 0 pushes away
${GRAIN_GLSL}
const float TAU = 6.2831853;

// A flow without sources or drains, so it stirs the particles without heaping them up.
vec3 stream(vec3 p, float t) {
  vec3 a = p * 4.0, b = p.zxy * 9.0;
  return vec3(sin(a.y + t * 0.31) + cos(a.z - t * 0.23), sin(a.z + t * 0.27) + cos(a.x + t * 0.19), sin(a.x - t * 0.29) + cos(a.y + t * 0.17))
    + 0.45 * vec3(sin(b.x - t * 0.53) + cos(b.z), sin(b.y + t * 0.47) + cos(b.x), sin(b.z + t * 0.43) + cos(b.y));
}

vec3 rotated(vec3 p, float a) { return vec3(cos(a) * p.x - sin(a) * p.z, p.y, sin(a) * p.x + cos(a) * p.z); }
${GALAXY_GLSL}
vec3 formAt(float form, vec4 r) {
  float a = r.x * TAU;
  if (form < 0.5) { // ball
    float y = 2.0 * r.y - 1.0;
    return 0.36 * vec3(cos(a) * sqrt(1.0 - y * y), y, sin(a) * sqrt(1.0 - y * y));
  }
  if (form < 1.5) { // ring
    float b = r.y * TAU;
    float wide = 0.33 + 0.1 * cos(b);
    return vec3(cos(a) * wide, 0.1 * sin(b) + 0.09 * cos(a), sin(a) * wide);
  }
  if (form < 2.5) { // heart
    float s = sin(a), full = pow(r.y, 0.4);
    vec2 edge = vec2(16.0 * s * s * s, 13.0 * cos(a) - 5.0 * cos(2.0 * a) - 2.0 * cos(3.0 * a) - cos(4.0 * a) + 2.0) / 17.5;
    return vec3(edge * full * 0.4, (r.z < 0.5 ? -0.15 : 0.15) * sqrt(max(1.0 - full * full, 0.0)));
  }
  if (form < 3.5) { // cube: half of the particles on its edges, so it reads as one
    vec3 q = vec3(r.x, r.y, 1.0) * 2.0 - 1.0;
    if (r.w < 0.5) q.y = q.y < 0.0 ? -1.0 : 1.0;
    float side = floor(r.z * 6.0);
    if (side > 2.5) { q = -q; side -= 3.0; }
    return 0.25 * (side < 0.5 ? q : side < 1.5 ? q.yzx : q.zxy);
  }
  // knot
  vec3 line = vec3(sin(a) + 2.0 * sin(2.0 * a), cos(a) - 2.0 * cos(2.0 * a), -1.3 * sin(3.0 * a)) * 0.125;
  float b = r.y * TAU, c = r.z * 2.0 - 1.0;
  return line + 0.035 * vec3(cos(b) * sqrt(1.0 - c * c), sin(b) * sqrt(1.0 - c * c), c);
}

float lifeTime(vec4 r) {
  if (uDance < 0.5) return 4.0 + 5.0 * r.w;
  if (uDance < 2.5) return 3.4;
  return 5.0 + 3.0 * r.w;
}

// Where a particle belongs right now (Galaxy, Tornado, Shapes and Sea).
vec3 homeAt(float id, vec4 r, float age) {
  drift = vec3(0.0);
  if (uDance < 1.5) {
    vec4 q = grainRandom(id, 2.0);
    float kind = fract(r.z * 61.0) * 0.999 < uGalaxyShare ? uGalaxyNew : uGalaxyOld;
    return galaxyAt(kind, r, q, galaxyRole(q), age);
  }
  if (uDance < 3.5) {
    float wide = (0.035 + 0.34 * pow(age, 1.7)) * (0.72 + 0.4 * r.x);
    float a = r.y * TAU + age * 5.0 + uTurned * (1.3 + floor(r.z * 40.0) * 0.01);
    vec2 lean = 0.07 * vec2(sin(age * 3.5 - uClock * 0.7), cos(age * 3.0 - uClock * 0.6)) * (1.1 - age);
    return vec3(cos(a) * wide + lean.x, age * 0.94 - 0.47, sin(a) * wide + lean.y);
  }
  if (uDance < 4.5) return formAt(r.w * 0.999 < uFormShare ? uFormNew : uFormOld, grainRandom(floor(r.x * 65536.0), 5.0));
  vec2 at = vec2((r.x * 2.0 - 1.0) * (0.55 + 0.75 * uAspect), 0.95 - 2.3 * r.y);
  float t = uClock;
  float high = 0.5 * sin(at.x * 4.1 + t * 0.9) + 0.4 * sin(at.y * 5.3 - t * 1.1 + at.x) + 0.3 * sin(at.x * 7.7 - at.y * 6.1 + t * 1.4)
    + 0.12 * sin(at.x * 17.0 + at.y * 11.0 - t * 2.1);
  return vec3(at.x, -0.06 + 0.11 * uForce * high, at.y);
}

vec3 jet(vec4 r) {
  float a = r.x * TAU;
  float out1 = sqrt(r.y) * mix(0.34, 0.07, uHold);
  return vec3(cos(a) * out1 + 0.05 * sin(uClock * 0.4), 1.24 * (0.62 + 0.4 * sqrt(r.z)) * (1.05 - 0.6 * out1), sin(a) * out1) * sqrt(max(uForce, 0.02));
}

void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float id = float(at.y * ${SIDE} + at.x);
  vec4 r = grainRandom(id, 0.0);
  vec4 where = texelFetch(uWhere, at, 0);
  vec4 move = texelFetch(uMove, at, 0);
  vec3 p = where.xyz, v = move.xyz;
  float age = where.w, heat = move.w;
  float lives = lifeTime(r);
  bool springs = uDance > 0.5 && (uDance < 1.5 || uDance > 2.5);
  vec3 room = vec3(0.45 + 1.05 * uAspect, 1.35, 0.8); // Currents: the box they fill

  if (uFresh > 0.5 || !(abs(p.x) + abs(p.y) + abs(p.z) < 40.0)) {
    vec4 q = grainRandom(id, 9.0);
    age = q.w;
    heat = 0.0;
    v = vec3(0.0);
    if (springs) p = homeAt(id, r, age);
    else if (uDance < 0.5) p = (q.xyz - 0.5) * room;
    else {
      float t = age * lives;
      v = jet(q);
      p = vec3(0.0, -0.45, 0.0) + v * t - vec3(0.0, 0.45, 0.0) * t * t;
      v.y -= 0.9 * t;
      if (p.y < -0.45) { p.y = -0.45; v.y = 0.0; }
    }
    outWhere = vec4(p, age);
    outMove = vec4(v, heat);
    return;
  }

  age += uStep / lives;
  if (age >= 1.0) {
    age = fract(age);
    vec4 q = grainRandom(id, 10.0 + mod(uTick, 4000.0));
    if (uDance < 0.5) { p = (q.xyz - 0.5) * room; v = vec3(0.0); heat = 0.0; }
    else if (uDance > 1.5 && uDance < 2.5) { p = vec3((q.xy - 0.5) * 0.012, 0.0).xzy + vec3(0.0, -0.45, 0.0); v = jet(q); heat = 0.0; }
    else if ((uDance > 2.5 && uDance < 3.5) || (uDance < 1.5 && uGalaxyNew > 8.5 && uGalaxyNew < 9.5 && r.z > 0.8 && galaxyRole(grainRandom(id, 2.0)) < 0.5)) { p = homeAt(id, r, age); v = vec3(0.0); heat = 0.0; }
  }

  vec3 flow = stream(p, uClock);
  if (uDance < 0.5) {
    vec3 want = flow * vec3(0.12, 0.12, 0.07) * uForce + stream(p.yzx * 2.7 + 3.0, uClock) * 0.1 * uSwirl;
    v = mix(want, v, exp(-uStep * (0.7 + 5.0 * uHold)));
  } else if (!springs) {
    v.y -= 0.9 * uStep;
    v += stream(p * 2.6, uClock) * uSwirl * 0.5 * uStep * smoothstep(0.0, 0.3, age);
    v *= exp(-uStep * 0.12);
    if (p.y < -0.45 && v.y < 0.0) { v.y *= -0.38; v.xz *= 0.7; p.y = -0.45; }
  } else {
    float pull = 2.5 + 34.0 * uHold * uHold;
    v += ((homeAt(id, r, age) - p) * pull + flow * uSwirl * 1.1) * uStep;
    // Slowed down to the speed of its place: what circles fast would lag behind otherwise.
    v = drift + (v - drift) * exp(-uStep * 1.5 * sqrt(pull));
  }

  mat3 turn = uHandTurn * viewStand(uView);
  vec3 seen = onScreen(turn * p);
  for (int i = 0; i < ${POKES}; i++) {
    vec4 poke = uPokes[i];
    if (poke.z <= 0.0) continue;
    vec2 off = seen.xy - poke.xy;
    float far = length(off);
    float hit = poke.z * exp(-far * far / (poke.w * poke.w)) * (0.55 + 0.9 * r.z);
    vec3 away = vec3(off / max(far, 0.004), (r.y - 0.5) * 1.6);
    v += (away * turn) * hit * 1.9;
    heat = min(heat + hit, 1.5);
  }
  if (abs(uPointer.z) > 0.001) {
    vec2 off = uPointer.xy - seen.xy;
    float far = length(off);
    // Pulled in they circle around the pointer instead of all sitting in one point.
    vec2 way = off / max(far, 0.02) + (uPointer.z > 0.0 ? vec2(-off.y, off.x) / max(far, 0.02) * 0.6 : vec2(0.0));
    v += (vec3(way, 0.0) * turn) * uPointer.z * 7.0 * exp(-far * far * 9.0) * uStep;
  }
  heat *= exp(-uStep * 1.3);
  p += v * uStep;
  if (uCoarse > 0.5) {
    // Half precision would round slow movement away: round up or down by chance instead.
    vec3 grid = exp2(floor(log2(max(abs(p), vec3(1e-4)))) - 10.0);
    p += (grainRandom(id, 5000.0 + mod(uTick, 4000.0)).xyz - 0.5) * grid;
  }
  outWhere = vec4(p, age);
  outMove = vec4(v, heat);
}`;

export class ParticleSim {
  constructor(renderer) {
    this.renderer = renderer;
    this.lastStep = -1;
    this.hand = new THREE.Matrix3();
    this.spare = [new THREE.Matrix4(), new THREE.Matrix4()];
    this.random = Math.random;
    this.clock = this.random() * 200;
    this.turned = this.random() * 200;
    this.tick = 0;
    this.pokes = [];
    this.yaw = 0;
    this.pitch = null;
    this.form = { old: 0, now: 0, share: 1, wait: 6 };
    this.galaxy = null;
    this.roll = 0;
    this.mids = new THREE.Vector4();
    this.midsSeen = new THREE.Vector4();
    this.burstWait = 1;
    this.beatHigh = false;
    const fine = renderer.extensions.has('EXT_color_buffer_float');
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(SIDE, SIDE, {
      count: 2,
      type: fine ? THREE.FloatType : THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    }));
    const start = { uCoarse: fine ? 0 : 1, uFresh: 1 };
    this.uniforms = Object.fromEntries([
      'uWhere', 'uMove', 'uGrainSeed', 'uStep', 'uClock', 'uTurned', 'uAspect', 'uDance', 'uFormOld', 'uFormNew', 'uFormShare',
      'uForce', 'uSwirl', 'uHold', 'uFresh', 'uCoarse', 'uTick',
      'uGalaxyOld', 'uGalaxyNew', 'uGalaxyShare', 'uParticlesArms', 'uParticlesWind', 'uParticlesClouds', 'uParticlesDust',
    ].map((key) => [key, { value: start[key] ?? (key === 'uWhere' || key === 'uMove' ? null : 0) }]));
    this.uniforms.uView = { value: new THREE.Vector3() };
    this.uniforms.uHandTurn = { value: this.hand };
    this.uniforms.uMids = { value: this.mids };
    this.uniforms.uPointer = { value: new THREE.Vector3() };
    this.uniforms.uPokes = { value: Array.from({ length: POKES }, () => new THREE.Vector4()) };
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: MOVE_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Push the particles away from a spot. x and y go from 0 to 1 across the picture, y up (as addRipple). */
  poke(x, y, strength = 1, wide = 0.24) {
    this.pokes.push({ x, y, strength, wide });
    if (this.pokes.length > 16) this.pokes.shift();
  }

  /** A click or tap on the picture. size is 1 at the normal setting of Click action. (step() makes it gentle in Calm.) */
  tap(x, y, size = 1) {
    this.poke(x, y, 0.5 + 0.5 * size, 0.16 + 0.1 * size);
  }

  /** The life cycle starts a new life (src/lifeCycle.js): everyone back to their place. */
  rebirth() {
    this.uniforms.uFresh.value = 1;
  }

  /** The Seed slider (src/seed.js): start over in the currents and the places of this number. */
  plant(seed) {
    this.uniforms.uGrainSeed.value = seed;
    this.random = seededRandom(seed);
    this.clock = this.random() * 200;
    this.turned = this.random() * 200;
    this.tick = 0;
    this.rebirth();
  }

  /** Shapes: which form they make now, and which one they are on their way to. */
  updateForm(dt, wanted) {
    const form = this.form;
    form.share = Math.min(1, form.share + dt / 1.6);
    let next = form.now;
    if (wanted > 0) next = wanted - 1;
    else if ((form.wait -= dt) <= 0) next = (form.now + 1) % FORMS;
    if (next === form.now || form.share < 1) return;
    form.old = form.now;
    form.now = next;
    form.share = 0;
    form.wait = 9;
  }

  /** Galaxy: which one they make now, which one they come from, and how the camera stands for it. */
  updateGalaxy(dt, choice) {
    const wanted = galaxyOf(choice);
    const turns = choice === TAKING_TURNS;
    if (!this.galaxy) {
      const first = turns ? TURNS[0] : wanted;
      this.galaxy = { old: first, now: first, share: 1, wait: 14 };
    }
    const galaxy = this.galaxy;
    galaxy.share = Math.min(1, galaxy.share + dt / 2.5);
    let next = galaxy.now;
    if (!turns) next = wanted;
    else if ((galaxy.wait -= dt) <= 0) next = TURNS[(TURNS.indexOf(galaxy.now) + 1) % TURNS.length];
    if (next === galaxy.now || galaxy.share < 1) return;
    Object.assign(galaxy, { old: galaxy.now, now: next, share: 0, wait: 16 });
  }

  /** How much of the stars is in galaxy `kind` right now. */
  shareOf(kind) {
    const { old, now, share } = this.galaxy;
    return (now === kind ? share : 0) + (old === kind ? 1 - share : 0);
  }

  step(dt, { uniforms: u, aspect, beat = 0, lite, calm, pointer }, frameId) {
    if (frameId === this.lastStep) return;
    this.lastStep = frameId;
    const set = (key, value) => { this.uniforms[key].value = value; };
    const dance = Math.round(u.uDance.value);
    // 1 at the normal Speed; the square root keeps the low end useful and the high end sane.
    const time = dt * Math.min(3, Math.sqrt(Math.max(0, u.uSpeed.value) / 0.06));
    this.hand.setFromMatrix4(turnMatrix(this.spare[0], this.spare[1], u.uTurnX?.value ?? 0, u.uTurnY?.value ?? 0, -1));
    const force = u.uGrainForce.value;
    this.clock = (this.clock + time) % LAP;
    this.turned = (this.turned + time * force) % LAP;

    // Everyone starts in the galaxy that was asked for, and doesn't fly there from another one.
    if (this.uniforms.uFresh.value || dance !== GALAXY) this.galaxy = null;
    this.updateGalaxy(time, Math.round(u.uGalaxy.value));
    const view = VIEW[dance] ?? VIEW[0];
    const stand = GALAXIES[this.galaxy.now];
    const pitch = dance === GALAXY ? pitchFrom(stand.pitch, u.uParticlesView.value) : view.pitch;
    const roll = dance === GALAXY ? stand.roll : 0;
    const ease = 1 - Math.exp(-dt * (dance === GALAXY ? 1.4 : 2.5));
    if (this.pitch === null) [this.pitch, this.roll] = [pitch, roll];
    this.pitch += (pitch - this.pitch) * ease;
    this.roll += (roll - this.roll) * ease;
    middles(this.turned, this.mids);
    this.midsSeen.copy(this.mids).multiplyScalar(dance === GALAXY ? this.shareOf(PAIR) : 0);
    const fit = view.fit ? Math.max(0.35, Math.min(1, aspect * 1.05)) : 1;
    this.fit = this.fit === undefined ? fit : this.fit + (fit - this.fit) * (1 - Math.exp(-dt * 2.5));
    // Sway or full turn: the short way from one to the other.
    if (view.sway) {
      const goal = view.sway * Math.sin(this.clock * 0.15);
      const off = Math.atan2(Math.sin(goal - this.yaw), Math.cos(goal - this.yaw));
      this.yaw += this.uniforms.uFresh.value ? off : off * (1 - Math.exp(-dt * 2.5));
    } else {
      this.yaw = (this.yaw + time * 0.16 * force) % (2 * Math.PI);
    }

    this.updateForm(time, Math.round(u.uGrainForm.value));

    const bursts = u.uParticlesBursts.value;
    if (bursts > 0.001) {
      this.burstWait -= time * (0.25 + bursts);
      if (this.burstWait <= 0) {
        this.burstWait = 0.8 + this.random() * 1.2;
        this.poke(0.2 + this.random() * 0.6, 0.2 + this.random() * 0.6, 0.35 + 0.65 * bursts, 0.14 + 0.16 * bursts);
      }
    }
    const high = beat > 0.6;
    if (high && !this.beatHigh && u.uParticlesBeat.value > 0.001) this.poke(0.5, 0.5, u.uParticlesBeat.value * 0.7, 0.6);
    this.beatHigh = high;

    if (time < 1e-5 && !this.uniforms.uFresh.value) return; // Speed 0: pushes wait until it runs again

    // From the screen to the picture before zoom and pan, the other way round from the end of the visual's vertex shader.
    const zoom = Math.max(u.uZoom.value, 0.1);
    const spot = (x, y) => [(x * aspect / zoom - u.uPanX.value * 0.05) / this.fit, (y / zoom - u.uPanY.value * 0.05) / this.fit];
    this.uniforms.uPokes.value.forEach((slot) => {
      const next = this.pokes.shift();
      if (next) slot.set(...spot(next.x - 0.5, next.y - 0.5), next.strength * (calm ? 0.35 : 1), next.wide / (zoom * this.fit));
      else slot.set(0, 0, 0, 1);
    });
    this.uniforms.uPointer.value.set(...spot(pointer?.pointerX ?? 0, pointer?.pointerY ?? 0), u.uParticlesPointer.value);

    set('uAspect', aspect);
    set('uDance', dance);
    set('uFormOld', this.form.old);
    set('uFormNew', this.form.now);
    set('uFormShare', this.form.share);
    set('uGalaxyOld', this.galaxy.old);
    set('uGalaxyNew', this.galaxy.now);
    set('uGalaxyShare', this.galaxy.share);
    for (const key of ['uParticlesArms', 'uParticlesWind', 'uParticlesClouds', 'uParticlesDust']) set(key, u[key].value);
    set('uForce', force);
    set('uSwirl', u.uGrainSwirl.value);
    set('uHold', u.uGrainHold.value);
    set('uClock', this.clock);
    set('uTurned', this.turned);
    this.uniforms.uView.value.set(this.yaw, this.pitch, this.roll);

    const { renderer } = this;
    const before = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    // Only the rows in use are worked out.
    const rows = Math.ceil(particleCount(u.uGrains.value, lite) / SIDE);
    const steps = Math.min(5, Math.max(1, Math.ceil(time / 0.034)));
    set('uStep', time / steps);
    for (let i = 0; i < steps; i += 1) {
      const [from, to] = this.targets;
      const all = this.uniforms.uFresh.value > 0.5;
      set('uWhere', from.textures[0]);
      set('uMove', from.textures[1]);
      set('uTick', (this.tick = (this.tick + 1) % 4000));
      to.scissorTest = true;
      to.scissor.set(0, 0, SIDE, all ? SIDE : rows);
      renderer.setRenderTarget(to);
      renderer.render(this.scene, this.camera);
      this.targets.reverse();
      set('uFresh', 0);
      if (i === 0) this.uniforms.uPokes.value.forEach((slot) => slot.setZ(0));
    }
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(before);
  }

  apply(u) {
    const [now] = this.targets;
    [u.uWhere.value, u.uMove.value] = now.textures;
    u.uGrainSeed.value = this.uniforms.uGrainSeed.value;
    u.uFit.value = this.fit ?? 1;
    u.uYaw.value = this.yaw;
    u.uPitch.value = this.pitch ?? 0;
    u.uRoll.value = this.roll;
    u.uHandTurn.value = this.hand;
    u.uMids.value = this.midsSeen;
    if (!this.galaxy) return;
    const { old, now: kind, share } = this.galaxy;
    u.uHeart.value = GALAXIES[old].heart * (1 - share) + GALAXIES[kind].heart * share;
    u.uJets.value = this.uniforms.uDance.value === GALAXY ? this.shareOf(JETS) : 0;
    u.uDusty.value = 1 - this.shareOf(BALL);
  }

  dispose() {
    this.targets.forEach((target) => target.dispose());
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
