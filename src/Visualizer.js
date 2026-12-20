import * as THREE from 'three';
import { SHADERS, GLOBAL_UNIFORMS } from './shaders/index.js';
import { POST_UNIFORMS } from './uniformSpecs.js';
import { toShaderValues } from './uniformMap.js';
import { UniformSmoother } from './UniformSmoother.js';
import { SpectrumBands } from './spectrumBands.js';
import { ReactionDiffusionSim } from './reactionDiffusion.js';

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const TRAIL_FRAG = `
uniform sampler2D uPrev;
uniform float uDecay;
uniform vec3 uFadeColor;
uniform float uPreserveHue;
uniform float uTrailPersist;
varying vec2 vUv;

void main() {
  vec4 prev = texture2D(uPrev, vUv);
  if (uTrailPersist > 0.5 || uDecay > 0.9995) {
    gl_FragColor = prev;
    return;
  }
  if (uPreserveHue > 0.5) {
    // Keep the stroke color. Only crush bright buildup when the trail is set to fade.
    prev.rgb *= uDecay;
    if (uDecay < 0.9) {
      float peak = max(max(prev.r, prev.g), prev.b);
      if (peak > 0.98) prev.rgb *= 0.98 / peak;
    }
  } else {
    prev.rgb = mix(uFadeColor, prev.rgb, uDecay);
    // Additive strokes can clip to white — ease bright buildup back toward the fade tint.
    float lum = dot(prev.rgb, vec3(0.299, 0.587, 0.114));
    float wash = smoothstep(0.32, 0.88, lum);
    prev.rgb = mix(prev.rgb, mix(uFadeColor, prev.rgb, 0.42), wash * 0.82);
  }
  gl_FragColor = vec4(prev.rgb, 1.0);
}`;

// Final pass, run once a frame on the finished picture (after any mixer layers).
// 1. camera: where to read from (zoom, angle, spin, pulse, orbit, sway, pointer, ripples)
// 2. lens: fisheye, wave warp, mirror, glitch slices, pixelate
// 3. color: chromatic, glow, edges, contrast, hue, halftone, vignette, grain, scanlines, posterize, beat
// Every effect at 0 leaves the picture untouched, and the heavier ones are skipped then.
const POST_GLSL = `
uniform float uVignette;
uniform float uGrain;
uniform float uChroma;
uniform float uContrast;
uniform float uGlobalHue;
uniform float uScanlines;
uniform float uPosterize;
uniform float uBeatPunch;
uniform float uBeat;
uniform float uFxGlow;
uniform float uFxEdges;
uniform float uFxMirror;
uniform float uFxPixelate;
uniform float uFxHalftone;
uniform float uFxWarp;
uniform float uFxFisheye;
uniform float uFxGlitch;
uniform float uClock;
uniform float uAspect;
uniform vec2 uResolution;
uniform vec2 uCamOffset;
uniform float uCamZoom;
uniform float uCamAngle;
uniform vec3 uRipples[8];
uniform float uRipple;
uniform float uRippleStyle;
uniform float uRippleSize;
uniform float uRippleGlow;
float gRippleGlow = 0.0;

// Read outside the 0–1 picture as a mirror image, so zooming out or warping never shows an edge.
vec2 foldUv(vec2 uv) {
  return 1.0 - abs(1.0 - mod(uv, 2.0));
}

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec2 cameraUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= uAspect;
  float r = length(p);
  // Fisheye: bulge the middle out.
  if (uFxFisheye > 0.001) {
    p *= mix(1.0, 0.55 + 0.75 * r * r, uFxFisheye);
  }
  // Tap ripples: run out from where you clicked or tapped. uRippleStyle picks the kind:
  // 0 rings, 1 splash, 2 swirl, 3 shockwave, 4 jelly, 5 bubble. uRippleSize sets how far they go.
  gRippleGlow = 0.0;
  if (uRipple > 0.001) {
    float sz = max(uRippleSize, 0.2);
    for (int i = 0; i < 8; i++) {
      vec3 rp = uRipples[i];
      float age = uClock - rp.z;
      if (age < 0.0 || age > 2.6) continue;
      vec2 at = vec2((rp.x - 0.5) * uAspect, rp.y - 0.5);
      vec2 d = p - at;
      float dist = length(d);
      vec2 dir = normalize(d + 1e-5);
      float fade = 1.0 - age / 2.6;
      float f2 = fade * fade;
      float glow = 0.0;
      if (uRippleStyle < 0.5) {
        // Rings: one smooth ring.
        float ring = exp(-pow((dist - age * 0.55 * sz) * 14.0, 2.0));
        p -= dir * ring * f2 * 0.035 * uRipple;
        glow = ring * f2;
      } else if (uRippleStyle < 1.5) {
        // Splash: a bundle of waves, like a stone dropped in water.
        float x = dist - age * 0.45 * sz;
        float wave = sin(x * 70.0) * exp(-pow(x * 7.0, 2.0));
        p -= dir * wave * f2 * 0.022 * uRipple;
        glow = abs(wave) * f2 * 0.8;
      } else if (uRippleStyle < 2.5) {
        // Swirl: twists the picture around the spot, then lets go.
        float r = 0.06 + age * 0.22 * sz;
        float turn = 3.2 * uRipple * f2 * exp(-pow(dist / r, 2.0));
        float cs = cos(turn);
        float sn = sin(turn);
        p = at + mat2(cs, sn, -sn, cs) * d;
        glow = turn * 0.15;
      } else if (uRippleStyle < 3.5) {
        // Shockwave: one fast, sharp, strong ring that is over quickly.
        float life = clamp(1.0 - age / 1.3, 0.0, 1.0);
        float ring = exp(-pow((dist - age * 1.1 * sz) * 32.0, 2.0));
        p -= dir * ring * life * life * 0.09 * uRipple;
        glow = ring * life * 1.4;
      } else if (uRippleStyle < 4.5) {
        // Jelly: the area around the spot wobbles like jelly.
        float reach = exp(-dist * 3.5 / sz);
        p += vec2(sin(age * 17.0 + d.y * 28.0), cos(age * 15.0 + d.x * 28.0)) * reach * f2 * 0.022 * uRipple;
        glow = reach * f2 * 0.25;
      } else {
        // Bubble: a magnifying bubble grows from the spot and pops.
        float r = 0.05 + age * 0.3 * sz;
        float inside = clamp(1.0 - dist / r, 0.0, 1.0);
        p = at + d * (1.0 - inside * inside * 0.8 * uRipple * f2);
        glow = smoothstep(0.0, 0.12, inside) * smoothstep(0.35, 0.0, inside) * f2;
      }
      gRippleGlow += glow;
    }
  }
  // Camera: angle + spin, zoom (+ pulse), offset (orbit, sway, pointer).
  float c = cos(uCamAngle);
  float s = sin(uCamAngle);
  p = mat2(c, s, -s, c) * p;
  p /= max(uCamZoom, 0.05);
  p += uCamOffset * vec2(uAspect, 1.0);
  // Wave warp: gentle sideways and up-down waves.
  if (uFxWarp > 0.001) {
    p += uFxWarp * 0.045 * vec2(sin(p.y * 9.0 + uClock * 1.3), sin(p.x * 7.0 - uClock * 1.1));
  }
  p.x /= uAspect;
  vec2 q = p + 0.5;
  // Mirror: 1 left-right, 2 top-bottom, 3 four ways, 4 six-way kaleidoscope.
  if (uFxMirror > 0.5) {
    if (uFxMirror < 1.5) q.x = 0.5 - abs(q.x - 0.5);
    else if (uFxMirror < 2.5) q.y = 0.5 - abs(q.y - 0.5);
    else if (uFxMirror < 3.5) q = 0.5 - abs(q - 0.5);
    else {
      vec2 k = (q - 0.5) * vec2(uAspect, 1.0);
      float ang = atan(k.y, k.x);
      float seg = 6.2831853 / 6.0;
      ang = abs(mod(ang, seg) - seg * 0.5);
      k = length(k) * vec2(cos(ang), sin(ang));
      q = k / vec2(uAspect, 1.0) + 0.5;
    }
  }
  // Glitch: a few horizontal slices jump sideways now and then.
  if (uFxGlitch > 0.02) {
    float t = floor(uClock * 8.0);
    float band = floor(q.y * 18.0);
    float jump = hash12(vec2(band, t));
    if (jump > 1.0 - 0.35 * uFxGlitch) q.x += (hash12(vec2(t, band)) - 0.5) * 0.18 * uFxGlitch;
  }
  // Pixelate: snap to blocks up to about 1/40 of the screen height.
  if (uFxPixelate > 0.001) {
    float blocks = mix(uResolution.y * 0.5, 24.0, pow(uFxPixelate, 0.6));
    vec2 cells = vec2(blocks * uAspect, blocks);
    q = (floor(q * cells) + 0.5) / cells;
  }
  return q;
}

vec3 sampleFold(sampler2D tex, vec2 uv) {
  return texture2D(tex, foldUv(uv)).rgb;
}

vec3 applyPost(sampler2D tex, vec2 uv) {
  vec2 q = cameraUv(uv);
  vec2 c = uv - 0.5;
  vec3 color = sampleFold(tex, q);
  // Ripple glow: the ripples light up the picture as they pass.
  if (uRippleGlow > 0.001) color += (0.2 + color) * clamp(gRippleGlow, 0.0, 1.5) * uRippleGlow * 0.6;
  if (uChroma > 0.001) {
    vec2 dir = normalize(c + vec2(0.0001));
    float shift = uChroma * 0.012;
    color.r = mix(color.r, sampleFold(tex, q + dir * shift).r, clamp(uChroma, 0.0, 1.0));
    color.b = mix(color.b, sampleFold(tex, q - dir * shift).b, clamp(uChroma, 0.0, 1.0));
  }
  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  // Soft glow: a wide blur of the bright parts, screened back on top (never past white).
  if (uFxGlow > 0.001) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a)) * px * 7.0 * (1.0 + mod(float(i), 2.0));
      vec3 t = sampleFold(tex, q + o);
      sum += max(t - 0.55, 0.0);
    }
    vec3 halo = clamp(sum * (0.16 * uFxGlow), 0.0, 1.0);
    color = 1.0 - (1.0 - color) * (1.0 - halo);
  }
  // Edge glow: lights up outlines where the picture changes fast.
  if (uFxEdges > 0.001) {
    vec3 l = sampleFold(tex, q - vec2(px.x * 1.5, 0.0));
    vec3 r = sampleFold(tex, q + vec2(px.x * 1.5, 0.0));
    vec3 d = sampleFold(tex, q - vec2(0.0, px.y * 1.5));
    vec3 u = sampleFold(tex, q + vec2(0.0, px.y * 1.5));
    vec3 edge = abs(r - l) + abs(u - d);
    color = mix(color, color * 0.35 + edge * 2.2, uFxEdges * 0.85);
  }
  float gray = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(gray), color, uContrast);
  if (uGlobalHue > 0.001) {
    float hue = uGlobalHue * 6.2831853;
    float cs = cos(hue);
    float sn = sin(hue);
    vec3 axis = vec3(0.57735027);
    color = color * cs + cross(axis, color) * sn + axis * dot(axis, color) * (1.0 - cs);
  }
  // Halftone: round print dots whose size follows brightness.
  if (uFxHalftone > 0.001) {
    float cell = mix(3.0, 9.0, uFxHalftone);
    vec2 g = uv * uResolution / cell;
    vec2 f = fract(mat2(0.7071, -0.7071, 0.7071, 0.7071) * g) - 0.5;
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    float dotMask = smoothstep(0.08, -0.08, length(f) - sqrt(clamp(lum, 0.0, 1.0)) * 0.55);
    color = mix(color, color * dotMask * 1.25, uFxHalftone);
  }
  float vig = smoothstep(0.8, 0.2, length(c * vec2(1.2, 1.0)));
  color *= mix(1.0, vig, clamp(uVignette, 0.0, 1.0));
  if (uGrain > 0.001) {
    float grain = hash12(uv * vec2(140.0, 90.0) + uTime);
    color += (grain - 0.5) * uGrain * 0.28;
  }
  float scan = 0.72 + 0.28 * sin(uv.y * 240.0);
  color *= mix(1.0, scan, clamp(uScanlines, 0.0, 1.0));
  if (uPosterize > 0.001) {
    float levels = mix(18.0, 3.0, clamp(uPosterize, 0.0, 1.0));
    vec3 posted = floor(color * levels + 0.001) / levels;
    color = mix(color, posted, smoothstep(0.02, 0.2, uPosterize));
  }
  if (uBeatPunch > 0.001) {
    float hit = max(uBeat, 0.35 * smoothstep(0.72, 0.98, 0.5 + 0.5 * sin(uTime * 2.4)));
    color *= 1.0 + uBeatPunch * hit * 0.85;
    color += vec3(uBeatPunch * hit * 0.18);
  }
  return clamp(color, 0.0, 1.0);
}
`;

const PRESENT_FRAG = `
uniform sampler2D uMap;
uniform float uInvert;
uniform float uBlackout;
uniform float uStrobe;
uniform float uTime;
${POST_GLSL}
varying vec2 vUv;

void main() {
  vec3 color = applyPost(uMap, vUv);
  if (uInvert > 0.5) color = vec3(1.0) - color;
  if (uStrobe > 0.5 && fract(uTime * 9.0) > 0.5) color = vec3(1.0);
  if (uBlackout > 0.5) color = vec3(0.0);
  gl_FragColor = vec4(color, 1.0);
}`;

// Blends one mixer layer (uB) onto the picture so far (uA). Post effects, invert,
// strobe and blackout run once afterwards in PRESENT_FRAG, on the finished mix.
const MIX_FRAG = `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform float uMode;
varying vec2 vUv;

void main() {
  vec3 a = texture2D(uA, vUv).rgb;
  vec3 b = texture2D(uB, vUv).rgb;
  float m = clamp(uMix, 0.0, 1.0);
  vec3 color = mix(a, b, m);
  if (uMode > 0.5 && uMode < 1.5) color = min(a + b * m, vec3(1.0));
  else if (uMode >= 1.5) color = mix(a, a * b, m);
  gl_FragColor = vec4(color, 1.0);
}`;

// Post-effect and camera settings the final pass reads from the smoothed values.
const POST_KEYS = Object.keys(POST_UNIFORMS);
const CAMERA_DEFAULTS = { uViewZoom: 1, uViewRotate: 0, uViewSpin: 0, uViewPulse: 0, uViewOrbit: 0, uViewSway: 0, uViewFollow: 0, uViewRipple: 0.35, uViewRippleStyle: 0, uViewRippleSize: 1, uViewRippleGlow: 0, uViewRippleAuto: 0 };

function buildUniforms(shaderId, uiValues = {}) {
  const shader = SHADERS[shaderId];
  const specs = { ...GLOBAL_UNIFORMS, ...shader.uniforms };
  const mergedUi = {};

  for (const [key, spec] of Object.entries(specs)) {
    mergedUi[key] = uiValues[key] ?? spec.value;
  }

  const shaderValues = toShaderValues(mergedUi, shaderId);
  const uniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uAspect: { value: 1 },
  };

  for (const [key] of Object.entries(specs)) {
    uniforms[key] = { value: shaderValues[key] };
  }

  return uniforms;
}

function isPointShader(id) {
  return id === 'spiro' || id === 'flow' || id === 'starspin' || Boolean(SHADERS[id]?.points);
}

function usesFeedbackTrails(shaderId) {
  return isPointShader(shaderId) || shaderId === 'spocks';
}

function isTrailBlended(shaderId, points) {
  return points || shaderId === 'spocks';
}

function wrapFragment(source) {
  const body = source.replace(/\bvarying vec2 vUv;\s*/g, '');
  return `#include <common>\nvarying vec2 vUv;\n${body}`;
}

function createPointGeometry(count, extraAttributes = {}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  for (const [name, data] of Object.entries(extraAttributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(data.array, data.itemSize));
  }
  geometry.setDrawRange(0, count);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 4);
  return geometry;
}

const SPIRO_MAX_ORBITS = 200;

function createSpiroGeometry(count = SPIRO_MAX_ORBITS) {
  const indices = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    indices[i] = i;
    phases[i] = (i / Math.max(count, 1)) * Math.PI * 2;
  }
  const geometry = createPointGeometry(count, {
    aIndex: { array: indices, itemSize: 1 },
    aPhase: { array: phases, itemSize: 1 },
  });
  geometry.userData.maxOrbits = count;
  return geometry;
}

const FLOW_MAX_PARTICLES = 30000;
const FLOW_LITE_MAX_PARTICLES = 6000;
const FLOW_MIN_PARTICLES = 500;

function flowMaxParticles(liteMode = false) {
  return liteMode ? FLOW_LITE_MAX_PARTICLES : FLOW_MAX_PARTICLES;
}

function createFlowGeometry(count = FLOW_MAX_PARTICLES) {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (Math.random() - 0.5) * 2;
    seeds[i * 3 + 1] = (Math.random() - 0.5) * 2;
    seeds[i * 3 + 2] = Math.random();
  }
  const geometry = createPointGeometry(count, {
    aSeed: { array: seeds, itemSize: 3 },
  });
  geometry.userData.maxParticles = count;
  return geometry;
}

function flowDrawCount(shaderParticleCount, maxParticles = FLOW_MAX_PARTICLES) {
  return Math.max(
    FLOW_MIN_PARTICLES,
    Math.min(maxParticles, Math.floor(shaderParticleCount)),
  );
}

function setFlowParticleDrawRange(geometry, shaderParticleCount, maxParticles = FLOW_MAX_PARTICLES) {
  const count = flowDrawCount(shaderParticleCount, maxParticles);
  if (geometry.userData.drawCount === count) return;
  geometry.userData.drawCount = count;
  geometry.setDrawRange(0, count);
}

function ensureFlowGeometryCapacity(geometry, liteMode = false) {
  const max = flowMaxParticles(liteMode);
  const capacity = geometry?.attributes?.position?.count ?? 0;
  if (capacity >= max) return geometry;
  geometry?.dispose();
  return createFlowGeometry(max);
}

function createFullscreenQuad() {
  return new THREE.PlaneGeometry(2, 2);
}

const SPOCKS_RESOLUTION_MULT = 3;

function feedbackScale(shaderId, resolutionScale = 100, liteMode = false) {
  let base = shaderId === 'spocks' ? (liteMode ? 0.42 : 0.55) : liteMode ? 0.42 : 0.7;
  if (shaderId === 'spocks' && !liteMode) {
    base *= SPOCKS_RESOLUTION_MULT;
  }
  // Spiro Flow trails were stored at 70% of the canvas and looked soft.
  if (shaderId === 'spiro' && !liteMode) base = 1;
  return Math.min(1, base) * (resolutionScale / 100);
}

function shaderPixelRatioCap(shaderId, liteMode = false) {
  if (shaderId === 'spocks') return 1;
  if (shaderId === 'spiro' && !liteMode) return 2;
  return liteMode ? 1 : 1.5;
}

// Shaders that multiply accumulated uTime by a speed-dependent factor in the fragment shader.
const TIME_SPEED_FACTORS = {
  kaleido: (speed) => 1 + 2 * speed,
  wormhole: (speed) => 0.3 + 0.65 * speed,
};

function compensateAnimPhase(animPhase, shaderId, prevSpeed, nextSpeed) {
  const factor = TIME_SPEED_FACTORS[shaderId];
  if (!factor) return animPhase;
  const oldFactor = factor(prevSpeed);
  const newFactor = factor(nextSpeed);
  if (newFactor < 1e-7 || Math.abs(oldFactor - newFactor) < 1e-8) return animPhase;
  return animPhase * (oldFactor / newFactor);
}

export function defaultResolutionScale() {
  if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return 75;
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return 85;
  return 100;
}

export class Visualizer {
  constructor(container) {
    this.container = container;
    this.clock = new THREE.Clock();
    this.currentShaderId = 'flow';
    this.values = {};
    this.motionTrails = 100;
    this.trailsNeverDecay = false;
    this.resolutionScale = defaultResolutionScale();
    this.liteMode = false;
    this.backgroundColor = new THREE.Color(0x020208);
    this.uniformSmoother = new UniformSmoother(0.8);
    this.uniformSmoother.setEaseSeconds(0.8);
    this.animPhase = 0;
    this.lastAnimSpeed = null;
    this.frameId = 0;
    this.lastDt = 1 / 60;
    this.spectrum = new SpectrumBands();
    this.sims = {};

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.renderer.setClearColor(this.backgroundColor, 1);
    container.appendChild(this.renderer.domElement);

    this.pointScene = new THREE.Scene();
    this.pointCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    this.pointCamera.position.z = 4;

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.trailTargets = [];
    this.trailScene = new THREE.Scene();
    this.trailMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uDecay: { value: 0.92 },
        uFadeColor: { value: new THREE.Color(0x020208) },
        uPreserveHue: { value: 0 },
        uTrailPersist: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(TRAIL_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.trailScene.add(new THREE.Mesh(createFullscreenQuad(), this.trailMaterial));

    this.compositeScene = new THREE.Scene();
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uInvert: { value: 0 },
        uBlackout: { value: 0 },
        uStrobe: { value: 0 },
        uTime: { value: 0 },
        uClock: { value: 0 },
        uAspect: { value: 1 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uCamOffset: { value: new THREE.Vector2(0, 0) },
        uCamZoom: { value: 1 },
        uCamAngle: { value: 0 },
        uRipple: { value: 0.35 },
        uRippleStyle: { value: 0 },
        uRippleSize: { value: 1 },
        uRippleGlow: { value: 0 },
        uRipples: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0.5, 0.5, -100)) },
        uContrast: { value: 1 },
        ...Object.fromEntries(POST_KEYS.filter((k) => k !== 'uContrast').map((k) => [k, { value: 0 }])),
        uBeat: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(PRESENT_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.compositeScene.add(new THREE.Mesh(createFullscreenQuad(), this.compositeMaterial));
    this.presentTarget = null;
    this.overlayTarget = null;
    this.invertColors = false;
    this.blackout = false;
    this.strobe = false;
    this.overlay = { enabled: false, shaderId: 'kaleido', mix: 0.5, mode: 0 };
    this.overlayLayers = [];
    this.mixScene = new THREE.Scene();
    this.mixMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: null },
        uB: { value: null },
        uMix: { value: 0.5 },
        uMode: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(MIX_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.mixScene.add(new THREE.Mesh(createFullscreenQuad(), this.mixMaterial));

    this.meshes = {};
    this.materials = {};
    this.geometries = {
      spiro: createSpiroGeometry(),
      flow: createFlowGeometry(),
    };
    this.geometries.spiro.setDrawRange(0, 6);

    this.initPasses();
    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  /** Optional hook after viewport / camera aspect updates. */
  onViewportResize = null;

  initPasses() {
    for (const id of Object.keys(SHADERS)) {
      this.addShaderPass(id);
    }
  }

  addShaderPass(id) {
    if (this.meshes[id]) return;

    const shader = SHADERS[id];
    const points = isPointShader(id);
    const geometry = points
      ? id === 'flow'
        ? this.geometries.flow
        : this.geometries.spiro
      : createFullscreenQuad();

    const trailBlended = isTrailBlended(id, points);
    const material = new THREE.ShaderMaterial({
      uniforms: buildUniforms(id, this.values),
      vertexShader: points ? shader.vertex : shader.vertex || FULLSCREEN_VERT,
      fragmentShader: wrapFragment(shader.fragment),
      transparent: trailBlended,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    if (shader.audio) {
      material.uniforms.uBands = { value: this.spectrum.bands };
      material.uniforms.uPeaks = { value: this.spectrum.peaks };
    }
    if (shader.simulation) {
      material.uniforms.uState = { value: null };
      material.uniforms.uStateTexel = { value: new THREE.Vector2(1 / 256, 1 / 256) };
    }
    if (id === 'flow') {
      material.uniforms.uLogoColliderVisible = { value: 0 };
      material.uniforms.uLogoColliderHalfExtents = { value: new THREE.Vector2(1.2, 2.2) };
      material.uniforms.uLogoColliderShape = { value: 0 };
    }

    const mesh = points
      ? new THREE.Points(geometry, material)
      : new THREE.Mesh(geometry, material);

    if (points) mesh.frustumCulled = false;
    mesh.visible = id === this.currentShaderId;
    (points ? this.pointScene : this.quadScene).add(mesh);
    this.meshes[id] = mesh;
    this.materials[id] = material;
  }

  registerShader(id) {
    this.addShaderPass(id);
  }

  effectivePixelRatio() {
    const cap = shaderPixelRatioCap(this.currentShaderId, this.liteMode);
    let ratio = Math.min(window.devicePixelRatio, cap) * (this.resolutionScale / 100);
    if (this.currentShaderId === 'spocks' && !this.liteMode) {
      ratio *= SPOCKS_RESOLUTION_MULT;
    }
    return ratio;
  }

  recreateTrailBuffers() {
    const scale = feedbackScale(this.currentShaderId, this.resolutionScale, this.liteMode);
    const w = Math.max(1, Math.floor(this.renderer.domElement.width * scale));
    const h = Math.max(1, Math.floor(this.renderer.domElement.height * scale));
    this.trailTargets.forEach((rt) => rt.dispose());
    this.trailTargets = [];

    for (let i = 0; i < 2; i++) {
      this.trailTargets.push(
        new THREE.WebGLRenderTarget(w, h, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
        }),
      );
    }
  }

  usesTrails(shaderId) {
    if (this.liteMode || this.motionTrails <= 0) return false;
    return usesFeedbackTrails(shaderId);
  }

  setLiteMode(enabled) {
    const next = Boolean(enabled);
    if (next === this.liteMode) return;
    this.liteMode = next;

    if (next && this.geometries.flow) {
      const cap = flowMaxParticles(true);
      const current = this.geometries.flow.attributes?.position?.count ?? 0;
      if (current > cap) {
        this.geometries.flow.dispose();
        this.geometries.flow = createFlowGeometry(cap);
        if (this.meshes.flow) this.meshes.flow.geometry = this.geometries.flow;
      }
    }

    this.clearTrailBuffers();
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.onResize();
  }

  clearTrailBuffers() {
    if (!this.trailTargets.length) return;
    for (const rt of this.trailTargets) {
      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
    }
    this.renderer.setRenderTarget(null);
  }

  setShader(shaderId, uiValues = this.values) {
    if (!SHADERS[shaderId]) return;
    const prev = this.currentShaderId;
    this.currentShaderId = shaderId;
    for (const [id, mesh] of Object.entries(this.meshes)) {
      mesh.visible = id === shaderId;
    }

    if (prev !== shaderId) {
      const shaderValues = toShaderValues(uiValues, shaderId);
      this.ensureMaterialUniforms(shaderId, shaderValues);
      this.uniformSmoother.snap(shaderValues);
      this.lastAnimSpeed = null;
      this.clearTrailBuffers();
      if ((shaderId === 'spiro' || shaderId === 'starspin') && shaderValues.uOrbitCount !== undefined) {
        const pens = Math.min(
          SPIRO_MAX_ORBITS,
          Math.max(1, Math.floor(shaderValues.uOrbitCount)),
        );
        this.geometries.spiro.setDrawRange(0, pens);
      }
      if (shaderId === 'flow') {
        this.geometries.flow = ensureFlowGeometryCapacity(this.geometries.flow, this.liteMode);
        this.meshes.flow.geometry = this.geometries.flow;
        if (shaderValues.uParticleCount !== undefined) {
          setFlowParticleDrawRange(
            this.geometries.flow,
            shaderValues.uParticleCount,
            flowMaxParticles(this.liteMode),
          );
        }
      }
    }

    const dpr = this.effectivePixelRatio();
    if (prev !== shaderId || this.renderer.getPixelRatio() !== dpr) {
      this.renderer.setPixelRatio(dpr);
      this.onResize();
    } else if (
      feedbackScale(prev, this.resolutionScale, this.liteMode)
      !== feedbackScale(shaderId, this.resolutionScale, this.liteMode)
    ) {
      this.recreateTrailBuffers();
    }

    this.applyTrailSettingsFromUi(uiValues);
  }

  setEaseSeconds(seconds) {
    this.uniformSmoother.setEaseSeconds(seconds);
  }

  setResolutionScale(scale) {
    const next = Math.max(25, Math.min(100, Math.round(scale)));
    if (next === this.resolutionScale) return;
    this.resolutionScale = next;
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.onResize();
  }

  applySmoothedUniforms(material, values) {
    for (const [key, uniform] of Object.entries(material.uniforms)) {
      if (key in values && key !== 'uTime') {
        uniform.value = values[key];
      }
    }

    this.applyTrailDecay(values);

    if (values.uBgRed !== undefined) {
      this.backgroundColor.setRGB(
        values.uBgRed,
        values.uBgGreen ?? this.backgroundColor.g,
        values.uBgBlue ?? this.backgroundColor.b,
      );
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.trailMaterial.uniforms.uFadeColor.value.copy(this.backgroundColor);
    }
  }

  ensureMaterialUniforms(shaderId, shaderValues) {
    const material = this.materials[shaderId];
    if (!material) return;
    for (const [key, value] of Object.entries(shaderValues)) {
      if (!material.uniforms[key]) {
        material.uniforms[key] = { value };
      }
    }
  }

  applyTrailDecay(values) {
    if (!this.usesTrails(this.currentShaderId)) return;

    let baseDecay;
    if (values.uTrailDecay !== undefined) {
      baseDecay = values.uTrailDecay;
    } else if (values.uTrailAlpha !== undefined) {
      baseDecay = 1 - values.uTrailAlpha;
    } else {
      baseDecay = 0.9;
    }

    const trailStrength = Math.max(0, Math.min(1, this.motionTrails / 100));
    const minDecay = 0.68 + (1 - trailStrength) * 0.22;
    let decay = minDecay + (baseDecay - minDecay) * trailStrength;
    const persistTrails = this.currentShaderId === 'spocks' && (values.uTrailPersist ?? 0) > 0.5;
    if (persistTrails || this.trailsNeverDecay || baseDecay >= 0.995) {
      decay = 1;
    }
    this.trailMaterial.uniforms.uDecay.value = decay;
    this.trailMaterial.uniforms.uPreserveHue.value = usesFeedbackTrails(this.currentShaderId) ? 1 : 0;
    this.trailMaterial.uniforms.uTrailPersist.value = persistTrails ? 1 : 0;
  }

  applyTrailSettingsFromUi(uiValues) {
    if (uiValues.motionTrails !== undefined) {
      const trails = Math.max(0, Math.min(100, Math.round(uiValues.motionTrails)));
      this.motionTrails = this.liteMode ? 0 : trails;
    }
    if (uiValues.trailsNeverDecay !== undefined) {
      this.trailsNeverDecay = Boolean(uiValues.trailsNeverDecay);
    }
  }

  applyValues(uiValues, { syncSmooth = false, deferRebuild = false } = {}) {
    this.applyTrailSettingsFromUi(uiValues);
    this.values = { ...uiValues };
    const shaderValues = toShaderValues(uiValues, this.currentShaderId);
    this.ensureMaterialUniforms(this.currentShaderId, shaderValues);
    this.uniformSmoother.setTargets(shaderValues);
    if (syncSmooth) {
      this.uniformSmoother.syncCurrent(shaderValues);
    }

    if (deferRebuild) return;

    if ((this.currentShaderId === 'spiro' || this.currentShaderId === 'starspin') && shaderValues.uOrbitCount !== undefined) {
      const pens = Math.min(
        SPIRO_MAX_ORBITS,
        Math.max(1, Math.floor(shaderValues.uOrbitCount)),
      );
      this.geometries.spiro.setDrawRange(0, pens);
    }

    if (this.currentShaderId === 'flow' && shaderValues.uParticleCount !== undefined) {
      const flowMax = flowMaxParticles(this.liteMode);
      this.geometries.flow = ensureFlowGeometryCapacity(this.geometries.flow, this.liteMode);
      if (this.meshes.flow) this.meshes.flow.geometry = this.geometries.flow;
      setFlowParticleDrawRange(this.geometries.flow, shaderValues.uParticleCount, flowMax);
    }
  }

  onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.renderer.setSize(w, h, false);

    const rw = this.renderer.domElement.width;
    const rh = this.renderer.domElement.height;
    this.pointCamera.aspect = w / h;
    this.pointCamera.updateProjectionMatrix();

    for (const material of Object.values(this.materials)) {
      material.uniforms.uResolution.value.set(rw, rh);
      material.uniforms.uAspect.value = w / h;
    }

    this.compositeMaterial.uniforms.uResolution.value.set(rw, rh);
    this.compositeMaterial.uniforms.uAspect.value = w / h;
    this.recreateTrailBuffers();
    this.presentTarget?.dispose();
    const targetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    };
    this.presentTarget = new THREE.WebGLRenderTarget(rw, rh, targetOptions);
    this.overlayTarget?.dispose();
    this.overlayTarget = new THREE.WebGLRenderTarget(rw, rh, targetOptions);
    this.mixScratch?.dispose();
    this.mixHold?.dispose();
    this.mixScratch = new THREE.WebGLRenderTarget(rw, rh, targetOptions);
    this.mixHold = new THREE.WebGLRenderTarget(rw, rh, targetOptions);
    this.onViewportResize?.();
  }

  applyPostUniforms(material) {
    const fx = this.postFx || {};
    const uniforms = material?.uniforms;
    if (!uniforms) return;
    for (const key of POST_KEYS) {
      if (uniforms[key]) uniforms[key].value = fx[key] ?? (key === 'uContrast' ? 1 : 0);
    }
    if (uniforms.uBeat) uniforms.uBeat.value = this.audioBeat ?? 0;
    const cam = this.camera;
    if (uniforms.uCamZoom && cam) {
      uniforms.uCamZoom.value = cam.zoom;
      uniforms.uCamAngle.value = cam.angle;
      uniforms.uCamOffset.value.set(cam.offsetX, cam.offsetY);
      uniforms.uRipple.value = cam.ripple;
      uniforms.uRippleStyle.value = cam.rippleStyle;
      uniforms.uRippleSize.value = cam.rippleSize;
      uniforms.uRippleGlow.value = cam.rippleGlow;
      uniforms.uClock.value = cam.clock;
    }
  }

  /**
   * Camera moves for the final pass. Spin, pulse, orbit and sway run on real time
   * (so they keep going when Speed is 0); the pointer is followed with easing.
   */
  updateCamera(dt, smoothed) {
    const cam = (this.camera ??= {
      clock: 0, spinAngle: 0, zoom: 1, angle: 0, offsetX: 0, offsetY: 0, ripple: 0.35,
      rippleStyle: 0, rippleSize: 1, rippleGlow: 0,
      pointerX: 0, pointerY: 0, followX: 0, followY: 0,
    });
    const v = (key) => smoothed[key] ?? CAMERA_DEFAULTS[key];
    cam.clock += dt;
    cam.spinAngle = (cam.spinAngle + dt * v('uViewSpin')) % (Math.PI * 2);
    const t = cam.clock;
    const follow = v('uViewFollow');
    const ease = 1 - Math.exp(-dt * 2.5);
    cam.followX += (cam.pointerX * follow - cam.followX) * ease;
    cam.followY += (cam.pointerY * follow - cam.followY) * ease;
    const orbit = v('uViewOrbit');
    cam.zoom = v('uViewZoom') * (1 + v('uViewPulse') * Math.sin(t * 0.55)) * (1 + Math.abs(follow) * 0.6);
    cam.angle = v('uViewRotate') + cam.spinAngle + v('uViewSway') * Math.sin(t * 0.37);
    cam.offsetX = orbit * Math.sin(t * 0.21) + cam.followX;
    cam.offsetY = orbit * Math.sin(t * 0.29 + 1.3) * 0.8 + cam.followY;
    cam.ripple = v('uViewRipple');
    cam.rippleStyle = Math.round(v('uViewRippleStyle'));
    cam.rippleSize = v('uViewRippleSize');
    cam.rippleGlow = v('uViewRippleGlow');
    this.updateAutoRipples(dt, Math.round(v('uViewRippleAuto')));
  }

  /** Pointer position in -0.5…0.5 (y up), for Follow pointer. */
  setPointer(x, y) {
    const cam = this.camera;
    if (!cam) return;
    cam.pointerX = x;
    cam.pointerY = y;
  }

  /**
   * Auto ripples: 1 = one on each music beat, 2 = rain (a few every second at random spots).
   * Beats come from the microphone or Music mode; with no music, "on the beat" waits quietly.
   */
  updateAutoRipples(dt, mode) {
    const beat = this.audioBeat ?? 0;
    const wasHigh = this.rippleBeatHigh ?? false;
    this.rippleBeatHigh = beat > 0.6;
    if (mode === 1 && this.rippleBeatHigh && !wasHigh) {
      this.addRipple(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6);
    } else if (mode === 2) {
      this.rippleRainWait = (this.rippleRainWait ?? 0) - dt;
      if (this.rippleRainWait <= 0) {
        this.rippleRainWait = 0.25 + Math.random() * 0.6;
        this.addRipple(Math.random(), Math.random());
      }
    }
  }

  /** Start a ripple at a screen point (0–1, y up). Up to 8 run at once. */
  addRipple(x, y) {
    const cam = this.camera;
    const list = this.compositeMaterial.uniforms.uRipples.value;
    if (!cam || cam.ripple <= 0.001) return;
    this.rippleIndex = ((this.rippleIndex ?? -1) + 1) % list.length;
    list[this.rippleIndex].set(x, y, cam.clock);
  }

  present(texture) {
    this.compositeMaterial.uniforms.uMap.value = texture;
    this.compositeMaterial.uniforms.uInvert.value = this.invertColors ? 1 : 0;
    this.compositeMaterial.uniforms.uBlackout.value = this.blackout ? 1 : 0;
    this.compositeMaterial.uniforms.uStrobe.value = this.strobe ? 1 : 0;
    this.compositeMaterial.uniforms.uTime.value = this.animPhase;
    this.applyPostUniforms(this.compositeMaterial);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.compositeScene, this.quadCamera);
  }

  setOverlay({ enabled, shaderId, mix, mode } = {}) {
    if (enabled !== undefined) this.overlay.enabled = Boolean(enabled);
    if (shaderId) this.overlay.shaderId = shaderId;
    if (mix !== undefined) this.overlay.mix = Math.max(0, Math.min(1, mix));
    if (mode !== undefined) this.overlay.mode = mode;
    this.overlayLayers = this.overlay.enabled
      ? [{ enabled: true, shaderId: this.overlay.shaderId, mix: this.overlay.mix, mode: this.overlay.mode }]
      : [];
  }

  setOverlayLayers(layers = []) {
    this.overlayLayers = layers.slice(0, 4).map((layer) => ({
      enabled: Boolean(layer.enabled),
      shaderId: layer.shaderId,
      mix: Math.max(0, Math.min(1, layer.mix ?? 0.5)),
      mode: layer.mode ?? 0,
    }));
    const first = this.overlayLayers.find((layer) => layer.enabled);
    this.overlay.enabled = Boolean(first);
    if (first) {
      this.overlay.shaderId = first.shaderId;
      this.overlay.mix = first.mix;
      this.overlay.mode = first.mode;
    }
  }

  showOnly(shaderId) {
    for (const [id, mesh] of Object.entries(this.meshes)) {
      mesh.visible = id === shaderId;
    }
  }

  /** Is this shader on screen this frame, as the main mode or a mixer layer? */
  shaderOnScreen(shaderId) {
    if (shaderId === this.currentShaderId) return true;
    return (this.overlayLayers || []).some((layer) => layer.enabled && layer.shaderId === shaderId);
  }

  /**
   * Feed audio bands to spectrum shaders. Called once a frame from main.js with
   * Music Mode (or null). Skipped when no audio shader is showing.
   */
  updateSpectrum(dt, music) {
    let needed = false;
    for (const [id, shader] of Object.entries(SHADERS)) {
      if (shader.audio && this.shaderOnScreen(id)) {
        needed = true;
        break;
      }
    }
    if (!needed) return;
    this.spectrum.update(dt, music, this.audioBeat ?? 0);
  }

  /** Run per-frame work a shader needs before it draws (reaction-diffusion steps). */
  prepareShader(shaderId) {
    const shader = SHADERS[shaderId];
    if (!shader?.simulation) return;
    const material = this.materials[shaderId];
    if (!material) return;
    let sim = this.sims[shaderId];
    if (!sim) {
      sim = new ReactionDiffusionSim(this.renderer);
      this.sims[shaderId] = sim;
    }
    const u = material.uniforms;
    const size = this.renderer.getDrawingBufferSize(this._simSize || (this._simSize = new THREE.Vector2()));
    sim.step(this.lastDt, {
      pattern: u.uPattern?.value,
      morph: u.uMorph?.value,
      seeds: u.uSeeds?.value,
      speed: u.uSpeed?.value,
      beat: this.audioBeat ?? 0,
      lite: this.liteMode,
      aspect: size.x / Math.max(size.y, 1),
    }, this.frameId);
    u.uState.value = sim.texture;
    u.uStateTexel.value.copy(sim.texel);
  }

  /** Drop sims for shaders that are no longer on screen, so their buffers are freed. */
  releaseIdleSims() {
    for (const [id, sim] of Object.entries(this.sims)) {
      if (this.shaderOnScreen(id)) continue;
      sim.dispose();
      delete this.sims[id];
    }
  }

  renderShaderTo(shaderId, target) {
    const material = this.materials[shaderId];
    if (!material || !target) return;
    if (material.uniforms.uTime) material.uniforms.uTime.value = this.animPhase;
    this.prepareShader(shaderId);
    this.showOnly(shaderId);
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor(this.backgroundColor, 1);
    this.renderer.clear();
    if (isPointShader(shaderId)) this.renderer.render(this.pointScene, this.pointCamera);
    else this.renderer.render(this.quadScene, this.quadCamera);
    this.showOnly(this.currentShaderId);
  }

  presentMix(baseTexture) {
    const layers = (this.overlayLayers || []).filter(
      (layer) => layer.enabled && layer.shaderId && layer.shaderId !== this.currentShaderId && this.materials[layer.shaderId],
    );
    if (!layers.length || !this.overlayTarget || !this.mixScratch || !this.mixHold) {
      this.present(baseTexture);
      return;
    }
    // Each layer is drawn into overlayTarget and blended onto the picture so far,
    // ping-ponging between two holds. The finished mix then goes through present()
    // once, so post effects and camera moves apply to the whole picture exactly once.
    const holds = [this.mixScratch, this.mixHold];
    let source = baseTexture;
    layers.forEach((layer, index) => {
      const layerMaterial = this.materials[layer.shaderId];
      if (layerMaterial && this.lastSmoothed) this.applySmoothedUniforms(layerMaterial, this.lastSmoothed);
      this.renderShaderTo(layer.shaderId, this.overlayTarget);
      const dest = holds[index % 2];
      this.mixMaterial.uniforms.uA.value = source;
      this.mixMaterial.uniforms.uB.value = this.overlayTarget.texture;
      this.mixMaterial.uniforms.uMix.value = layer.mix;
      this.mixMaterial.uniforms.uMode.value = layer.mode;
      this.renderer.setRenderTarget(dest);
      this.renderer.render(this.mixScene, this.quadCamera);
      source = dest.texture;
    });
    this.present(source);
  }

  renderScene(target = null) {
    const shaderId = this.currentShaderId;
    this.prepareShader(shaderId);
    this.renderer.setRenderTarget(target);
    if (isPointShader(shaderId)) {
      this.renderer.render(this.pointScene, this.pointCamera);
    } else {
      this.renderer.render(this.quadScene, this.quadCamera);
    }
  }

  render() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.lastDt = dt;
    this.frameId += 1;
    if ((this.frameId & 63) === 0) this.releaseIdleSims();
    const shaderId = this.currentShaderId;
    const material = this.materials[shaderId];
    if (!material) return dt;

    const smoothed = this.uniformSmoother.update(dt);
    this.lastSmoothed = smoothed;
    this.applySmoothedUniforms(material, smoothed);

    if (shaderId === 'flow' && smoothed.uParticleCount !== undefined) {
      setFlowParticleDrawRange(
        this.geometries.flow,
        smoothed.uParticleCount,
        flowMaxParticles(this.liteMode),
      );
    }
    const nextSpeed = Math.max(smoothed.uSpeed ?? 0, 0);
    const prevSpeed = this.lastAnimSpeed ?? nextSpeed;
    this.animPhase = compensateAnimPhase(this.animPhase, shaderId, prevSpeed, nextSpeed);
    this.animPhase += dt * (prevSpeed + nextSpeed) * 0.5;
    this.lastAnimSpeed = nextSpeed;
    material.uniforms.uTime.value = this.animPhase;
    const paletteNow = smoothed.uPalette ?? 0;
    const invertNow = (smoothed.uInvert ?? 0) > 0.5;
    if (
      this.usesTrails(shaderId) &&
      (this.lastPresentedPalette !== paletteNow || this.lastPresentedInvert !== invertNow)
    ) {
      this.clearTrailBuffers();
    }
    this.lastPresentedPalette = paletteNow;
    this.lastPresentedInvert = invertNow;
    this.invertColors = invertNow;
    const postFx = (this.postFx ??= {});
    for (const key of POST_KEYS) postFx[key] = smoothed[key] ?? (key === 'uContrast' ? 1 : 0);
    this.updateCamera(dt, smoothed);

    const useTrails = this.usesTrails(shaderId);

    if (useTrails && this.trailTargets.length >= 2) {
      const [prev, next] = this.trailTargets;

      this.trailMaterial.uniforms.uPrev.value = prev.texture;
      this.renderer.setRenderTarget(next);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
      this.renderer.render(this.trailScene, this.quadCamera);

      this.renderer.autoClear = false;
      this.renderScene(next);

      this.renderer.autoClear = true;
      this.presentMix(next.texture);

      this.trailTargets.reverse();
    } else if (this.presentTarget) {
      this.renderScene(this.presentTarget);
      this.presentMix(this.presentTarget.texture);
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
      this.renderScene(null);
    }

    return dt;
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    for (const rt of this.trailTargets) rt.dispose();
    for (const sim of Object.values(this.sims)) sim.dispose();
    for (const geo of Object.values(this.geometries)) geo.dispose();
    for (const mat of Object.values(this.materials)) mat.dispose();
    this.trailMaterial.dispose();
    this.presentTarget?.dispose();
    this.overlayTarget?.dispose();
    this.mixMaterial?.dispose();
    this.compositeMaterial.dispose();
    this.renderer.dispose();
  }
}
