// A sky for the scenery (Landscape, City, Water) when nothing lies under it. Off at its normal value,
// because as a layer the picture below is the sky.

import { pct } from '../uniformSpecs.js';

export const OWN_SKY_UNIFORMS = {
  uOwnSky: {
    ...pct(0, 0, 1), label: 'Own sky', layerStart: 0,
    help: 'A sky of its own behind it, with stars, a moon or a sun, and slow clouds. For when it is the main visual: as a layer, the picture below it is the sky. 0 = none.',
  },
  uOwnSkyHour: {
    ...pct(35, 0, 1), label: 'Time of day',
    help: 'The hour of its own sky: 0 is deep night with stars and a moon, 50 is sunset, 100 is a clear day. Needs Own sky above 0.',
  },
};

/** Needs PALETTE_FN, LIFE_GLSL, uAspect and hash1(). p: the place in the picture; horizon: how high the sky begins. */
export const OWN_SKY_GLSL = /* glsl */ `
    uniform float uOwnSky;
    uniform float uOwnSkyHour;
    float skyNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n = i.x + i.y * 57.0;
      return mix(mix(hash1(n), hash1(n + 1.0), f.x), mix(hash1(n + 57.0), hash1(n + 58.0), f.x), f.y);
    }
    // The light that comes from the sky near the ground, for the haze and the walls.
    vec3 skyLow() {
      vec3 low = mix(vec3(0.07, 0.1, 0.2), vec3(0.95, 0.45, 0.24), smoothstep(0.05, 0.45, uOwnSkyHour));
      low = mix(low, vec3(0.62, 0.76, 0.88), smoothstep(0.55, 0.95, uOwnSkyHour));
      vec3 ink = namedPalette(0.12 + 0.1 * uColorPhase, uPalette);
      return mix(low, ink * dot(low, vec3(0.45)), 0.35);
    }
    // Life cycle: in every other life the moon and the sun change sides.
    float skySide() { return mod(uLifeKind, 2.0) < 0.5 ? 1.0 : -1.0; }
    /** x: where the moon or the sun stands; yzw: its light on the water. */
    vec4 skyLamp() {
      float dusk = smoothstep(0.05, 0.45, uOwnSkyHour);
      return dusk > 0.5 ? vec4(-0.2 * uAspect * skySide(), vec3(1.0, 0.72, 0.42) * (dusk - 0.5) * 1.6) : vec4(0.27 * uAspect * skySide(), vec3(0.6, 0.7, 0.95) * (0.5 - dusk) * 1.6);
    }
    vec3 ownSky(vec2 p, float horizon, float T) {
      float up = max(p.y - horizon, 0.0);
      float h = up / (up + 0.42) * 1.75;
      float dusk = smoothstep(0.05, 0.45, uOwnSkyHour), day = smoothstep(0.55, 0.95, uOwnSkyHour);
      vec3 low = skyLow();
      vec3 mid = mix(mix(vec3(0.03, 0.045, 0.12), vec3(0.5, 0.22, 0.36), dusk), vec3(0.36, 0.56, 0.82), day);
      vec3 top = mix(mix(vec3(0.007, 0.01, 0.035), vec3(0.07, 0.07, 0.24), dusk), vec3(0.14, 0.32, 0.66), day);
      vec3 ink = namedPalette(0.55 + 0.1 * uColorPhase, uPalette);
      top = mix(top, ink * dot(top, vec3(0.5)), 0.3);
      vec3 col = mix(mix(low, mid, smoothstep(0.0, 0.45, h)), top, smoothstep(0.3, 1.0, h));
      // Stars, two sizes, that hardly twinkle.
      float dark = 1.0 - smoothstep(0.12, 0.42, uOwnSkyHour);
      if (dark > 0.001) {
        for (int i = 0; i < 2; i++) {
          vec2 g = p * (i == 0 ? 34.0 : 17.0);
          vec2 cell = floor(g);
          float id = dot(cell, vec2(12.99, 78.23)) + float(i) * 7.0;
          vec2 d = fract(g) - 0.25 - 0.5 * vec2(hash1(id), hash1(id + 3.0));
          float shine = step(0.62, hash1(id + 5.0)) * (0.7 + 0.3 * sin(T * 0.3 + hash1(id + 9.0) * 40.0));
          col += dark * shine * exp(-dot(d, d) * (i == 0 ? 700.0 : 380.0)) * smoothstep(0.02, 0.25, up) * 0.75;
        }
      }
      // The moon at night; the sun goes down behind the horizon and is higher by day.
      vec2 moon = p - vec2(0.27 * uAspect * skySide(), 0.29);
      float away = length(moon);
      float disk = smoothstep(0.046, 0.043, away) * (0.82 + 0.18 * skyNoise(moon * 60.0 + 9.0));
      // Life cycle: day and night take turns, so the moon is gone before the sun is up.
      float moonUp = uLifeOn < 0.5 ? 1.0 : 1.0 - smoothstep(0.12, 0.25, uOwnSkyHour);
      col += dark * moonUp * (vec3(0.86, 0.9, 1.0) * disk * 0.85 + vec3(0.3, 0.38, 0.6) * exp(-away * 9.0) * 0.35);
      vec2 sun = p - vec2(-0.2 * uAspect * skySide(), horizon + mix(-0.02, 0.62, smoothstep(0.35, 1.0, uOwnSkyHour)) - 0.12 * uLifeOn * (1.0 - smoothstep(0.15, 0.36, uOwnSkyHour)));
      away = length(sun);
      vec3 warm = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.95, 0.82), day);
      col += dusk * warm * (smoothstep(0.062, 0.056, away) * 0.75 + exp(-away * 6.0) * 0.38);
      // Long clouds that drift slowly, with light on their lower side.
      vec2 c = vec2(p.x * 1.6 + T * 0.004 + uLifeKind * 5.3, up * 7.0);
      float cloud = skyNoise(c) * 0.55 + skyNoise(c * 2.3 + vec2(T * 0.003, 4.0)) * 0.3 + skyNoise(c * 5.1 + 11.0) * 0.15;
      cloud = smoothstep(0.52, 0.78, cloud) * smoothstep(0.03, 0.16, up) * (1.0 - smoothstep(0.45, 0.9, up));
      col = mix(col, mix(low * 0.75 + warm * 0.12 * dusk, vec3(0.95), day * 0.75), cloud * 0.5);
      return col;
    }
`;
