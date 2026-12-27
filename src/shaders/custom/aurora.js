import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';

// A winter night: curtains of northern light over mountains, mirrored in a lake.
export default {
  id: 'aurora',
  label: 'Northern Lights',
  uniforms: {
    uAuroraMoon: {
      ...pct(0, 0, 1), label: 'Moon',
      help: 'A full moon with a soft ring of light. Higher = bigger and brighter. 0 = no moon.',
    },
    uAuroraTrees: {
      ...pct(0, 0, 1), label: 'Pine trees',
      help: 'A row of dark pine trees along the shore. Higher = taller. 0 = none.',
    },
    uAuroraMeteors: {
      ...pct(0, 0, 1), label: 'Shooting stars',
      help: 'Now and then a star falls across the sky. Higher = more often. 0 = none.',
    },
    uAuroraCabins: {
      ...pct(0, 0, 1), label: 'Cabin lights',
      help: 'Small warm windows along the shore, with their light on the water. 0 = nobody is home.',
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
    uniform float uCurtains;
    uniform float uCurtainHeight;
    uniform float uCurtainRays;
    uniform float uSkyDance;
    uniform float uStarCount;
    uniform float uHills;
    uniform float uLakeWaves;
    uniform float uAuroraMoon;
    uniform float uAuroraTrees;
    uniform float uAuroraMeteors;
    uniform float uAuroraCabins;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float T;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    // One mountain range as a height above the shore.
    float range(float x, float seed) {
      float h = noise1(x * 1.3 + seed) * 0.6 + noise1(x * 3.1 + seed * 2.0) * 0.27;
      return h + noise1(x * 8.0 + seed * 3.0) * 0.1 + noise1(x * 21.0 + seed) * 0.03;
    }

    // The sky at a spot, y counted from the shore upward.
    vec3 sky(vec2 q) {
      vec3 col = mix(vec3(0.012, 0.03, 0.06), vec3(0.003, 0.006, 0.02), clamp(q.y * 1.3, 0.0, 1.0));

      vec2 g = q * 34.0;
      vec2 cell = floor(g);
      vec2 rnd = hash2(cell);
      float there = step(1.0 - uStarCount * 0.5, hash1(rnd.x * 91.7 + rnd.y));
      float twinkle = 0.65 + 0.35 * sin(T * (0.6 + rnd.x) + rnd.y * TAU);
      col += there * twinkle * (0.3 + rnd.y) * smoothstep(0.12, 0.0, length(fract(g) - 0.2 - 0.6 * rnd));

      if (uAuroraMoon > 0.001) {
        float d = length(q - vec2(0.52, 0.47));
        float size = 0.03 + 0.045 * uAuroraMoon;
        float disc = smoothstep(size + 0.003, size - 0.003, d);
        float seas = 0.82 + 0.18 * noise1(q.x * 60.0 + sin(q.y * 70.0) * 1.4);
        col = mix(col, vec3(0.74, 0.72, 0.66) * seas, disc);
        col += vec3(0.5, 0.55, 0.65) * exp(-max(d - size, 0.0) * 9.0) * 0.35 * uAuroraMoon * (1.0 - disc);
      }

      vec3 light = vec3(0.0);
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        if (fi >= uCurtains) break;
        // The foot of the curtain: slow folds with smaller ones on top.
        float drift = T * 0.05 * (1.0 + fi * 0.3) + fi * 7.3;
        float fold = q.x * (1.1 + fi * 0.25) + drift;
        float foot = 0.13 + fi * 0.065 + uSkyDance * (0.11 * sin(fold * 1.7) + 0.05 * sin(fold * 3.9 - T * 0.11));
        float up = q.y - foot;
        float tall = uCurtainHeight * (0.65 + 0.6 * noise1(fold * 2.1 + 3.0));
        float body = smoothstep(-0.05, 0.03, up) * exp(-max(up, 0.0) / tall);
        // Rays lean a little, so the curtain seems to hang in space.
        float along = fold * 13.0 + up * 3.0 * sin(fold * 1.3);
        float rays = noise1(along + T * 0.35) * 0.65 + noise1(along * 2.7 - T * 0.5) * 0.35;
        rays = mix(0.55, rays * rays * 2.3, uCurtainRays);
        float wide = 0.35 + 0.65 * noise1(fold * 1.2 - T * 0.07);
        float hue = colorLook(up / tall * 0.4, q, T * 0.05, fi * 0.11 + up / tall * 0.16 + T * 0.004);
        vec3 ink = namedPalette(hue, uPalette);
        vec3 rim = namedPalette(hue + 0.3, uPalette);
        light += ink * body * rays * wide * (0.35 + uGlow * 0.6);
        light += rim * exp(-abs(up) * 34.0) * rays * wide * 0.22 * uGlow;
      }
      // Many curtains on top of each other stay colored instead of turning white.
      float strong = max(light.r, max(light.g, light.b));
      col += light * (1.0 - exp(-strong * 1.5)) / max(strong * 1.5, 0.001);

      if (uAuroraMeteors > 0.001) {
        float slot = floor(T * 0.22);
        float f = fract(T * 0.22);
        vec2 r = hash2(vec2(slot, 4.7));
        if (hash1(slot + 9.0) < uAuroraMeteors) {
          vec2 dir = normalize(vec2(r.x < 0.5 ? 1.0 : -1.0, -0.42));
          vec2 d = q - (vec2(r.x * 1.6 - 0.8, 0.5 + r.y * 0.25) + dir * f * 1.2);
          float back = -dot(d, dir);
          float side = abs(dot(d, vec2(-dir.y, dir.x)));
          col += vec3(0.9, 0.95, 1.0) * smoothstep(0.004, 0.0, side) * step(0.0, back)
            * exp(-back * 11.0) * sin(f * 3.14159);
        }
      }
      return col;
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float shore = -0.2;
      float y = p.y - shore;
      bool water = y < 0.0;
      vec2 q = vec2(p.x, abs(y));
      float ripple = 0.0;
      if (water) {
        float near = q.y + 0.02;
        ripple = sin(q.y * 70.0 / (0.25 + near) + T * 1.4 + sin(p.x * 5.0 + T * 0.4) * 1.5)
          + 0.6 * sin(p.x * 26.0 + q.y * 90.0 - T * 1.1);
        q.x += ripple * uLakeWaves * 0.02 * (0.3 + near * 2.0);
        q.y = q.y * 1.15 + ripple * uLakeWaves * 0.035 * near;
      }

      vec3 col = sky(q);
      // Two ranges: a pale far one and a dark near one with snow on its tops.
      float farH = uHills * 0.42 * range(q.x + 3.0, 4.0);
      float nearH = uHills * 0.26 * range(q.x * 1.25, 11.0) + 0.012;
      vec3 air = namedPalette(0.1 + T * 0.004, uPalette);
      float px = 1.5 * fwidth(p.y);
      vec3 farInk = vec3(0.018, 0.03, 0.055) + air * 0.035 * uGlow;
      farInk += vec3(0.05, 0.07, 0.1) * smoothstep(0.05, 0.0, farH - q.y + 0.03 * noise1(q.x * 40.0)) * uHills;
      col = mix(col, farInk, smoothstep(px, -px, q.y - farH));
      col = mix(col, vec3(0.006, 0.01, 0.02), smoothstep(px, -px, q.y - nearH));

      if (uAuroraTrees > 0.001) {
        for (int i = 0; i < 2; i++) {
          float grid = 0.05 - float(i) * 0.018;
          float id = floor(q.x / grid) + float(i) * 57.0;
          float x = (fract(q.x / grid) - 0.5) * grid;
          float tall = (0.05 + 0.1 * hash1(id)) * (0.25 + uAuroraTrees) * (i == 0 ? 1.3 : 0.8);
          float up = q.y / tall;
          float branches = 0.62 + 0.38 * fract(-up * 7.0);
          float d = abs(x) - grid * 0.55 * (1.0 - up) * branches;
          col = mix(col, vec3(0.002, 0.005, 0.009), smoothstep(px, -px, d) * step(up, 1.0));
        }
      }
      if (uAuroraCabins > 0.001) {
        float grid = 0.21;
        float id = floor(q.x / grid);
        vec2 r = hash2(vec2(id, 8.0));
        vec2 d = vec2((fract(q.x / grid) - 0.3 - 0.4 * r.x) * grid, q.y - 0.016);
        float home = step(r.y, 0.25 + 0.75 * uAuroraCabins);
        float window = smoothstep(0.0075, 0.0055, max(abs(d.x), abs(d.y)));
        col += home * vec3(1.0, 0.62, 0.22) * (window * 1.4 + exp(-length(d) * 65.0) * 0.6 * uAuroraCabins);
      }
      if (water) {
        col = col * (0.72 - 0.25 * clamp(-y * 1.5, 0.0, 1.0)) + vec3(0.002, 0.006, 0.012);
        col += air * max(ripple, 0.0) * 0.01 * uLakeWaves;
      }
      // Mist lies on the shore.
      col += air * exp(-abs(y) * 38.0) * 0.07 * uGlow;
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
