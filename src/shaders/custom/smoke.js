import { LIFE_GLSL } from '../../lifeCycle.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { MAX_TAPS, TAPS_GLSL } from '../../taps.js';

// Colored smoke: noise that is bent by more noise, so it folds and curls like a slow fluid.
export default {
  id: 'smoke',
  label: 'Smoke',
  uniforms: {
    uSmokeBeams: {
      ...pct(0, 0, 1), label: 'Light beams',
      help: 'Soft beams of light fall through the smoke from above. 0 = none.',
    },
    uSmokeEmbers: {
      ...pct(0, 0, 1), label: 'Embers',
      help: 'Small glowing sparks float up through the smoke. Higher = more of them. 0 = none.',
    },
    uSmokeSecond: {
      ...pct(0, 0, 1), label: 'Second color',
      help: 'Pours a second color into the smoke, which mixes with the first in slow swirls. 0 = one color.',
    },
    uSmokeEdges: {
      ...pct(0, 0, 1), label: 'Silver edges',
      help: 'Lights up the thin folds, so the smoke looks like silk. 0 = soft smoke only.',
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
    uniform float uSmokeKind;
    uniform float uPuffSize;
    uniform float uThickness;
    uniform float uCurl;
    uniform float uWisps;
    uniform float uRise;
    uniform float uSmokeBeams;
    uniform float uSmokeEmbers;
    uniform float uSmokeSecond;
    uniform float uSmokeEdges;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }

    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    const mat2 TURN = mat2(1.6, 1.2, -1.2, 1.6);

    // Big soft shapes only: bends the smoke.
    float soft(vec2 p) {
      return noise(p) * 0.66 + noise(TURN * p + 5.2) * 0.34;
    }

    // Big shapes with finer and finer wisps on top.
    float puffs(vec2 p) {
      float sum = 0.0, amp = 0.5, all = 0.0;
      float keep = 0.32 + 0.3 * uWisps;
      for (int i = 0; i < 5; i++) {
        sum += amp * noise(p);
        all += amp;
        amp *= keep;
        p = TURN * p + 3.7;
      }
      return sum / all;
    }

    void main() {
      float T = uTime * 1.6;
      vec2 s = (vUv - 0.5) * vec2(uAspect, 1.0);
      vec2 p = s / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float kind = floor(uSmokeKind + 0.5);

      vec2 q = p / uPuffSize;
      float room = 1.0; // how much smoke may be here: a plume is narrow, fog lies low
      if (kind < 0.5) {
        q += vec2(T * 0.12, -T * uRise * 0.35);
      } else if (kind < 1.5) {
        // A column that starts thin and widens as it climbs.
        float up = clamp(p.y + 0.62, 0.0, 2.0);
        float lean = (soft(vec2(p.y * 1.4 - T * uRise * 0.5, 3.0)) - 0.5) * up * 0.8;
        float wide = 0.05 + up * 0.3;
        float x = (p.x - lean) / wide;
        room = exp(-x * x * 0.8) * smoothstep(-0.05, 0.15, up) * (1.0 - 0.35 * up);
        q = vec2(x * 0.42, up * 1.9 - T * uRise * 1.1) * 0.45 / uPuffSize;
      } else {
        // Fog: flat, long and low.
        q = vec2(q.x * 0.55 + T * 0.22 * (0.4 + uRise), q.y * 1.5);
        room = smoothstep(0.55, -0.35, p.y + 0.12 * soft(vec2(p.x * 1.5 + T * 0.1, 1.0)));
      }

      // Life cycle: a wisp climbs from an ember, widens and fills the room. In the end it clears from the outside.
      float ember = 0.0;
      float wisp = 0.0;
      if (uLifeOn > 0.5) {
        q += vec2(3.7, 8.3) * uLifeKind;
        float how = uLifeGrow * (1.0 - 0.72 * uLifeOld);
        vec2 from = s - vec2(0.3 * sin(uLifeKind * 2.4), -0.44);
        float up = max(from.y, 0.0);
        from.x -= (soft(vec2(up * 2.6 - T * 0.5, 7.0 + uLifeKind)) - 0.5) * min(up * 1.4, 0.5) * (1.0 - how);
        float x = from.x / (0.035 + 0.24 * up + 5.0 * pow(how, 5.0));
        room *= exp(-x * x) * smoothstep(0.45 + 1.8 * how, 0.1 + 1.1 * how, up) * smoothstep(-0.02 - how, 0.05, from.y);
        wisp = room * (1.0 - smoothstep(0.25, 0.75, how));
        ember = exp(-dot(from, from) * 900.0) + 0.3 * exp(-dot(from, from) * 60.0);
        ember *= 1.0 - smoothstep(0.35, 0.8, how);
      }

      // A click blows a puff there, which swells, climbs and thins out.
      float puff = 0.0;
      for (int i = 0; i < ${MAX_TAPS}; i++) {
        if (i >= uTapCount) break;
        vec4 tap = uTaps[i];
        vec2 away = (s - tap.xy - vec2(0.0, tap.z * 0.06)) / (0.05 + 0.13 * sqrt(tap.z) * uTapSize);
        float one = exp(-dot(away, away)) * smoothstep(0.0, 0.25, tap.z) * smoothstep(6.0, 1.0, tap.z) * tap.w;
        q -= away * one * 0.22;
        puff += one;
      }
      puff = min(puff, 1.0);

      vec2 bend1 = vec2(soft(q + vec2(0.0, T * 0.10)), soft(q + vec2(5.2, 1.3 - T * 0.08))) - 0.5;
      vec2 bend2 = vec2(
        soft(q + bend1 * 3.2 * uCurl + vec2(1.7, 9.2) + T * 0.07),
        soft(q + bend1 * 3.2 * uCurl + vec2(8.3, 2.8) - T * 0.05)) - 0.5;
      vec2 folded = q + bend2 * 4.0 * uCurl;
      float raw = puffs(folded);
      float cut = mix(0.6, 0.12, uThickness) - (kind > 0.5 ? 0.08 : 0.0);
      float body = smoothstep(cut, cut + 0.42, raw + puff * 0.35) * max(room, puff);
      if (uLifeOn > 0.5) body = max(body, wisp * smoothstep(0.2, 0.7, raw) * 0.85);

      // Light from the upper left: compare with a spot a little closer to the lamp.
      float lit = clamp(0.5 + (raw - puffs(folded + vec2(-0.16, 0.2))) * 3.2, 0.0, 1.0);
      float hue = colorLook(raw * 0.5, p, T * 0.05, raw * 0.42 + bend1.x * 0.35 + T * 0.012);
      vec3 ink = namedPalette(hue, uPalette);
      if (uSmokeSecond > 0.001) {
        float where = smoothstep(-0.12, 0.12, bend2.x + bend1.y * 0.6);
        ink = mix(ink, namedPalette(hue + 0.5, uPalette), where * uSmokeSecond);
      }
      vec3 col = ink * body * (0.22 + 0.95 * lit * lit + 0.35 * uGlow * body);

      col += mix(ink, vec3(1.0), 0.4) * puff * (0.1 + 0.8 * raw * lit);

      if (uLifeOn > 0.5) col += ink * wisp * raw * 0.55 + mix(ink, vec3(1.0, 0.5, 0.18), 0.75) * ember * (1.1 + 0.2 * sin(T * 1.7));

      if (uSmokeEdges > 0.001) {
        float fold = 1.0 - abs(2.0 * fract(raw * 5.0 + bend2.y * 1.5) - 1.0);
        col += mix(ink, vec3(1.0), 0.55) * pow(fold, 7.0) * body * uSmokeEdges * 0.75;
      }
      if (uSmokeBeams > 0.001) {
        vec2 lamp = s - vec2(-0.35, 0.95);
        float a = atan(lamp.x, -lamp.y);
        float rays = noise(vec2(a * 9.0 + T * 0.08, 2.0)) * noise(vec2(a * 21.0 - T * 0.11, 7.0));
        col += mix(ink, vec3(1.0, 0.95, 0.85), 0.6) * smoothstep(0.18, 0.7, rays)
          * (0.12 + body) * exp(-length(lamp) * 0.9) * uSmokeBeams * 1.5;
      }
      if (uSmokeEmbers > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 g = p * (9.0 + fi * 6.0) + vec2(sin(p.y * 4.0 + T + fi) * 0.4, -T * (0.9 + fi * 0.5));
          vec2 c = floor(g);
          float r = hash(c + fi * 31.0);
          vec2 at = 0.25 + 0.5 * vec2(hash(c + 7.0), hash(c + 13.0));
          float glow = exp(-length(fract(g) - at) * 16.0) * step(r, uSmokeEmbers * 0.4);
          col += mix(ink, vec3(1.0, 0.55, 0.2), 0.7) * glow * (0.6 + 0.4 * sin(T * 2.0 + r * 60.0)) * 1.7;
        }
      }
      col += col * uBloom * 0.25;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
