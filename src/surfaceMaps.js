import * as THREE from 'three';

/**
 * The materials of "Surface & Texture" (src/surface.js), painted by the graphics card into one square
 * picture that repeats without a seam. That happens once, when a material is picked, so it can have far
 * more detail (cracks, scratches, stains, worn edges) than there is time for in every frame.
 *
 * What the picture holds, per spot: red and green say which way the surface slopes, blue how light or
 * dark it is, and alpha how soon it wears off (1 = first). The square is TILE wide; a brick is 2 by 1.
 */

const TILE = 16;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}`;

const TOOLS = /* glsl */ `
precision highp float;
varying vec2 vUv;
const float TILE = ${TILE.toFixed(1)};

vec2 hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float hash1(vec2 p) { return hash2(p).x; }

// Everything below repeats after TILE, as long as f * TILE is a whole number.
float gradAt(vec2 cell, vec2 f, vec2 size) {
  float a = hash1(mod(cell, size) + size * 0.37) * 6.2831853;
  return dot(vec2(cos(a), sin(a)), f);
}
float noise(vec2 p, vec2 f) {
  vec2 q = p * f;
  vec2 size = f * TILE;
  vec2 i = floor(q);
  vec2 t = q - i;
  vec2 s = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  return 1.5 * mix(
    mix(gradAt(i, t, size), gradAt(i + vec2(1.0, 0.0), t - vec2(1.0, 0.0), size), s.x),
    mix(gradAt(i + vec2(0.0, 1.0), t - vec2(0.0, 1.0), size), gradAt(i + 1.0, t - 1.0, size), s.x), s.y);
}
float noise(vec2 p, float f) { return noise(p, vec2(f)); }

// Noise on noise: big soft shapes with finer and finer ones on them. About -0.8 to 0.8.
float fbm(vec2 p, vec2 f, int octaves, float keep) {
  float sum = 0.0, part = 0.6;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += part * noise(p + float(i) * 3.7, f);
    f *= 2.0;
    part *= keep;
  }
  return sum;
}
float fbm(vec2 p, float f, int octaves, float keep) { return fbm(p, vec2(f), octaves, keep); }
vec2 wobble(vec2 p, float f, int octaves) { return vec2(fbm(p + 2.3, f, octaves, 0.5), fbm(p + 8.9, f, octaves, 0.5)); }

// Distance to the nearest and second nearest of the scattered points, and a number for the nearest.
vec3 cells(vec2 p, float f) {
  vec2 q = p * f;
  vec2 i = floor(q);
  vec2 t = q - i;
  vec3 best = vec3(9.0, 9.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y));
    vec2 r = hash2(mod(i + c, f * TILE) + f * 5.0);
    float d = length(c + 0.08 + 0.84 * r - t);
    if (d < best.x) best = vec3(d, best.x, fract(r.x * 7.31 + r.y * 3.17));
    else best.y = min(best.y, d);
  }
  return best;
}

// Thin scratches in every direction, 0 or up to 1. "some" is how many of the places have one.
float scratches(vec2 p, float f, float wide, float some) {
  vec2 q = p * f + 0.12 * noise(p, f);
  vec2 i = floor(q);
  float hit = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(float(x), float(y));
    vec2 r = hash2(mod(c, f * TILE) + f * 11.0);
    vec2 r2 = hash2(mod(c, f * TILE) + f * 23.0);
    if (r2.y > some) continue;
    float a = r.x * 3.1415927;
    vec2 way = vec2(cos(a), sin(a));
    vec2 d = q - c - r;
    float along = dot(d, way) / (0.3 + 0.7 * r2.x);
    float off = abs(dot(d, vec2(-way.y, way.x)));
    hit = max(hit, (1.0 - smoothstep(0.0, wide * f, off)) * (1.0 - smoothstep(0.5, 1.0, abs(along))) * (0.35 + 0.65 * r.y));
  }
  return hit;
}
`;

// Each gives: height (in the same unit as the width), light or dark (about 0.3 to 1.1), and how soon it wears.
// Same order as SURFACE_TEXTURES in src/uniformSpecs.js, without Smooth.
const MATERIALS = [
  // Stone: weathered, with pits, a few hairline cracks, and stains.
  /* glsl */ `
  vec2 q = p + 0.5 * wobble(p, 0.5, 3);
  float big = fbm(q, 0.25, 4, 0.5);
  float rough = fbm(q, 1.0, 6, 0.56);
  float split = abs(fbm(q + 5.0, 0.3125, 5, 0.52));
  float crack = (1.0 - smoothstep(0.004, 0.03, split)) * smoothstep(-0.05, 0.25, noise(p + 4.0, 0.375));
  vec3 c = cells(q, 2.5);
  float pit = smoothstep(0.1 + 0.25 * fract(c.z * 5.0), 0.05, c.x) * step(0.72, c.z);
  float grit = noise(p, 14.0) * 0.6 + noise(p, 27.0) * 0.4;
  height = 0.30 * big + 0.20 * rough - 0.08 * crack - 0.08 * pit + 0.010 * grit;
  tone = 0.80 + 0.28 * big + 0.24 * rough + 0.10 * grit - 0.42 * crack - 0.30 * pit;
  wear = 0.5 + 0.55 * fbm(p + 6.0, 0.1875, 6, 0.58) + 0.25 * rough;`,
  // Hammered metal: dents of all sizes over each other, dark in the hollows, scratched.
  /* glsl */ `
  float low = 0.0;
  for (int k = 0; k < 3; k++) {
    float f = k == 0 ? 0.5625 : (k == 1 ? 0.8125 : 1.25);
    vec2 g = (p + float(k) * 3.3 + 0.12 * wobble(p, 0.75, 2)) * f;
    vec2 i = floor(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(float(x), float(y));
      vec2 r = hash2(mod(c, f * TILE) + f * 17.0);
      vec2 r2 = hash2(mod(c, f * TILE) + f * 31.0);
      float size = 0.5 + 0.45 * r2.x;
      float d = length(g - c - r) / size;
      low = min(low, (d * d - 1.0) * (0.4 + 0.6 * r2.y) * size * size / f);
    }
  }
  float nick = scratches(p, 0.75, 0.012, 0.75) + 0.6 * scratches(p + 5.0, 2.0, 0.007, 0.5);
  float patina = fbm(p, 0.375, 7, 0.6);
  height = 0.52 * low + 0.012 * fbm(p, 2.0, 5, 0.6) - 0.010 * nick;
  tone = 0.98 + 0.42 * low + 0.22 * patina + 0.12 * nick;
  wear = 0.24 - 0.35 * low + 0.70 * patina + 0.2 * nick;`,
  // Brushed metal: fine lines that are never quite the same, scratches across, smudges.
  /* glsl */ `
  vec2 q = p + vec2(0.0, 0.05 * noise(p, 0.125));
  float line = 0.5 * noise(q, vec2(0.125, 7.0)) + 0.5 * noise(q + 3.0, vec2(0.25, 17.0)) + 0.45 * noise(q + 7.0, vec2(0.5, 38.0));
  float band = noise(q + 1.0, vec2(0.0625, 1.5));
  float nick = scratches(p, 0.375, 0.014, 0.6) + 0.7 * scratches(p + 9.0, 1.25, 0.008, 0.4);
  float smudge = fbm(p + 0.6 * wobble(p, 0.375, 3), 0.25, 5, 0.5);
  float ding = smoothstep(0.3, 0.0, cells(p, 0.5).x) * step(0.6, cells(p, 0.5).z);
  height = 0.026 * line - 0.022 * nick - 0.10 * ding + 0.05 * fbm(p, 0.1875, 2, 0.5);
  tone = 0.86 + 0.24 * line + 0.10 * band + 0.18 * smudge + 0.22 * nick - 0.15 * ding;
  wear = 0.45 + 0.75 * smudge + 0.12 * line + 0.3 * nick;`,
  // Leather: small uneven pores, soft creases, rubbed where it sticks out.
  /* glsl */ `
  vec2 q = p + 0.35 * wobble(p, 0.75, 3);
  vec3 c = cells(q, 3.0);
  vec3 c2 = cells(q + 4.0, 6.5);
  float grain = smoothstep(0.0, 0.32, c.y - c.x);
  float fine = smoothstep(0.0, 0.4, c2.y - c2.x);
  float fold = abs(fbm(p + 0.8 * wobble(p + 3.0, 0.25, 3), 0.25, 4, 0.45));
  float crease = (1.0 - smoothstep(0.0, 0.07, fold)) * smoothstep(-0.15, 0.3, noise(p, 0.25));
  float soft = fbm(p + 9.0, 0.1875, 4, 0.5);
  float rub = fbm(p + 1.0, 0.25, 6, 0.55);
  height = 0.075 * grain * (0.75 + 0.5 * c.z) + 0.022 * fine - 0.13 * crease + 0.38 * soft + 0.006 * noise(p, 21.0);
  tone = 0.66 + 0.22 * grain + 0.08 * fine - 0.28 * crease + 0.26 * soft + 0.10 * (c.z - 0.5) + 0.06 * noise(p, 21.0);
  wear = 0.34 + 0.70 * rub + 0.20 * grain + 0.35 * crease;`,
  // Wood: old planks, each cut from another tree, with knots, pores and splits.
  /* glsl */ `
  float row = floor(p.y / 3.2);
  vec2 r = hash2(vec2(row, 3.0));
  float x = p.x + r.x * 8.0;
  float board = mod(floor(x / 8.0), 2.0);
  vec2 r1 = hash2(vec2(row * 2.0 + board, 9.0));
  vec2 r2 = hash2(vec2(row * 2.0 + board, 21.0));
  vec2 l = vec2(mod(x, 8.0), mod(p.y, 3.2));
  vec2 side = min(l, vec2(8.0, 3.2) - l);
  float edge = min(side.x, side.y) + 0.025 * noise(p, 3.0);
  vec2 g = l + floor(r1 * 40.0) * 16.0; // not cut at the edge of the square, so it needn't repeat
  vec2 knotAt = l - vec2(1.5 + 5.0 * r2.x, 0.7 + 1.8 * r2.y);
  float knot = length(knotAt * vec2(0.55, 1.0) + 0.1 * noise(g, 1.0));
  float has = step(0.45, fract(r1.x * 9.0));
  float push = has * exp(-knot * knot * 3.5);
  float way = g.y + 0.45 * noise(g, vec2(0.125, 0.25)) + push * 0.75 * sign(knotAt.y) * (1.0 - smoothstep(0.0, 0.5, knot) * 0.3);
  float ring = (way - g.y + l.y) * 2.6 + 1.3 * noise(vec2(g.x * 0.5, way), vec2(0.125, 0.75));
  ring = mix(ring, knot * 11.0, has * smoothstep(0.42, 0.2, knot));
  float saw = fract(ring);
  float dark = smoothstep(0.1, 0.92, saw) * (1.0 - smoothstep(0.92, 1.0, saw)); // slow summer, sudden winter
  float fiber = 0.6 * noise(vec2(g.x, way), vec2(0.5, 11.0)) + 0.5 * noise(vec2(g.x, way) + 5.0, vec2(1.0, 26.0));
  fiber *= smoothstep(0.1, 0.7, knot + 1.0 - has); // calm around a knot, where the lines bend
  float pore = smoothstep(0.5, 0.95, noise(vec2(g.x, way) + 2.0, vec2(1.0, 22.0))) * smoothstep(0.3, 0.8, knot + 1.0 - has);
  float split = (1.0 - smoothstep(0.0, 0.05, abs(noise(vec2(g.x, way) + 8.0, vec2(0.125, 0.9375))))) * smoothstep(0.15, 0.5, noise(g + 3.0, vec2(0.25, 0.5)));
  float gap = 1.0 - smoothstep(0.015, 0.07, edge);
  float old = fbm(p + 4.0, 0.25, 6, 0.55);
  height = -0.030 * dark + 0.020 * fiber - 0.02 * pore - 0.09 * split * smoothstep(0.3, 0.8, knot + 1.0 - has) - 0.28 * gap + 0.05 * smoothstep(0.0, 0.22, edge) + 0.04 * (l.y / 3.2 - 0.5) * (r2.x - 0.5) * 4.0;
  tone = (0.86 - 0.26 * dark + 0.13 * fiber - 0.16 * pore - 0.35 * split * smoothstep(0.3, 0.8, knot + 1.0 - has)) * (0.74 + 0.42 * r1.y) + 0.12 * old;
  tone *= mix(1.0, 0.5, has * smoothstep(0.24, 0.1, knot));
  tone *= 1.0 - 0.8 * gap;
  wear = 0.40 + 0.65 * old + 0.18 * fiber + 0.25 * smoothstep(0.35, 0.05, edge);`,
  // Cloth: threads that are thick and thin, soft folds, fluff.
  /* glsl */ `
  vec2 q = (p + 0.10 * wobble(p, 0.5, 3)) * 3.5;
  vec2 i = floor(q);
  vec2 f = q - i - 0.5;
  vec2 m = mod(i, 56.0);
  float over = mod(i.x + i.y, 2.0) < 0.5 ? 1.0 : -1.0;
  vec2 thick = 0.40 + 0.13 * vec2(hash1(vec2(m.y, 5.0)), hash1(vec2(m.x, 6.0)));
  vec2 shade = 0.84 + 0.22 * vec2(hash1(vec2(m.y, 7.0)), hash1(vec2(m.x, 8.0)));
  float a = sqrt(max(0.0, 1.0 - f.y * f.y / (thick.x * thick.x))) * (0.62 + 0.38 * over * cos(f.x * 3.1415927));
  float b = sqrt(max(0.0, 1.0 - f.x * f.x / (thick.y * thick.y))) * (0.62 - 0.38 * over * cos(f.y * 3.1415927));
  float top = max(a, b);
  float twist = a > b ? sin((f.x * 2.2 + f.y * 3.0) * 6.2831853) : sin((f.y * 2.2 + f.x * 3.0) * 6.2831853);
  float fold = fbm(p + 0.8 * wobble(p, 0.25, 2), 0.1875, 3, 0.42);
  float fluff = noise(p, 24.0) * 0.6 + noise(p + 0.2 * wobble(p, 4.0, 2), vec2(9.0)) * 0.5;
  float fade = fbm(p + 7.0, 0.1875, 6, 0.55);
  height = 0.085 * top + 0.008 * twist * top + 0.012 * fluff + 0.75 * fold;
  tone = (0.42 + 0.52 * top) * (a > b ? shade.x : shade.y) + 0.05 * twist * top + 0.10 * fluff + 0.32 * fold + 0.12 * fade;
  wear = 0.36 + 0.75 * fade + 0.14 * top + 0.1 * fluff;`,
  // Cracked clay: dried mud, wide cracks and small ones, edges that curl up.
  /* glsl */ `
  vec2 q = p + 0.55 * wobble(p, 0.5, 5);
  vec3 c = cells(q, 0.5625);
  float gap = c.y - c.x;
  float wide = 0.035 + 0.07 * (0.5 + noise(p, 0.5));
  float crack = 1.0 - smoothstep(wide * 0.4, wide * 1.5, gap);
  vec2 q2 = p + 0.3 * wobble(p + 6.0, 1.0, 4);
  vec3 c2 = cells(q2, 1.5);
  float small = (1.0 - smoothstep(0.01, 0.06, c2.y - c2.x)) * smoothstep(-0.1, 0.35, noise(p + 2.0, 0.5));
  float curl = exp(-gap * 7.0);
  float dust = fbm(p, 0.25, 7, 0.56);
  float grit = fbm(p + 3.0, 4.0, 4, 0.6);
  height = 0.10 * curl + 0.14 * dust + 0.028 * grit - 0.42 * crack - 0.08 * small + 0.10 * (c.z - 0.5);
  tone = 0.84 + 0.18 * (c.z - 0.5) + 0.26 * dust + 0.12 * grit + 0.06 * curl - 0.62 * crack - 0.30 * small;
  wear = 0.40 + 0.70 * fbm(p + 5.0, 0.25, 6, 0.56) + 0.35 * curl;`,
  // Bricks: hand made, chipped, no two the same color, sandy mortar, soot.
  /* glsl */ `
  vec2 q = p + 0.05 * wobble(p, 1.0, 4);
  float row = floor(q.y);
  float x = q.x + mod(row, 2.0) + 0.16 * (hash1(vec2(mod(row, 16.0), 4.0)) - 0.5);
  vec2 id = vec2(mod(floor(x / 2.0), 8.0), mod(row, 16.0));
  vec2 r = hash2(id + 2.0);
  vec2 r2 = hash2(id + 41.0);
  vec2 l = vec2(mod(x, 2.0) - 1.0, q.y - row - 0.5);
  vec2 d = abs(l) - vec2(0.80, 0.33) + 0.03 * (r - 0.5);
  float out0 = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.07;
  float chip = fbm(p + 3.0, 1.5, 5, 0.6);
  out0 += 0.07 * chip + 0.10 * smoothstep(0.25, 0.6, chip);
  float brick = 1.0 - smoothstep(-0.03, 0.035, out0);
  float rough = fbm(p, 2.0, 6, 0.6);
  vec3 c = cells(p + 0.25 * wobble(p, 2.0, 3), 2.5);
  float pit = smoothstep(0.1 + 0.3 * c.z, 0.05, c.x) * step(0.84, fract(c.z * 7.0));
  float sand = noise(p, 18.0) * 0.6 + noise(p, 31.0) * 0.5;
  float soot = fbm(p + 9.0, vec2(0.25, 0.125), 6, 0.55);
  height = mix(0.02 * sand + 0.05 * rough, 0.20 + 0.06 * (r.x - 0.5) + dot(l, r2 - 0.5) * 0.10 + 0.055 * rough - 0.06 * pit + 0.006 * sand, brick);
  tone = mix(0.62 + 0.14 * sand + 0.15 * rough, 0.56 + 0.46 * r.y + 0.24 * rough - 0.25 * pit + 0.05 * sand, brick) + 0.26 * soot;
  tone *= 1.0 - 0.45 * smoothstep(0.07, 0.0, abs(out0 - 0.015));
  wear = 0.36 + 0.70 * soot + 0.35 * smoothstep(-0.12, 0.0, out0) + 0.2 * rough;`,
];

/** What is under the color when it has worn off (red, green, blue), and how well it still shines. */
const BARE = [
  [0.60, 0.57, 0.52, 0.35],
  [0.66, 0.60, 0.52, 1.0],
  [0.68, 0.69, 0.70, 0.9],
  [0.50, 0.34, 0.22, 0.5],
  [0.56, 0.41, 0.27, 0.35],
  [0.70, 0.66, 0.58, 0.08],
  [0.62, 0.50, 0.38, 0.12],
  [0.60, 0.38, 0.29, 0.15],
];

const paint = (body) => `${TOOLS}
void main() {
  vec2 p = vUv * TILE;
  float height = 0.0, tone = 1.0, wear = 0.0;
  ${body}
  gl_FragColor = vec4(height, clamp(tone, 0.04, 1.3), clamp(wear, 0.0, 1.0), 1.0);
}`;

const SLOPES = /* glsl */ `
precision highp float;
uniform sampler2D uHeights;
varying vec2 vUv;
void main() {
  ivec2 size = textureSize(uHeights, 0);
  ivec2 at = ivec2(gl_FragCoord.xy);
  #define H(x, y) texelFetch(uHeights, (at + ivec2(x, y) + size) % size, 0).r
  vec2 slope = vec2(
    2.0 * (H(1, 0) - H(-1, 0)) + H(1, 1) - H(-1, 1) + H(1, -1) - H(-1, -1),
    2.0 * (H(0, 1) - H(0, -1)) + H(1, 1) - H(1, -1) + H(-1, 1) - H(-1, -1)) * float(size.x) / (8.0 * ${TILE.toFixed(1)});
  slope /= sqrt(1.0 + 0.18 * dot(slope, slope)); // steep walls stay believable
  gl_FragColor = vec4(slope, texelFetch(uHeights, at, 0).gb);
}`;

export class SurfaceMaps {
  constructor(renderer) {
    this.renderer = renderer;
    /** Shared by every shader that shows the material: put these two in its uniforms as they are. */
    this.uniforms = { uSurfMap: { value: null }, uSurfBare: { value: new THREE.Vector4(0.6, 0.6, 0.6, 0.5) } };
    this.shown = 0;
  }

  /** The graphics card lost its memory: paint the material again. */
  forget() {
    this.shown = 0;
  }

  /** Paint the material that is picked now (0 = Smooth: nothing to do), if it isn't there yet. */
  show(texture, small) {
    const wanted = Math.round(texture ?? 0);
    if (wanted < 1 || wanted > MATERIALS.length || wanted === this.shown) return;
    this.shown = wanted;
    const size = small || window.matchMedia?.('(pointer: coarse)').matches ? 1024 : 2048; // phones have less memory
    const { renderer } = this;
    this.scene ??= new THREE.Scene();
    this.camera ??= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.target ??= new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    });
    const { width } = this.target;
    const heights = new THREE.WebGLRenderTarget(width, width, {
      type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
    });
    const before = renderer.getRenderTarget();
    const draw = (fragmentShader, target, uniforms = {}) => {
      const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      quad.frustumCulled = false;
      this.scene.add(quad);
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
      this.scene.remove(quad);
      quad.geometry.dispose();
      material.dispose();
    };
    draw(paint(MATERIALS[wanted - 1]), heights);
    draw(SLOPES, this.target, { uHeights: { value: heights.texture } });
    renderer.setRenderTarget(before);
    heights.dispose();
    this.uniforms.uSurfMap.value = this.target.texture;
    this.uniforms.uSurfBare.value.fromArray(BARE[wanted - 1]);
  }
}
