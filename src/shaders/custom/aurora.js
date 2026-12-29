import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL, PLANTS_GLSL } from '../../lifeCycle.js';

// Soft curtains of northern light in an empty sky. The landscape and the water are visuals of their
// own (landscape.js, water.js), to put on top as mixer layers.
export default {
  id: 'aurora',
  label: 'Aurora',
  ownAlpha: true,
  // Counted up here and not in the shader: Drift can then change without the curtains jumping.
  fed: ['uAuroraRun'],
  frame(u, step) {
    u.uAuroraRun.value += step * u.uAuroraDrift.value;
  },
  uniforms: {
    uAuroraMoon: {
      ...pct(0, 0, 1), label: 'Moon',
      help: 'A full moon with a soft ring of light. Higher = bigger and brighter. 0 = no moon.',
    },
    uAuroraMeteors: {
      ...pct(0, 0, 1), label: 'Shooting stars',
      help: 'Now and then a star falls across the sky. Higher = more often. 0 = none.',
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
    uniform float uSkyBlend;
    uniform float uStarCount;
    uniform float uAuroraAngle;
    uniform float uAuroraRun;
    uniform float uAuroraMoon;
    uniform float uAuroraMeteors;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${PLANTS_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * f * (f * (f * 6.0 - 15.0) + 10.0));
    }

    float noise2(vec2 x) {
      vec2 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash2(i).x, hash2(i + vec2(1.0, 0.0)).x, f.x),
        mix(hash2(i + vec2(0.0, 1.0)).x, hash2(i + vec2(1.0, 1.0)).x, f.x), f.y);
    }

    void main() {
      float T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;

      vec2 g = p * 34.0;
      vec2 rnd = hash2(floor(g));
      float there = step(1.0 - uStarCount * 0.5, hash1(rnd.x * 91.7 + rnd.y));
      float twinkle = 0.7 + 0.3 * sin(T * (0.3 + 0.4 * rnd.x) + rnd.y * TAU);
      vec3 col = vec3(there * twinkle * (0.25 + 0.8 * rnd.y) * smoothstep(0.12, 0.0, length(fract(g) - 0.2 - 0.6 * rnd)));
      float solid = 0.0;

      if (uAuroraMoon > 0.001) {
        float d = length(p - vec2(0.52, 0.27));
        float size = 0.03 + 0.045 * uAuroraMoon;
        float disc = smoothstep(size + 0.003, size - 0.003, d);
        float seas = 0.72 + 0.28 * smoothstep(0.25, 0.7, noise2(p * 47.0 + 2.6) * 0.7 + noise2(p * 113.0) * 0.3);
        col = mix(col, vec3(0.56, 0.55, 0.51) * seas, disc);
        col += vec3(0.5, 0.55, 0.65) * exp(-max(d - size, 0.0) * 9.0) * 0.35 * uAuroraMoon * (1.0 - disc);
        solid = disc;
      }

      // Direction turns the whole curtain: 'up' is where the light streams to.
      float ca = cos(uAuroraAngle), sa = sin(uAuroraAngle);
      vec2 a = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
      float foggy = mix(0.03, 0.2, uSkyBlend);
      vec3 light = vec3(0.0);
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float here = clamp(uCurtains - fi, 0.0, 1.0);
        if (here <= 0.0) break;
        // Life cycle: the curtains light up one behind the other, and go out again.
        float part = lifePart(fi / max(uCurtains, 1.0), 1.0 - fi / max(uCurtains, 1.0));
        if (part <= 0.0) continue;
        here *= smoothstep(0.0, 0.6, part);
        // Long slow folds; each curtain runs a little faster than the one behind it.
        float fold = a.x * (0.8 + fi * 0.16) - uAuroraRun * (0.75 + fi * 0.2) + fi * 7.3 + uLifeKind * 3.1;
        float slow = T * 0.022 + fi * 2.1;
        float foot = -0.2 + fi * 0.075 + uSkyDance * (0.12 * sin(fold * 1.4 + slow) + 0.05 * sin(fold * 2.9 - slow * 1.6));
        float up = a.y - foot;
        float line = up / (0.02 + foggy * 0.7);
        if (line < -2.6) continue; // below this curtain: no light, so no work
        float tall = uCurtainHeight * (0.75 + 0.6 * noise1(fold * 1.4 + 3.0 + slow * 0.4)) * mix(0.22, 1.0, part);
        float body = smoothstep(-foggy, foggy * 0.7 + 0.02, up) * exp(-max(up, 0.0) / tall);
        // Rays lean a little, so the curtain seems to hang in space. Blending fades from fine rays to
        // wide ones; stretching one pattern instead would make it race past while the slider moves.
        float lean = up * 1.8 * sin(fold * 1.1);
        float fine = noise1(fold * 13.0 + lean + T * 0.07);
        float rays = mix(fine * 0.65 + noise1(fold * 29.0 + lean * 2.0 - T * 0.1) * 0.35,
          noise1(fold * 5.0 + lean * 0.7 + T * 0.04) * 0.75 + fine * 0.25, uSkyBlend);
        rays = mix(0.5, rays * rays * 2.1, uCurtainRays * (1.0 - 0.55 * uSkyBlend));
        float wide = 0.3 + 0.7 * noise1(fold * 0.8 - slow * 0.7);
        float high = up / tall;
        float own = fi * 0.11 + high * 0.13 + (noise1(fold * 0.6 + slow * 0.5) - 0.5) * 0.3 * uSkyBlend + T * 0.002;
        float hue = colorLook(high * 0.4, a, T * 0.02, own);
        vec3 ink = namedPalette(hue, uPalette);
        vec3 rim = namedPalette(hue + 0.3, uPalette);
        light += here * ink * body * rays * wide * (0.35 + uGlow * 0.6);
        light += here * rim * exp(-line * line) * rays * wide * 0.16 * uGlow;
      }
      if (uLifeOn > 0.5) {
        // Life cycle: before the first curtain and after the last one, a glow stands low in the north.
        float dawn = (1.0 - uLifeGrow * (1.0 - uLifeOld)) * exp(-pow(p.x - 0.25 * sin(uLifeKind * 2.4), 2.0) * 3.0);
        light += namedPalette(0.05, uPalette) * dawn * exp(-max(p.y + 0.42, 0.0) * 5.5) * (0.35 + 0.5 * uGlow);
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
          vec2 d = p - (vec2(r.x * 1.6 - 0.8, 0.3 + r.y * 0.25) + dir * f * 1.2);
          float back = -dot(d, dir);
          float side = abs(dot(d, vec2(-dir.y, dir.x)));
          col += vec3(0.9, 0.95, 1.0) * smoothstep(0.004, 0.0, side) * step(0.0, back)
            * exp(-back * 11.0) * sin(f * 3.14159);
        }
      }
      // Clicks: a shooting star that runs right through the spot.
      for (int i = 0; i < uTapCount; i++) {
        vec4 tap = uTaps[i];
        float f = tap.z / 1.5;
        if (f >= 1.0) continue;
        float r = fract(dot(tap.xy, vec2(17.31, 9.73)));
        vec2 dir = normalize(vec2(r < 0.5 ? 1.0 : -1.0, -0.25 - 0.5 * fract(r * 7.0)));
        vec2 d = p - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05 + dir * (f - 0.4) * 1.1);
        float back = -dot(d, dir);
        float side = abs(dot(d, vec2(-dir.y, dir.x)));
        float bright = sin(f * 3.14159) * tap.w;
        float wide = 0.0055 * sqrt(uTapSize);
        col += vec3(0.9, 0.95, 1.0) * bright * smoothstep(wide, 0.0, side) * step(0.0, back) * exp(-back * 7.0 / uTapSize);
        col += (vec3(0.6, 0.75, 1.0) * 0.7) * bright * exp(-dot(d, d) * 2600.0 / uTapSize);
      }
      // Life cycle: a new star stays where somebody sent one.
      for (int i = 0; uLifeOn > 0.5 && i < uLifePlantCount; i++) {
        vec4 plant = uLifePlants[i];
        vec2 d = p - (plant.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05);
        float far = dot(d, d);
        if (far > 0.02) continue;
        float shine = plant.z * (0.8 + 0.2 * sin(T * (0.4 + 0.5 * plant.w) + plant.w * 40.0));
        float rays = exp(-abs(d.x) * 900.0 - abs(d.y) * 90.0) + exp(-abs(d.y) * 900.0 - abs(d.x) * 90.0);
        col += mix(vec3(1.0), namedPalette(plant.w, uPalette), 0.35) * shine * (exp(-far * 60000.0) * 1.2 + rays * 0.8 + exp(-far * 2500.0) * 0.12);
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      // Light needs no alpha: the mixer goes by its brightness. Only the moon hides what is behind it.
      gl_FragColor = vec4(col, solid);
    }
  `,
};
