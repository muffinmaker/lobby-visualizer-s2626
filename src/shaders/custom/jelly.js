import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL, MAX_PLANTS, PLANTS_GLSL } from '../../lifeCycle.js';

// Glowing jellyfish pulse slowly up through deep water.

export default {
  id: 'jelly',
  label: 'Jellyfish',
  uniforms: {
    uJellyDots: {
      ...pct(0, 0, 1), label: 'Glowing dots',
      help: 'Rows of little lights along the edge and the threads. 0 = none.',
    },
    uJellyPlankton: {
      ...pct(0, 0, 1), label: 'Plankton',
      help: 'Tiny specks of light that float by in the water. 0 = clear water.',
    },
    uJellyRays: {
      ...pct(0, 0, 1), label: 'Sunbeams',
      help: 'Beams of light that reach down from the surface. 0 = none.',
    },
    uJellyBubbles: {
      ...pct(0, 0, 1), label: 'Bubbles',
      help: 'Air bubbles that rise past the jellyfish. 0 = none.',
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
    uniform float uSwarm;
    uniform float uBellSize;
    uniform float uTentacleLength;
    uniform float uFrills;
    uniform float uSwimPulse;
    uniform float uCurrent;
    uniform float uDeepWater;
    uniform float uJellyDots;
    uniform float uJellyPlankton;
    uniform float uJellyRays;
    uniform float uJellyBubbles;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${PLANTS_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float T;
    float gLong; // how long the tentacles are

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    // One jellyfish; q is measured in bell widths, with the edge of the bell at y = 0.
    vec4 jellyfish(vec2 q, float px, float seed, float beat, vec3 ink, vec3 ink2) {
      float squeeze = 0.5 + 0.5 * sin(beat);
      float half1 = 1.0 - 0.2 * squeeze * uSwimPulse;
      float tall = 0.86 + 0.2 * squeeze * uSwimPulse;
      vec3 col = vec3(0.0);
      float solid = 0.0;
      if (q.y > -0.22 && q.y < 1.3) {
        // The bell: a dome with a wavy hem.
        float hem = -0.07 - 0.05 * cos(q.x / half1 * 14.0);
        vec2 e = vec2(q.x / half1, max(q.y, 0.0) / tall);
        float r = length(e);
        float edge = px * 1.5 + 0.004;
        float inside = smoothstep(1.0 + edge, 1.0 - edge, r) * smoothstep(hem - 0.02, hem + 0.02, q.y);
        float rim = pow(clamp(r, 0.0, 1.0), 5.0);
        float across = q.x / (half1 * sqrt(max(1.0 - e.y * e.y, 0.02)));
        float ribs = pow(abs(sin(asin(clamp(across, -1.0, 1.0)) * 8.0)), 6.0);
        float hemLine = exp(-abs(q.y - hem) * 26.0) * smoothstep(1.02, 0.95, abs(q.x) / half1);
        col += ink * inside * (0.16 + 0.75 * rim + 0.2 * ribs * (1.0 - e.y) + 0.25 * e.y);
        col += ink2 * hemLine * 0.75;
        // Four rings shine through the dome.
        for (int k = 0; k < 3; k++) {
          vec2 c = q - vec2((float(k) - 1.0) * 0.36 * half1, 0.42 + 0.1 * (1.0 - abs(float(k) - 1.0)));
          c.x *= 1.0 + 0.5 * abs(float(k) - 1.0);
          col += ink2 * exp(-pow((length(c) - 0.13) * 17.0, 2.0)) * 0.55 * inside;
        }
        col += vec3(0.8, 0.9, 1.0) * inside * exp(-dot(e - vec2(-0.42, 0.62), e - vec2(-0.42, 0.62)) * 26.0) * 0.35;
        if (uJellyDots > 0.001) {
          vec2 d = vec2((fract(q.x / half1 * 5.5) - 0.5) / 5.5, q.y - hem - 0.06);
          col += (ink2 + 0.5) * exp(-dot(d, d) * 1500.0) * uJellyDots * 1.3 * inside;
        }
        solid = inside * 0.62;
      }
      float below = -q.y;
      if (below > 0.0 && below < gLong * 1.2) {
        float len = below / gLong;
        float sway = uCurrent * below * 0.16 * sin(below * 1.1 - beat * 0.5 + seed) + 0.05 * below * sin(below * 2.6 - beat);
        float x = q.x - sway;
        // Thin threads from the hem: one per slice, each with its own wave and length.
        float narrow = half1 * (0.92 - 0.3 * min(len, 1.0));
        float slice = x / narrow * 6.0;
        if (abs(slice) < 6.6) {
          float id = clamp(floor(slice), -6.0, 5.0);
          float r1 = hash1(id + seed * 3.0);
          float wave = 0.2 * sin(below * (3.0 + 2.0 * r1) - beat + r1 * TAU) * min(below * 2.0, 1.0);
          float d = abs(slice - id - 0.5 - wave) * narrow / 6.0;
          float fade = smoothstep(0.55 + 0.45 * r1, 0.0, len) * smoothstep(0.0, 0.06, below);
          float thread = exp(-d * 85.0) + 0.25 * exp(-d * 18.0) * uGlow;
          col += ink * thread * fade * 0.7;
          if (uJellyDots > 0.001) {
            float bead = pow(0.5 + 0.5 * sin(below * 24.0 + r1 * 40.0 + beat), 8.0);
            col += (ink2 + 0.4) * bead * exp(-d * 60.0) * fade * uJellyDots * 1.4;
          }
        }
        // Frilly arms in the middle.
        if (uFrills > 0.001) {
          for (int k = 0; k < 3; k++) {
            float fk = float(k) - 1.0;
            float mid = fk * 0.24 * (1.0 - len * 0.5) + 0.1 * sin(below * 2.3 - beat * 0.8 + fk * 2.0 + seed) * min(below, 1.0);
            float wide = (0.05 + 0.12 * uFrills) * (1.0 - len * 1.35) * (1.0 + 0.35 * sin(below * 19.0 + fk * 2.0 - beat));
            float d = abs(q.x - sway * 0.8 - mid);
            float arm = wide > 0.0 ? smoothstep(wide, wide * 0.35, d) : 0.0;
            float lace = 0.55 + 0.45 * sin(below * 33.0 + d * 60.0 + fk);
            col += mix(ink, ink2, 0.6) * arm * lace * 0.5 * uFrills;
            solid = max(solid, arm * 0.25);
          }
        }
      }
      col += ink * exp(-length(q - vec2(0.0, 0.3)) * 2.4) * 0.2 * uGlow;
      return vec4(col, solid);
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float up = clamp(vUv.y, 0.0, 1.0);
      vec3 sea = namedPalette(0.55, uPalette);
      vec3 col = mix(vec3(0.001, 0.006, 0.02), vec3(0.01, 0.06, 0.11) + sea * 0.05, up * up) * (1.35 - uDeepWater * 1.15);
      if (uJellyRays > 0.001) {
        float a = (p.x + 0.25) / (1.35 - p.y);
        float beam = 0.5 + 0.5 * sin(a * 15.0 + T * 0.13) * sin(a * 26.0 - T * 0.09 + 1.0);
        col += (vec3(0.1, 0.32, 0.4) + sea * 0.12) * beam * beam * up * up * uJellyRays * 0.75;
      }
      if (uJellyPlankton > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 g = p * (9.0 + fi * 7.0) + vec2(T * 0.05 * (0.4 + uCurrent), -T * 0.04) * (1.0 + fi);
          vec2 r = hash2(floor(g) + fi * 17.0);
          float d = length(fract(g) - 0.2 - 0.6 * r);
          float blink = 0.55 + 0.45 * sin(T * (0.4 + r.x) + r.y * TAU);
          col += (sea * 0.6 + 0.35) * smoothstep(0.075, 0.0, d) * step(r.x, uJellyPlankton) * blink * 0.55;
        }
      }
      float px = fwidth(p.y);
      // Far ones first, so near ones swim in front.
      for (int i = 0; i < 9 + ${MAX_PLANTS}; i++) {
        float fi = float(i);
        vec4 young = vec4(0.0);
        if (fi >= uSwarm) {
          if (uLifeOn < 0.5) break;
          // Life cycle: the ones that hatched where somebody clicked.
          int k = int(fi - ceil(uSwarm));
          if (k >= uLifePlantCount) break;
          young = uLifePlants[k];
          fi = 20.0 + young.w * 50.0;
        }
        float near = young.z > 0.0 ? 0.35 + 0.4 * young.w : (fi + 1.0) / uSwarm;
        // Life cycle: big ones hatch first. Old ones shrink, go pale and sink.
        float part = uLifeOn < 0.5 ? 1.0 : young.z > 0.0 ? young.z : lifePart(1.0 - near, 0.2 + 0.8 * hash1(fi + uLifeSeed));
        if (uLifeOn > 0.5 && young.z <= 0.0 && near > 0.6) part = max(part, 0.05); // eggs wait at the bottom
        gLong = uTentacleLength * mix(0.15, 1.0, part * part) + 0.001;
        if (part <= 0.001) continue;
        float r1 = hash1(fi + 1.7 + uLifeKind), r2 = hash1(fi * 2.3 + 5.1 + uLifeKind);
        float size = uBellSize * mix(0.42, 1.0, near) * mix(0.16, 1.0, part);
        float beat = T * (0.9 + 0.35 * r2) + fi * 2.1;
        // They rise and sink slowly and never leave the picture. Every push lifts them a little.
        float y = 0.1 + 0.36 * sin(T * 0.035 * (0.8 + 0.5 * r1) + 0.4 + fi * 2.4 + uLifeKind * 1.7) - 0.09 * size * sin(beat + 0.9) * uSwimPulse;
        float x = (fract(fi * 0.754877 + 0.42 + uLifeKind * 0.381) - 0.5) * min(uAspect, 2.4) * 0.92 + uCurrent * 0.07 * sin(T * 0.12 + fi * 1.9);
        if (uLifeOn > 0.5 && young.z > 0.0) {
          vec2 from = young.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
          x = from.x + 0.05 * sin(T * 0.11 + fi);
          y = from.y + 0.07 * sin(T * 0.07 + fi * 2.0) - 0.09 * size * sin(beat + 0.9) * uSwimPulse;
        } else if (uLifeOn > 0.5) {
          y = mix(-0.5, y, smoothstep(0.04, 0.7, part));
        }
        vec2 d = p - vec2(x, y);
        // Clicks scare the ones nearby: they swim off a little and come back.
        for (int k = 0; k < uTapCount; k++) {
          vec4 tap = uTaps[k];
          vec2 off = vec2(x, y) - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05);
          float scare = tap.w * (1.0 - exp(-tap.z * 2.2)) * (1.0 - smoothstep(1.5, 6.5, tap.z)) * uTapSize;
          d -= off / (length(off) + 0.05) * 0.16 * scare * exp(-dot(off, off) * 7.0);
        }
        if (abs(d.x) > size * 3.4 || d.y > size * 3.4) continue;
        float lean = 0.22 * uCurrent * sin(T * 0.12 + fi * 1.9 + 1.4);
        d = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * d;
        float hue = colorLook(r2, d, T * 0.05, r2 * 0.8 + T * 0.006);
        vec4 one = jellyfish(d / size, px / size, fi, beat, namedPalette(hue, uPalette), namedPalette(hue + 0.22, uPalette));
        float dim = mix(0.3, 1.0, near) * (0.6 + 0.4 * uGlow) * smoothstep(0.0, 0.25, part);
        if (part < 0.5) one.rgb += (namedPalette(hue, uPalette) + 0.3) * exp(-dot(d, d) / (size * size) * 1.5) * (1.0 - 2.0 * part); // still an egg
        col = col * (1.0 - one.a * 0.75) + one.rgb * dim;
      }
      if (uJellyBubbles > 0.001) {
        vec2 g = p * 5.5 + vec2(0.12 * sin(T * 0.9 + p.y * 9.0), -T * 0.42);
        vec2 r = hash2(floor(g) + 3.0);
        float size = 0.06 + 0.12 * r.y;
        vec2 d = fract(g) - 0.3 - 0.4 * r;
        float ring = smoothstep(size, size * 0.9, length(d)) * smoothstep(size * 0.55, size, length(d));
        float glint = smoothstep(size * 0.35, 0.0, length(d - vec2(-0.35, 0.4) * size));
        col += vec3(0.6, 0.85, 1.0) * (ring * 0.55 + glint * 0.8) * step(r.x, uJellyBubbles * 0.45);
      }
      // Clicks: a handful of bubbles that spread and rise.
      for (int k = 0; k < uTapCount; k++) {
        vec4 tap = uTaps[k];
        vec2 q = p - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05);
        float age = tap.z;
        if (abs(q.x) > 0.2 * uTapSize + 0.05 || q.y < -0.2 * uTapSize || age > 5.0) continue;
        for (int j = 0; j < 9; j++) {
          float r1 = hash1(float(j) + tap.x * 31.0), r2 = hash1(float(j) * 1.7 + tap.y * 23.0 + 4.0);
          float a = float(j) * 2.4;
          vec2 at = vec2(cos(a), sin(a)) * 0.1 * uTapSize * r1 * (1.0 - exp(-age * 5.0));
          at += vec2(0.014 * sin(age * (2.5 + r1 * 2.0) + r2 * TAU), (0.1 + 0.16 * r2) * age * age / (0.6 + age));
          float size = (0.007 + 0.017 * r2) * sqrt(uTapSize) * smoothstep(0.0, 0.2, age);
          vec2 d = q - at;
          float r = length(d) / max(size, 1e-4);
          if (r > 1.0) continue;
          float soft = px / max(size, 1e-4);
          float ring = smoothstep(1.0, 1.0 - soft - 0.12, r) * smoothstep(0.45, 1.0, r);
          float glint = smoothstep(0.35, 0.0, length(d / max(size, 1e-4) - vec2(-0.35, 0.4)));
          col += vec3(0.6, 0.85, 1.0) * (ring * 0.7 + glint * 0.8) * tap.w * smoothstep(5.0, 3.0, age);
        }
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
