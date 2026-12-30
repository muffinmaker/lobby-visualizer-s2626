import { LIFE_GLSL } from '../../lifeCycle.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';

// Looking out of a wet window at night: blurred city lights, and drops that bend them.
export default {
  id: 'rain',
  label: 'Rainy Window',
  uniforms: {
    uRainCars: {
      ...pct(0, 0, 1), label: 'Car lights',
      help: 'White and red lights glide past along the street. Higher = more cars. 0 = none.',
    },
    uRainNeon: {
      ...pct(0, 0, 1), label: 'Neon signs',
      help: 'Big blurred neon tubes shine through the glass. 0 = none.',
    },
    uRainStreaks: {
      ...pct(0, 0, 1), label: 'Falling rain',
      help: 'Thin streaks of rain outside, lit by the city. 0 = none.',
    },
    uRainBeads: {
      ...pct(0, 0, 1), label: 'Fine spray',
      help: 'Covers the glass in hundreds of tiny beads. 0 = none.',
    },
  },
  vertex: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uGlow;
    uniform float uDropCount;
    uniform float uDropSize;
    uniform float uSlide;
    uniform float uMist;
    uniform float uLightSize;
    uniform float uLightCount;
    uniform float uTraffic;
    uniform float uRainCars;
    uniform float uRainNeon;
    uniform float uRainStreaks;
    uniform float uRainBeads;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float T;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    // Out-of-focus lamps in one layer: each cell of the grid holds at most one.
    vec3 lamps(vec2 q, float scale, float seed, float soft) {
      vec3 sum = vec3(0.0);
      vec2 g = q * scale;
      g.x += seed * 3.7 + T * uTraffic * 0.05 * (seed < 1.5 ? 1.0 : -0.6);
      vec2 base = floor(g);
      float most = uLightSize * 1.15;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 cell = base + vec2(float(x), float(y));
          // A lamp sits in the middle half of its cell: most cells around are too far away to matter.
          vec2 gap = max(abs(g - cell - 0.5) - 0.25, 0.0);
          if (dot(gap, gap) > most * most) continue;
          vec2 r = hash2(cell + seed * 19.0 + uLifeKind);
          if (r.x > uLightCount) continue;
          vec2 r2 = hash2(cell.yx + seed * 7.0 + 3.0 + uLifeKind);
          float size = uLightSize * (0.55 + 0.6 * r2.x);
          float d = length(g - cell - 0.25 - 0.5 * r2);
          if (d >= size) continue;
          // A lens draws a lamp as a flat disc with a slightly brighter rim.
          float disc = smoothstep(size, size * (1.0 - soft), d) * (0.55 + 0.45 * smoothstep(size * 0.5, size, d));
          float hue = colorLook(r.y, q, T * 0.05, r.y + T * 0.004);
          float breathe = 0.75 + 0.25 * sin(T * (0.15 + 0.3 * r2.y) + r.y * TAU);
          sum += namedPalette(hue, uPalette) * disc * breathe * (0.25 + 0.6 * r2.y);
        }
      }
      return sum;
    }

    vec3 city(vec2 q, float soft) {
      // Most lights sit in a band above the street.
      float band = exp(-pow((q.y + 0.04) * 2.3, 2.0));
      vec3 col = mix(vec3(0.012, 0.016, 0.035), vec3(0.03, 0.024, 0.05), band);
      col += lamps(q, 4.2, 1.0, soft) * (0.25 + 0.75 * band) * 1.15;
      col += lamps(q * vec2(1.0, 1.15) + 0.31, 7.5, 2.0, soft) * band * 0.95;
      if (uRainCars > 0.001) {
        for (int lane = 0; lane < 2; lane++) {
          float way = lane == 0 ? 1.0 : -1.0;
          float x = q.x * 2.4 + way * T * (0.12 + 0.5 * uTraffic);
          float id = floor(x);
          float there = step(hash1(id * 3.1 + way), 0.2 + 0.8 * uRainCars);
          vec2 d = vec2(abs(fract(x) - 0.5) - 0.11, (q.y + 0.27 + way * 0.035) * 2.4);
          float size = 0.05 + 0.1 * uLightSize;
          float lamp = smoothstep(size, size * (1.0 - soft), length(d));
          float road = exp(-abs(d.x) * 22.0) * smoothstep(0.05, -0.05, d.y) * exp(d.y * 5.0) * 0.35;
          col += there * (lamp + road) * (lane == 0 ? vec3(1.0, 0.93, 0.78) : vec3(1.0, 0.1, 0.06)) * 0.85;
        }
      }
      if (uRainNeon > 0.001) {
        // Every life is another street: its signs hang elsewhere.
        float turned = mod(uLifeKind, 2.0) < 0.5 ? 1.0 : -1.0;
        float shift = 0.13 * sin(uLifeKind * 1.7);
        vec2 a = q - vec2(turned * -0.42 + shift, 0.2 + shift * 0.5);
        vec2 b = q - vec2(turned * 0.45 + shift, 0.16 - shift * 0.4);
        float ring = exp(-pow((length(a) - 0.12) * (34.0 - soft * 14.0), 2.0));
        vec2 k = abs(b) - vec2(0.16, 0.055);
        float box = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0);
        float sign2 = exp(-pow(box * (34.0 - soft * 14.0), 2.0)) + exp(-pow(b.y * 30.0, 2.0)) * step(abs(b.x), 0.1);
        col += namedPalette(0.12 + T * 0.01, uPalette) * (ring + exp(-length(a) * 7.0) * 0.4) * uRainNeon * 1.3;
        col += namedPalette(0.55 + T * 0.01, uPalette) * (sign2 + exp(-length(b) * 7.0) * 0.4) * uRainNeon * 1.3;
      }
      if (uRainStreaks > 0.001) {
        vec2 s = vec2(q.x * 46.0 + q.y * 5.0, q.y * 1.6 + T * 2.2);
        float col1 = floor(s.x);
        float fall = fract(s.y + hash1(col1) * 9.0);
        col += vec3(0.5, 0.6, 0.75) * smoothstep(0.35, 0.0, abs(fract(s.x) - 0.5)) * smoothstep(0.75, 1.0, fall)
          * smoothstep(1.0, 0.98, fall) * step(hash1(col1 + 7.0), 0.6) * uRainStreaks * 0.3;
      }
      return col;
    }

    // Adds one round drop: xy = how it bends the view, z = how much drop is here.
    void drop(inout vec3 glass, vec2 d, float size) {
      float r = length(d) / size;
      if (r >= 1.0) return;
      float cover = smoothstep(1.0, 0.8, r);
      glass = mix(glass, vec3(d / size, 1.0), cover);
    }

    // Everything on the glass. w is where a sliding drop wiped the mist away.
    vec3 onGlass(vec2 q, out float wiped) {
      vec3 glass = vec3(0.0);
      wiped = 0.0;
      if (uRainBeads > 0.001) {
        vec2 g = q * 44.0;
        vec2 r = hash2(floor(g) + 5.0);
        if (r.x < uRainBeads) drop(glass, fract(g) - 0.3 - 0.4 * r.yx, 0.12 + 0.16 * r.y);
      }
      // Drops that sit still, grow and dry up.
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        vec2 g = q * (12.0 - fi * 5.5) / uDropSize + fi * 7.7;
        vec2 cell = floor(g);
        vec2 r = hash2(cell + fi * 31.0);
        float life = fract(T * 0.025 * (0.5 + r.y) + r.x * 7.0);
        float size = (0.09 + 0.17 * r.y * r.y) * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.75, life);
        // Anywhere in its cell, but never over the edge.
        vec2 d = fract(g) - 0.5 - (hash2(cell.yx + 11.0) - 0.5) * (1.0 - 2.2 * size);
        d.y *= 0.88;
        if (r.x < uDropCount && size > 0.01) drop(glass, d, size);
      }
      // Drops that run down, each in its own column, with small ones left behind.
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float cols = (5.5 + fi * 3.5) / uDropSize;
        float x = q.x * cols + fi * 0.43;
        float id = floor(x) + fi * 53.0;
        vec2 r = hash2(vec2(id, 2.0));
        if (r.x > 0.2 + 0.8 * uDropCount) continue;
        // Runs, sticks for a moment, runs on.
        float t = T * uSlide * (0.05 + 0.06 * r.y) + r.y * 9.0;
        float trip = floor(t);
        float f = fract(t);
        float go = f + 0.09 * sin(f * TAU * 2.0) * step(0.001, uSlide);
        float high = q.y * cols;
        float span = 1.5 * cols;
        float at = (0.72 - 1.5 * go) * cols;
        float wind = 0.16 * sin(high * 0.9 + r.x * 20.0 + trip) + 0.05 * sin(high * 2.7 + r.y * 9.0);
        float dx = fract(x) - 0.5 - wind;
        vec2 d = vec2(dx, high - at);
        float above = step(0.0, d.y) * step(d.y, span);
        float path = above * smoothstep(0.19, 0.1, abs(dx)) * exp(-d.y * 0.22);
        wiped = max(wiped, path);
        // Beads left on the wet path.
        float bead = floor(high * 1.7);
        float size = 0.1 * hash1(bead + id) * path;
        if (size > 0.02) drop(glass, vec2(dx, (fract(high * 1.7) - 0.5) / 1.7), size);
        d.y *= d.y > 0.0 ? 0.62 : 1.0;
        drop(glass, d, 0.2 + 0.07 * r.x);
      }
      // Clicks: a big drop lands, hangs there for a moment and runs down, with small ones around it.
      for (int i = 0; i < uTapCount; i++) {
        vec4 tap = uTaps[i];
        vec2 d = q - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05);
        float big = 0.075 * sqrt(uTapSize) * tap.w * smoothstep(0.0, 0.18, tap.z);
        float dry = 1.0 - smoothstep(4.5, 6.9, tap.z);
        if (big < 0.001 || abs(d.x) > big * 4.0 || d.y > big * 4.0) continue;
        for (int k = 0; k < 7; k++) {
          float a = float(k) * 2.4 + tap.x * 40.0;
          float r = hash1(float(k) + tap.y * 13.0);
          vec2 at = vec2(cos(a), sin(a)) * big * (1.5 + 1.6 * r) * smoothstep(0.0, 0.25, tap.z);
          drop(glass, d - at, big * (0.12 + 0.2 * r) * dry + 1e-5);
        }
        float run = max(tap.z - 0.9, 0.0);
        float fall = 0.3 * run * run / (1.0 + 0.25 * run);
        float bend = 0.012 * sin(d.y * 21.0 + tap.x * 30.0) * smoothstep(0.0, 0.1, -d.y);
        float path = step(-fall, d.y) * step(d.y, 0.0) * smoothstep(big * 0.8, big * 0.45, abs(d.x - bend)) * dry;
        wiped = max(wiped, path);
        vec2 e = vec2(d.x - 0.012 * sin(-fall * 21.0 + tap.x * 30.0) * smoothstep(0.0, 0.1, fall), d.y + fall);
        e.y *= e.y > 0.0 ? mix(0.9, 0.62, min(run, 1.0)) : 1.0;
        drop(glass, e, big);
      }
      return glass;
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float wiped;
      vec3 glass = onGlass(p, wiped);
      // Through a drop the street stands upside down and sharp; beside it everything is a blur.
      vec2 bent = p - glass.xy * glass.z * vec2(0.3, 0.34);
      float soft = mix(0.32, 0.12, max(glass.z, wiped));
      vec3 col = city(bent, soft);
      col *= 0.75 + 0.5 * uGlow;
      float mist = uMist * (1.0 - max(glass.z, wiped * 0.85));
      if (mist > 0.001) col = mix(col, col * 0.55 + vec3(0.075, 0.085, 0.11) + city(p * 0.5, 0.95) * 0.25, mist);
      if (glass.z > 0.0) {
        vec2 n = glass.xy;
        float r = length(n);
        col = mix(col, col * 1.45 + vec3(0.02, 0.025, 0.035), glass.z);
        col *= 1.0 - 0.5 * smoothstep(0.55, 1.0, r) * glass.z * smoothstep(-0.6, 0.6, n.y);
        col += vec3(0.85, 0.92, 1.0) * smoothstep(0.26, 0.1, length(n - vec2(-0.34, 0.42))) * 0.5 * glass.z;
        col += namedPalette(0.2, uPalette) * smoothstep(0.5, 0.95, r) * smoothstep(0.1, -0.8, n.y) * 0.22 * glass.z;
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
