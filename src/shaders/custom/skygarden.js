import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL, MAX_PLANTS, PLANTS_GLSL } from '../../lifeCycle.js';
import { SOLARPUNK_GLSL } from '../solarpunk.js';

// Solarpunk: islands that float over the clouds, with woods, waterfalls, greenhouses and windmills.

const TURN = Math.PI * 2;

export default {
  id: 'skygarden',
  label: 'Sky Gardens',
  fed: ['uSkygardenRun', 'uSkygardenTurn'],
  frame(u, step) {
    u.uSkygardenRun.value += step * u.uIslandDrift.value;
    // Every windmill turns once or twice a round, so the count can start over without a jump.
    u.uSkygardenTurn.value = (u.uSkygardenTurn.value + step * 4 * u.uWindPower.value) % TURN;
  },
  uniforms: {
    uSkygardenBirds: {
      ...pct(0, 0, 1), label: 'Birds',
      help: 'Small flocks that cross the sky. 0 = none. A click also lets a few birds fly up.',
    },
    uSkygardenShips: {
      ...pct(0, 0, 1), label: 'Airships',
      help: 'Quiet airships with sun sails that travel between the islands. 0 = none, higher = bigger.',
    },
    uSkygardenSeeds: {
      ...pct(0, 0, 1), label: 'Floating seeds',
      help: 'Little lights that drift on the wind like dandelion seeds. 0 = none.',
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
    uniform float uIslands;
    uniform float uIslandSize;
    uniform float uGreenery;
    uniform float uHomes;
    uniform float uWaterfalls;
    uniform float uDayHour;
    uniform float uCloudSea;
    uniform float uNatural;
    uniform float uSkygardenRun;
    uniform float uSkygardenTurn;
    uniform float uSkygardenBirds;
    uniform float uSkygardenShips;
    uniform float uSkygardenSeeds;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${PLANTS_GLSL}
    ${SOLARPUNK_GLSL}

    varying vec2 vUv;

    float day, dusk, lamps;
    vec3 skyLow, skyTop, sunInk, shade;
    vec2 sunAt;

    // Round tops side by side, like the upper edge of a cloud.
    float puffs(float x) {
      float i = floor(x), f = fract(x) * 2.0 - 1.0;
      return sqrt(max(1.0 - f * f, 0.0)) * (0.55 + 0.45 * hash1(i));
    }

    float birdShape(vec2 d, float size, float flap) {
      d /= size;
      float x = abs(d.x);
      if (x > 1.0 || abs(d.y) > 1.2) return 0.0;
      float wing = flap * (x * 0.9 - x * x * 0.55);
      return smoothstep(0.05, 0.0, abs(d.y - wing) - 0.13 * (1.0 - x));
    }

    // q: the island is 1 wide to each side, with its ground at y = 0. grown: 0 bare rock, 1 all there.
    vec4 island(vec2 q, float px, float seed, float grown) {
      vec3 col = vec3(0.0);
      float a = 0.0;
      float edge = max(1.0 - q.x * q.x, 0.0);
      float ground = 0.12 * sqrt(edge) + 0.07 * noise(vec2(q.x * 2.3 + seed * 7.0, seed)) * edge;
      float lit = clamp(0.5 + 0.5 * dot(normalize(vec2(q.x, 0.4)), normalize(sunAt + vec2(0.0, 0.2))), 0.0, 1.0);
      float woods = smoothstep(0.1, 0.75, grown) * uGreenery;
      float green = smoothstep(0.02, 0.4, grown);

      // Homes and windmills stand behind the trees. Every island has its own mix.
      float homeAt = (hash1(seed + 3.1) - 0.5) * 0.9;
      float kind = floor(hash1(seed + 8.3) * 3.0);
      float home = step(hash1(seed + 5.7), uHomes * 1.3) * smoothstep(0.35, 0.95, grown);
      if (q.y > -0.1 && home > 0.01) {
        float base = 0.12 * sqrt(1.0 - homeAt * homeAt) + 0.05;
        vec2 h = (q - vec2(homeAt, base)) / max(home, 0.05);
        float hpx = px / max(home, 0.05);
        if (kind < 0.5) {
          // A greenhouse: a glass dome with ribs, and plants inside.
          float r = length(h) / 0.3;
          float in1 = smoothstep(1.0 + hpx * 4.0, 1.0 - hpx * 4.0, r) * step(-0.08, h.y);
          float ang = h.x / (0.3 * sqrt(max(1.0 - h.y * h.y / 0.09, 0.03)));
          float ribs = lineAt(fract(asin(clamp(ang, -1.0, 1.0)) * 1.6 + 0.5) - 0.5, 0.06);
          ribs = max(ribs, lineAt(fract(h.y * 11.0) - 0.5, 0.1));
          vec3 glass = dye(vec3(0.42, 0.72, 0.68), 0.45) * (0.55 + 0.45 * lit) * shade;
          vec3 plants = dye(vec3(0.16, 0.42, 0.2), 0.3) * shade * (0.6 + 0.6 * noise(h * 30.0));
          glass = mix(glass, plants, smoothstep(0.16, 0.02, h.y + 0.07 * noise(vec2(h.x * 18.0, seed))) * 0.75);
          glass += vec3(1.0, 0.72, 0.35) * lamps * uGlow * (0.75 - 0.4 * r);
          glass = mix(glass, dye(vec3(0.86, 0.88, 0.78), 0.1) * shade, ribs * 0.7);
          glass += vec3(0.5) * day * smoothstep(0.35, 0.0, length(h - vec2(sunAt.x > 0.0 ? 0.12 : -0.12, 0.15)) / 0.3);
          col = mix(col, glass, in1);
          a = max(a, in1 * 0.96);
        } else if (kind < 1.5) {
          // A tower of round floors with a garden on each.
          float tall = 0.8;
          float f = h.y / 0.16;
          float level = floor(f), in2 = fract(f);
          float half1 = (0.17 - 0.021 * level) * (0.8 + 0.35 * sqrt(max(1.0 - pow(in2 * 2.0 - 1.0, 2.0), 0.0)));
          float body = smoothstep(hpx, -hpx, abs(h.x) - half1) * step(-0.08, h.y) * smoothstep(tall + hpx, tall - hpx, h.y);
          float round1 = clamp(h.x / half1, -1.0, 1.0);
          vec3 wall = dye(vec3(0.88, 0.84, 0.72), 0.08) * shade * (0.62 + 0.38 * lit * sqrt(1.0 - round1 * round1 * 0.8));
          vec2 w = vec2(fract(asin(round1) * 2.2 + 0.5) - 0.5, (in2 - 0.42) * 1.3);
          float pane = smoothstep(0.3, 0.22, length(w * vec2(0.9, 1.0)));
          vec3 dark = mix(dye(vec3(0.2, 0.42, 0.48), 0.5) * shade, vec3(1.0, 0.7, 0.32) * (0.6 + 0.5 * uGlow), lamps * step(0.25, hash1(level + floor(asin(round1) * 2.2 + 0.5) * 3.0 + seed)));
          wall = mix(wall, dark, pane);
          float leaves = smoothstep(0.62, 0.86, in2 + 0.25 * noise(vec2(h.x * 40.0, level * 5.0 + seed)));
          wall = mix(wall, dye(vec3(0.26, 0.55, 0.24), 0.3) * shade * (0.6 + 0.6 * lit), leaves * woods);
          // A garden spills over each edge, and a small dome closes the top.
          col = mix(col, wall, body);
          a = max(a, body);
          float cap = smoothstep(hpx * 1.5, -hpx * 1.5, length((h - vec2(0.0, tall)) * vec2(1.0, 1.15)) - 0.105) * step(tall - 0.02, h.y);
          col = mix(col, dye(vec3(0.3, 0.62, 0.62), 0.5) * shade * (0.7 + 0.5 * lit) + vec3(1.0, 0.7, 0.3) * lamps * 0.4 * uGlow, cap);
          a = max(a, cap);
        } else {
          // A round house under a big leaf of solar cells.
          float body = smoothstep(hpx * 1.5, -hpx * 1.5, length(h * vec2(1.0, 1.35)) - 0.23) * step(-0.08, h.y);
          vec3 wall = dye(vec3(0.9, 0.82, 0.68), 0.08) * shade * (0.6 + 0.4 * lit);
          float pane = smoothstep(0.052, 0.044, length(vec2(abs(h.x) - 0.09, h.y - 0.05)));
          wall = mix(wall, mix(dye(vec3(0.2, 0.42, 0.48), 0.5) * shade, vec3(1.0, 0.7, 0.32) * (0.6 + 0.5 * uGlow), lamps), pane);
          col = mix(col, wall, body);
          a = max(a, body);
          vec2 l = rot(0.18 * (sunAt.x > 0.0 ? 1.0 : -1.0)) * (h - vec2(0.0, 0.2));
          float curve = 0.09 - l.x * l.x * 0.75;
          float leaf = smoothstep(0.42, 0.4, abs(l.x)) * smoothstep(hpx, -hpx, abs(l.y - curve) - 0.045 * sqrt(max(1.0 - l.x * l.x / 0.17, 0.0)));
          vec3 cell = dye(vec3(0.1, 0.24, 0.46), 0.6) * (0.35 + 0.65 * shade) * (0.8 + 0.6 * lit);
          cell = mix(cell, dye(vec3(0.72, 0.8, 0.78), 0.55) * shade, lineAt(fract(l.x * 14.0) - 0.5, 0.1) * 0.7);
          col = mix(col, cell, leaf);
          a = max(a, leaf);
        }
      }
      float millAt = homeAt > 0.0 ? homeAt - 0.62 : homeAt + 0.62;
      float mill = step(hash1(seed + 12.9), uHomes * 1.1) * smoothstep(0.45, 1.0, grown);
      if (q.y > 0.0 && mill > 0.01) {
        vec2 m = (q - vec2(millAt, 0.08)) / mill;
        float mpx = px / mill;
        float high = 0.78 + 0.25 * hash1(seed + 2.2);
        vec3 white = dye(vec3(0.9, 0.9, 0.84), 0.12) * shade * (0.75 + 0.25 * lit);
        float mast = smoothstep(mpx, -mpx, abs(m.x) - 0.016 + 0.006 * m.y) * smoothstep(high, high - 0.02, m.y);
        vec2 d = m - vec2(0.0, high);
        float r = length(d);
        if (r < 0.36) {
          float ang = atan(d.y, d.x) + uSkygardenTurn * (hash1(seed + 1.4) > 0.5 ? 1.0 : 2.0) + seed * 9.0;
          ang = mod(ang, 2.0943951) - 1.0471976;
          vec2 b = r * vec2(cos(ang), sin(ang));
          float wide = 0.03 * smoothstep(0.0, 0.07, b.x) * (1.0 - b.x / 0.4) + 0.004;
          mast = max(mast, smoothstep(mpx, -mpx, abs(b.y) - wide) * smoothstep(0.35, 0.33, b.x) * step(0.0, b.x));
          mast = max(mast, smoothstep(0.028 + mpx, 0.028 - mpx, r));
        }
        col = mix(col, white, mast);
        a = max(a, mast);
      }

      // Trees, one for each strip of ground. Some are in blossom.
      if (woods > 0.01 && q.y > -0.05 && q.y < 0.75) {
        float grid = 0.15;
        for (int k = -1; k <= 1; k++) {
          float id = floor(q.x / grid) + float(k);
          float r1 = hash1(id + seed * 13.0), r2 = hash1(id * 1.7 + seed * 5.0 + 4.0);
          float at = (id + 0.25 + 0.5 * r2) * grid;
          if (abs(at) > 0.88 || r1 > uGreenery * 1.25) continue;
          float clear = home > 0.0 ? 0.45 + 0.55 * smoothstep(0.12, 0.42, abs(at - homeAt)) : 1.0;
          float tall = (0.13 + 0.34 * r2 * r2 + 0.08 * r1) * clear * woods * (1.0 - 0.45 * at * at);
          float foot = 0.12 * sqrt(1.0 - at * at);
          float sway = 0.012 * sin(T * 0.8 + id * 1.3 + seed * 4.0) * smoothstep(0.0, 0.3, q.y);
          vec2 d = q - vec2(at + sway, foot + tall);
          float trunk = smoothstep(px, -px, abs(d.x) - 0.011) * step(d.y, 0.0) * step(foot - 0.03, q.y);
          col = mix(col, dye(vec3(0.3, 0.2, 0.13), 0.05) * shade, trunk);
          a = max(a, trunk);
          float size = (0.085 + 0.1 * hash1(id + seed + 9.0)) * (0.4 + 0.6 * woods) * (0.6 + 0.4 * clear);
          float rough = noise(q * 26.0 + seed * 9.0);
          float r = length(d * vec2(1.0, 1.15)) / size;
          float crown = smoothstep(1.0 + px / size, 1.0 - px / size, r + 0.35 * (rough - 0.5));
          float bloom1 = step(0.74, r1 * 0.5 + r2 * 0.5 + 0.18 * uLifeBloom);
          vec3 leaf = bloom1 > 0.5 ? dye(vec3(0.92, 0.55, 0.58), 0.85) : dye(mix(vec3(0.14, 0.44, 0.23), vec3(0.5, 0.7, 0.25), hash1(id * 2.3 + seed)), 0.25 + 0.15 * r2);
          leaf = mix(leaf, vec3(0.8, 0.42, 0.14), uLifeTired * 0.75);
          float light = 0.72 + 0.36 * clamp(dot(d / size, normalize(sunAt + vec2(0.001, 0.25))), -0.8, 1.0) + 0.3 * (rough - 0.5);
          col = mix(col, leaf * shade * light * 1.15, crown);
          a = max(a, crown);
        }
      }

      // The rock, with grass hanging over its edge and roots under it.
      float jag = noise(vec2(q.x * 4.0 + seed * 11.0, 2.0)) * 0.75 + noise(vec2(q.x * 11.0 + seed * 3.0, 7.0)) * 0.25;
      float bottom = -0.05 - 0.95 * pow(edge, 1.25) * (0.42 + 0.85 * jag);
      if (woods > 0.01 && q.y < 0.05 && abs(q.x) < 0.95) {
        float gx = q.x * 17.0 + 0.35 * sin(q.y * 7.0 + T * 0.5 + seed);
        float id = floor(gx);
        float long1 = (0.1 + 0.5 * hash1(id + seed * 21.0)) * woods * step(0.35, hash1(id + seed * 4.0));
        float d = abs(fract(gx) - 0.5) / 17.0;
        float vine = smoothstep(0.007 + px, 0.007 - px * 0.5, d - 0.006 * sin(q.y * 60.0 + id)) * smoothstep(bottom - long1, bottom - long1 + 0.05, q.y) * step(q.y, bottom + 0.12);
        col = mix(col, dye(vec3(0.24, 0.48, 0.22), 0.3) * shade * 0.75, vine);
        a = max(a, vine);
      }
      float rock = smoothstep(px, -px, q.y - ground) * smoothstep(-px * 2.0, px * 2.0, q.y - bottom) * step(abs(q.x), 1.0);
      if (rock > 0.001) {
        float deep = clamp((ground - q.y) / (ground - bottom + 0.001), 0.0, 1.0);
        float layers1 = noise(vec2(q.x * 3.0 + q.y * 2.0, q.y * 13.0) + seed * 5.0);
        float chunk = noise(vec2(q.x * 9.0 - q.y * 4.0, q.y * 5.0) + seed);
        vec3 stone = dye(mix(vec3(0.46, 0.36, 0.3), vec3(0.68, 0.56, 0.44), layers1), 0.06);
        stone *= shade * (0.35 + 0.65 * lit) * (1.05 - 0.6 * deep) * (0.72 + 0.5 * chunk);
        float hang = 0.07 + 0.1 * noise(vec2(q.x * 15.0 + seed * 3.0, 1.0)) * noise(vec2(q.x * 5.0, seed)) * 2.0;
        float turf = smoothstep(px * 1.5, -px * 1.5, ground - q.y - hang * green) * green;
        vec3 grass = dye(mix(vec3(0.27, 0.55, 0.2), vec3(0.56, 0.74, 0.27), noise(q * vec2(9.0, 20.0) + seed)), 0.32);
        grass = mix(grass, vec3(0.62, 0.45, 0.18), uLifeTired * 0.6);
        stone = mix(stone, grass * shade * (0.6 + 0.45 * lit) * (0.55 + 0.45 * smoothstep(hang * 1.1, 0.0, ground - q.y)), turf);
        col = mix(col, stone, rock);
        a = max(a, rock);
      }

      // A brook that falls off the edge and turns to mist.
      float fall = step(hash1(seed + 17.3), uWaterfalls * 1.15) * smoothstep(0.3, 0.7, grown);
      if (fall > 0.01) {
        float at = hash1(seed + 6.6) > 0.5 ? 0.62 : -0.62;
        float drop = 0.09 - q.y;
        if (drop > 0.0 && abs(q.x - at) < 0.3) {
          float wide = (0.045 + 0.03 * drop) * (0.6 + 0.6 * uWaterfalls);
          float d = abs(q.x - at - 0.01 * sin(q.y * 9.0 + T));
          float streak = noise(vec2((q.x - at) * 60.0, q.y * 3.5 + T * 2.2 + seed * 9.0));
          float water = smoothstep(wide, wide * 0.45, d + 0.02 * streak) * smoothstep(1.75, 0.35, drop) * (0.55 + 0.45 * streak);
          col = mix(col, dye(vec3(0.72, 0.88, 0.92), 0.5) * (0.35 + 0.65 * shade) * (0.75 + 0.25 * streak), water * fall);
          a = max(a, water * fall * 0.9);
        }
      }
      return vec4(col, a);
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      gP = p;
      float px = fwidth(p.y);

      // The hour: 0 night, 50 a golden evening, 100 a clear day.
      float hour = uDayHour;
      dusk = smoothstep(0.08, 0.5, hour);
      day = smoothstep(0.52, 0.95, hour);
      lamps = 1.0 - smoothstep(0.35, 0.72, hour);
      skyLow = mix(mix(vec3(0.13, 0.17, 0.34), vec3(0.93, 0.58, 0.34), dusk), vec3(0.66, 0.79, 0.68), day);
      vec3 mid = mix(mix(vec3(0.06, 0.09, 0.24), vec3(0.62, 0.38, 0.44), dusk), vec3(0.4, 0.67, 0.7), day);
      skyTop = mix(mix(vec3(0.02, 0.03, 0.11), vec3(0.17, 0.19, 0.4), dusk), vec3(0.16, 0.42, 0.56), day);
      skyLow = dye(skyLow, 0.62);
      mid = dye(mid, 0.72);
      skyTop = dye(skyTop, 0.82);
      shade = mix(mix(vec3(0.24, 0.29, 0.5), vec3(0.88, 0.64, 0.52), dusk), vec3(0.96, 1.0, 0.92), day);
      sunInk = mix(mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.66, 0.34), dusk), vec3(1.0, 0.92, 0.66), day);
      float side = mod(uLifeKind, 2.0) < 0.5 ? 1.0 : -1.0;
      sunAt = vec2(side * 0.27 * min(uAspect, 1.8), mix(0.27, mix(0.02, 0.3, day), dusk));

      float h = clamp(p.y + 0.42, 0.0, 1.0);
      vec3 col = mix(mix(skyLow, mid, smoothstep(0.0, 0.45, h)), skyTop, smoothstep(0.35, 1.0, h));
      float away = length(p - sunAt);
      col += sunInk * (exp(-away * 4.5) * 0.26 * (0.5 + uGlow) + smoothstep(0.066 + px, 0.066 - px, away) * mix(0.55, 0.35, day) * smoothstep(0.1, 0.4, hour));
      if (hour < 0.4) {
        // The moon.
        float disk = smoothstep(0.046 + px, 0.046 - px, away) * (1.0 - smoothstep(0.1, 0.4, hour));
        col = mix(col, vec3(0.84, 0.87, 0.92) * (0.84 + 0.2 * noise((p - sunAt) * 60.0)), disk);
      }
      if (dusk < 0.7) {
        vec2 g = p * 26.0;
        vec2 r = hash2(floor(g));
        float d = length(fract(g) - 0.2 - 0.6 * r);
        col += vec3(0.8, 0.85, 1.0) * smoothstep(0.07, 0.0, d) * step(0.6, r.x) * (1.0 - dusk / 0.7) * smoothstep(-0.1, 0.2, p.y) * (0.6 + 0.4 * sin(T * 0.5 + r.y * 40.0));
      }
      // High, thin clouds.
      vec2 c = vec2(p.x * 1.5 - uSkygardenRun * 0.25 + uLifeKind * 4.1, p.y * 5.0);
      float cloud = noise(c) * 0.55 + noise(c * 2.2 + 5.0) * 0.3 + noise(c * 4.7 + 9.0) * 0.15;
      cloud = smoothstep(0.5, 0.78, cloud) * smoothstep(-0.25, 0.1, p.y);
      col = mix(col, mix(skyLow, sunInk, 0.35) * mix(0.7, 0.95, day), cloud * 0.42 * uCloudSea);

      // Islands from far to near, with a bank of clouds behind, between and before them.
      float n = max(uIslands, 1.0);
      float fit = clamp(0.35 + 0.5 * uAspect, 0.5, 1.0); // smaller on a phone held upright, and more spread out
      float sea = -0.5 + 0.34 * uCloudSea;
      for (int i = 0; i < 8 + ${MAX_PLANTS}; i++) {
        float fi = float(i);
        vec4 young = vec4(0.0);
        if (fi >= n) {
          if (uLifeOn < 0.5) break;
          // Life cycle: the islands that rose where somebody clicked.
          int k = int(fi - ceil(n));
          if (k >= uLifePlantCount) break;
          young = uLifePlants[k];
          fi = 20.0 + floor(young.w * 50.0);
        }
        bool planted = young.z > 0.0;
        float near = planted ? 0.35 + 0.4 * young.w : (fi + 1.0) / n;
        if (n < 1.5 && !planted) near = 1.0;
        float r1 = hash1(fi * 1.31 + 2.7 + uLifeKind), r2 = hash1(fi * 2.77 + 9.2 + uLifeKind);
        float grown = uLifeOn < 0.5 ? 1.0 : planted ? young.z : max(lifePart(0.6 * (1.0 - near) + 0.3 * r1, 0.3 + 0.7 * r2), 0.2 * (0.6 + 0.4 * r1)); // the bare rocks are always there
        if (grown <= 0.001) continue;
        float size = uIslandSize * fit * mix(0.42, 1.0, near) * (0.85 + 0.3 * r2) * mix(0.45, 1.0, smoothstep(0.0, 0.6, grown));
        float span = uAspect * 1.2 + 0.7;
        float lane = fract(fi * 0.618034 + 0.27 + 0.13 * r1 + uLifeKind * 0.381 + uSkygardenRun * (0.35 + 0.65 * near) * 0.1);
        vec2 at = vec2((lane - 0.5) * span, (mix(0.2, -0.13, near) + (r2 - 0.5) * 0.24) * (2.0 - fit));
        if (n < 1.5 && !planted) at = vec2(0.06 * sin(uSkygardenRun * 0.3), -0.05);
        if (planted) at = young.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
        at.y += 0.012 * sin(T * 0.35 + fi * 2.1) - (planted ? 0.3 : 0.12) * (1.0 - smoothstep(0.0, 0.5, grown));
        vec2 d = p - at;
        if (abs(d.x) > size * 1.25 || d.y > size * 1.5 || d.y < -size * 1.9) continue;
        float there = planted || n < 1.5 ? 1.0 : smoothstep(0.0, 0.04, lane) * smoothstep(1.0, 0.96, lane);
        vec4 one = island(d / size, px / size, fi * 1.7 + 1.0 + uLifeKind * 3.0, grown);
        vec3 air = mix(skyLow, mid, smoothstep(-0.3, 0.3, p.y));
        one.rgb = mix(one.rgb, air, (1.0 - near) * 0.55);
        // The clouds below swallow the lowest rocks.
        one.a *= smoothstep(sea - 0.16, sea + 0.1, p.y) * there;
        col = mix(col, one.rgb, one.a);
      }

      if (uSkygardenShips > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float dir = i == 0 ? 1.0 : -1.0;
          float size = fit * (0.045 + 0.075 * uSkygardenShips) * (1.0 - 0.4 * fi);
          float along = fract(0.3 + fi * 0.42 + T * 0.0045 * (1.0 + 0.5 * fi));
          vec2 d = (p - vec2(dir * (along - 0.5) * (uAspect + 1.0), 0.27 - 0.3 * fi + 0.012 * sin(T * 0.4 + fi * 3.0))) / size;
          d.x *= dir;
          if (abs(d.x) > 1.7 || abs(d.y) > 1.2) continue;
          float s = px / size;
          vec3 ink = dye(vec3(0.94, 0.8, 0.5), 0.1 + 0.4 * fi) * shade;
          float hull = length(d / vec2(1.25, 0.42 * (1.0 - 0.18 * d.x)));
          float a = smoothstep(1.0 + s * 2.0, 1.0 - s * 2.0, hull);
          vec3 skin = ink * (0.72 + 0.4 * d.y / 0.42) * (1.0 - 0.25 * lineAt(fract(d.x * 2.4) - 0.5, 0.05));
          skin = mix(skin, dye(vec3(0.12, 0.26, 0.46), 0.6) * (0.4 + 0.6 * shade), smoothstep(0.1, 0.13, d.y) * 0.85 * step(0.12, fract(d.x * 5.0)));
          float fin = smoothstep(s, -s, abs(d.y) - 0.5 * (-0.75 - d.x)) * step(-1.5, d.x) * step(d.x, -0.75);
          float car = smoothstep(s, -s, max(abs(d.x) - 0.34 + 0.4 * (-0.45 - d.y), abs(d.y + 0.55) - 0.09));
          col = mix(col, ink * 0.8, fin);
          col = mix(col, skin, a);
          col = mix(col, mix(vec3(0.42, 0.28, 0.18) * shade, vec3(1.0, 0.72, 0.35), lamps * step(0.4, fract(d.x * 6.0))), car);
        }
      }

      // The sea of clouds, in three banks.
      if (uCloudSea > 0.001) {
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float x = p.x * (1.0 - 0.18 * fi) + uSkygardenRun * (0.08 + 0.09 * fi) + fi * 3.7 + uLifeKind * 2.3;
          float top = sea - 0.07 * fi + 0.075 * puffs(x * 2.6) + 0.04 * puffs(x * 6.1 + 2.0) + 0.018 * puffs(x * 13.0 + T * 0.02);
          float cover = smoothstep(-0.004 - px, 0.012 + px, top - p.y);
          float under = clamp((top - p.y) * 5.0, 0.0, 1.0);
          // Light on the round tops, blue shade in the folds, and more light on the side of the sun.
          float fold = noise(vec2(x * 5.0, p.y * 9.0 + fi * 3.0)) * 0.6 + noise(vec2(x * 13.0, p.y * 21.0)) * 0.4;
          vec3 bright = mix(mix(skyLow, sunInk, 0.45), vec3(0.93, 0.95, 0.94), 0.4 * day) * mix(0.8, 0.88, day);
          vec3 dim = mix(mid, skyTop, 0.25) * mix(0.75, 0.95, day);
          vec3 fluff = mix(bright, dim, clamp(0.72 * smoothstep(0.0, 0.8, under) + 0.55 * (fold - 0.5) * smoothstep(0.05, 0.4, under), 0.0, 1.0) * 0.85);
          fluff += sunInk * 0.16 * exp(-abs(p.x - sunAt.x) * 2.6) * (1.0 - under * 0.7);
          col = mix(col, fluff, cover * (0.8 + 0.05 * fi));
        }
      }

      if (uSkygardenBirds > 0.001) {
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float flock = step(5.5, fi);
          if (hash1(fi + 40.0) > uSkygardenBirds * 1.2) continue;
          float dir = flock > 0.5 ? -1.0 : 1.0;
          float along = fract(T * 0.009 * (1.0 + 0.3 * flock) + 0.55 * flock);
          float k = fi - 6.0 * flock;
          vec2 at = vec2(dir * (along - 0.5) * (uAspect + 0.8), 0.2 - 0.22 * flock + 0.05 * sin(along * 9.0));
          at += vec2(-dir * 0.032 * abs(k - 2.5), 0.022 * (k - 2.5)) * (1.0 + 0.4 * sin(T * 0.2 + fi));
          float flap = 0.75 * sin(T * 2.6 + fi * 1.9);
          col = mix(col, mix(vec3(0.95), vec3(0.16, 0.2, 0.26), 0.8) * (0.4 + 0.6 * shade), birdShape(p - at, 0.026 + 0.008 * hash1(fi), flap) * 0.9);
        }
      }
      if (uSkygardenSeeds > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 g = p * (6.0 + fi * 5.0) + vec2(-T * 0.09, -T * 0.03 + 0.3 * sin(T * 0.12 + p.x * 3.0)) * (1.0 + fi * 0.4);
          vec2 r = hash2(floor(g) + fi * 23.0);
          float d = length(fract(g) - 0.25 - 0.5 * r);
          float pulse = 0.6 + 0.4 * sin(T * (0.5 + r.x) + r.y * TAU);
          float seen = step(r.x, uSkygardenSeeds * 0.8);
          col += dye(vec3(1.0, 0.86, 0.5), 0.15) * seen * pulse * (smoothstep(0.045, 0.02, d) * 0.45 + exp(-d * d * 60.0) * 0.3);
        }
      }
      // Clicks: birds fly up and out of the picture.
      for (int k = 0; k < uTapCount; k++) {
        vec4 tap = uTaps[k];
        float age = tap.z;
        vec2 q = p - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05);
        if (age > 5.5) continue;
        for (int j = 0; j < 7; j++) {
          float r1 = hash1(float(j) + tap.x * 31.0), r2 = hash1(float(j) * 1.7 + tap.y * 23.0 + 4.0);
          vec2 at = vec2((r1 - 0.5) * 0.3, 0.07 + 0.07 * r2) * uTapSize * age + vec2((r2 - 0.5) * 0.05, 0.012 * sin(age * 2.0 + r1 * TAU));
          float size = 0.016 * sqrt(uTapSize) * (0.7 + 0.6 * r2) * smoothstep(0.0, 0.25, age);
          float bird = birdShape(q - at, max(size, 1e-4), 0.8 * sin(age * 7.0 + r1 * TAU));
          col = mix(col, vec3(0.98, 0.94, 0.84) * (0.45 + 0.55 * shade), bird * tap.w * smoothstep(5.5, 3.5, age));
        }
      }
      col += col * uBloom * 0.16;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(keepColor(col), 1.0);
    }
  `,
};
