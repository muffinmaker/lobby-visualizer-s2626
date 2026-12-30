import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { SOLARPUNK_GLSL } from '../solarpunk.js';

// Solarpunk: a garden town seen from the air. Every plot has a job: beds, orchards, corn, ponds, sun panels
// and round homes with green roofs. Lights travel along the paths between them.

export default {
  id: 'gardentown',
  label: 'Garden Town',
  fed: ['uGardentownRun'],
  frame(u, step) {
    u.uGardentownRun.value += step * u.uTownFlight.value;
  },
  uniforms: {
    uGardentownBlossom: {
      ...pct(0, 0, 1), label: 'Blossom',
      help: 'Flowers in the meadows and trees in blossom. 0 = only green.',
    },
    uGardentownClouds: {
      ...pct(0, 0, 1), label: 'Clouds',
      help: 'Thin clouds pass between you and the town, with their shadows on the ground. 0 = clear.',
    },
    uGardentownBalloons: {
      ...pct(0, 0, 1), label: 'Balloons',
      help: 'Hot-air balloons that float over the roofs, seen from above. 0 = none, higher = bigger.',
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
    uniform float uTownPlan;
    uniform float uPlotSize;
    uniform float uRoofs;
    uniform float uSunPanels;
    uniform float uWaterways;
    uniform float uPathLights;
    uniform float uDayHour;
    uniform float uNatural;
    uniform float uSurfShine;
    uniform float uGardentownRun;
    uniform float uGardentownBlossom;
    uniform float uGardentownClouds;
    uniform float uGardentownBalloons;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${SOLARPUNK_GLSL}

    varying vec2 vUv;

    float around; // plots once round the round town; 0 in the open country
    vec2 cellHash(vec2 c) {
      if (around > 0.5) c.y = mod(c.y, around);
      return hash2(c + uLifeKind * 3.7);
    }

    // Broad soft swell with small ripples on it.
    float calmWater(vec2 c) {
      c = rot(0.6) * c;
      c += 0.3 * sin(c.yx * 2.1 + T * vec2(0.17, 0.13));
      return 0.5 + 0.22 * sin(c.x * 3.1 + T * 0.2) * sin(c.y * 2.3 - T * 0.16) + 0.28 * (noise(c * vec2(4.0, 9.0) + T * 0.12) - 0.5);
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      gP = p;
      float px = fwidth(p.y);
      float hour = uDayHour;
      float dusk = smoothstep(0.08, 0.5, hour), day = smoothstep(0.52, 0.95, hour);
      float lamps = 1.0 - smoothstep(0.35, 0.72, hour);
      vec3 shade = mix(mix(vec3(0.17, 0.23, 0.42), vec3(0.82, 0.62, 0.5), dusk), vec3(0.96, 0.98, 0.88), day);
      vec3 lampInk = vec3(1.0, 0.72, 0.34);

      // The plan of the town: open country that slides by, or rings around a square.
      float away = max(length(p), 1e-4);
      vec2 w;
      float pw; // one pixel, in plots
      if (uTownPlan < 0.5) {
        around = 0.0;
        w = p / uPlotSize + vec2(uGardentownRun * 0.45, uGardentownRun * 0.27);
        pw = px / uPlotSize;
      } else {
        around = floor(1.35 / uPlotSize) * 2.0 + 6.0;
        w = vec2(log(away), atan(p.y, p.x)) * around / TAU + vec2(-uGardentownRun * 0.35, 0.0);
        pw = px / away * around / TAU;
      }
      // Far in the middle of the rings the plots get smaller than a pixel.
      float blur = smoothstep(0.05, 0.2, pw);

      // Which plot is this, and how far is its edge?
      vec2 n = floor(w), f = w - n;
      vec2 cell = vec2(0.0), to = vec2(8.0);
      float best = 64.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = g + 0.18 + 0.64 * cellHash(n + g) - f;
        float d = dot(o, o);
        if (d < best) { best = d; cell = g; to = o; }
      }
      float edge = 8.0;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
        vec2 g = cell + vec2(float(i), float(j));
        vec2 o = g + 0.18 + 0.64 * cellHash(n + g) - f;
        vec2 apart = o - to;
        if (dot(apart, apart) > 1e-4) {
          // Smooth where two edges meet, so the plots have round corners.
          float d = dot(0.5 * (to + o), normalize(apart));
          float k = clamp(0.5 + 0.5 * (edge - d) / 0.09, 0.0, 1.0);
          edge = mix(edge, d, k) - 0.09 * k * (1.0 - k);
        }
      }
      vec2 id = n + cell;
      if (around > 0.5) id.y = mod(id.y, around);
      vec2 rel = -to;
      vec2 h = hash2(id + uLifeKind * 3.7 + 11.0), h2 = hash2(id * 1.3 + uLifeKind * 2.1 + 37.0);
      float mid = length(rel);
      vec2 sun = normalize(vec2(-0.62, 0.55));
      float longShade = mix(0.13, 0.055, day);

      // A canal with bends. The paths cross it as bridges.
      float bends = around > 0.5 ? 1.1 * sin(w.y * TAU * 2.0 / around) + 0.35 * sin(w.y * TAU * 5.0 / around) : 1.2 * sin(w.y * 0.55) + 0.3 * sin(w.y * 1.37);
      float canal = abs(mod(w.x + bends + uLifeKind * 1.7, 7.0) - 3.5) * 0.82 - 0.08 - 0.42 * uWaterways;
      float bank = uWaterways > 0.001 ? canal : 9.0;

      // Grain and waves: inside a plot, so the rings of the round town close without a seam.
      vec2 soil = around > 0.5 ? rel + id * 5.3 : w;

      // Meadow under everything.
      float grain = noise(soil * 23.0), wide = noise(soil * 3.1 + 7.0);
      vec3 meadow = dye(mix(vec3(0.17, 0.36, 0.18), vec3(0.37, 0.5, 0.23), 0.55 * wide + 0.45 * grain), 0.3 + 0.12 * wide);
      if (uGardentownBlossom > 0.001) {
        vec2 g = rot(0.5) * soil * 24.0;
        vec2 r = hash2(floor(g));
        float dot1 = smoothstep(0.17, 0.09, length(fract(g) - 0.18 - 0.64 * hash2(floor(g) + 5.0))) * step(r.x, uGardentownBlossom * (0.25 + 0.7 * wide));
        meadow = mix(meadow, dye(r.y < 0.5 ? vec3(0.95, 0.66, 0.7) : vec3(0.97, 0.86, 0.5), 0.8 + 0.3 * r.y), dot1 * (1.0 - blur));
      }
      vec3 col = meadow;
      float lampLight = 0.0;

      float road = 0.038;
      float in1 = min(edge - road, bank - 0.05);
      // Life cycle: a plot starts as a meadow and is laid out from its middle.
      float made = lifePart(h2.x, 0.15 + 0.85 * h2.y);
      float laid = made * smoothstep(-pw, pw, in1 - 0.035) * smoothstep(0.0, 0.06, made * 0.95 - mid);
      float hedge = made * smoothstep(-pw, pw, in1) * (1.0 - smoothstep(0.035 - pw, 0.035 + pw, in1));
      col = mix(col, dye(vec3(0.13, 0.33, 0.17), 0.24) * (0.75 + 0.5 * grain), hedge);

      float a = h.x * TAU;
      vec2 q = rot(a) * rel;
      if (laid > 0.001) {
        vec3 ink = meadow;
        float what = h.y;
        float roofs = uRoofs * 0.55, panels = roofs + uSunPanels * 0.4;
        if (what < roofs) {
          // A round home with a green roof and a light well, and a smaller one next to it.
          ink = meadow * 1.05;
          float path = smoothstep(0.03 + pw, 0.03 - pw, abs(q.y)) * step(0.0, q.x);
          ink = mix(ink, dye(vec3(0.78, 0.68, 0.5), 0.1), path * 0.8);
          for (int i = 0; i < 2; i++) {
            float fi = float(i);
            vec2 c = q - (i == 0 ? vec2(0.0) : vec2(-0.24, 0.2));
            float size = (0.25 - 0.12 * fi) * (0.85 + 0.3 * h2.x) * mix(0.3, 1.0, made);
            float r = length(c) / size;
            float shadow = smoothstep(1.12, 0.92, length(c + rot(a) * sun * longShade * (1.2 - 0.5 * fi)) / size);
            ink = mix(ink, ink * vec3(0.42, 0.48, 0.6), shadow * step(1.0, r));
            float s = pw / size;
            vec2 way = normalize(rot(-a) * c + 1e-5);
            float lit = 0.8 + 0.26 * dot(way, sun) * smoothstep(0.15, 1.0, r);
            float spin = atan(c.y, c.x) / TAU;
            float swirl = fract(spin * 5.0 + r * 0.9 + h2.y);
            vec3 roof = dye(mix(vec3(0.3, 0.55, 0.26), vec3(0.6, 0.7, 0.32), step(0.5, swirl) * 0.8 + 0.2 * grain), 0.34);
            roof = mix(roof, dye(vec3(0.12, 0.27, 0.5), 0.6), step(0.72, swirl) * step(0.42, r) * step(r, 0.82));
            roof = mix(roof, dye(vec3(0.92, 0.86, 0.72), 0.08), smoothstep(0.84 - s, 0.84 + s, r));
            roof *= lit;
            float well = smoothstep(0.3 + s, 0.3 - s, r);
            roof = mix(roof, mix(dye(vec3(0.45, 0.72, 0.74), 0.5), lampInk * 1.6, lamps), well);
            float on = smoothstep(1.0 + s, 1.0 - s, r);
            ink = mix(ink, roof, on);
            lampLight += lamps * (well * on * 0.9 + 0.32 * exp(-max(r - 0.9, 0.0) * 5.0) * (1.0 - on * 0.8)) * step(0.15, h2.y);
          }
        } else if (what < panels) {
          // Rows of sun panels. A gleam runs over them when the sun moves on.
          vec2 g = q / vec2(0.2, 0.115);
          vec2 c = fract(g) - 0.5;
          float s = pw / 0.115;
          float on = smoothstep(0.43 + s * 0.6, 0.43 - s * 0.6, abs(c.x)) * smoothstep(0.36 + s, 0.36 - s, abs(c.y));
          vec3 cellInk = dye(mix(vec3(0.07, 0.2, 0.44), vec3(0.12, 0.34, 0.56), c.y + 0.5), 0.6 + 0.06 * h2.y);
          float bars = max(lineAt(fract(c.x * 4.0) - 0.5, 0.09), lineAt(c.y, 0.04)) * (1.0 - smoothstep(0.02, 0.06, pw));
          cellInk = mix(cellInk, vec3(0.62, 0.74, 0.8), bars * 0.55);
          float gleam = pow(0.5 + 0.5 * sin(dot(rel, sun) * 2.6 - T * 0.22 + h2.x * TAU), 14.0);
          cellInk += dye(vec3(1.0, 0.88, 0.62), 0.12) * gleam * 0.36 * uSurfShine;
          ink = mix(meadow * (0.62 + 0.3 * smoothstep(0.4, 0.5, abs(c.y))), cellInk, on);
        } else {
          float rest = (what - panels) / max(1.0 - panels, 0.001);
          if (rest < 0.26) {
            // Beds that follow the shape of the plot, each with its own crop.
            float row = in1 * 15.0 + 0.25 * noise(soil * 6.0);
            float bed = floor(row), bf = fract(row);
            float crop = hash1(bed * 3.7 + h.x * 50.0);
            vec3 plant = crop < 0.45 ? mix(vec3(0.24, 0.5, 0.2), vec3(0.55, 0.7, 0.25), crop * 2.0) : crop < 0.65 ? vec3(0.88, 0.5, 0.42) : crop < 0.82 ? vec3(0.9, 0.74, 0.32) : vec3(0.58, 0.42, 0.66);
            ink = dye(vec3(0.4, 0.29, 0.19), 0.04);
            ink = mix(ink, dye(plant, 0.2 + 0.7 * crop) * (0.7 + 0.6 * noise(soil * 41.0)), smoothstep(0.5, 0.36, abs(bf - 0.5)));
          } else if (rest < 0.5) {
            // An orchard, tree by tree, each with its shadow.
            vec2 g = q / 0.155;
            ink = meadow * 1.08;
            vec2 gid = floor(g);
            vec2 r = hash2(gid + h * 40.0);
            vec2 c = fract(g) - 0.5 - 0.12 * (r - 0.5);
            float size = (0.3 + 0.1 * r.x) * mix(0.2, 1.0, made);
            float shadow = smoothstep(1.1, 0.8, length(c + rot(a) * sun * longShade * 3.2) / size);
            ink *= 1.0 - 0.45 * shadow;
            float d = length(c) / size + 0.3 * (noise(soil * 60.0) - 0.5);
            float bloom1 = step(r.y, uGardentownBlossom * 0.8);
            vec3 leaf = bloom1 > 0.5 ? dye(vec3(0.94, 0.66, 0.7), 0.85) : dye(mix(vec3(0.14, 0.4, 0.19), vec3(0.36, 0.58, 0.22), r.x), 0.28);
            leaf *= 0.85 + 0.5 * dot(rot(-a) * c / size, sun);
            ink = mix(ink, leaf, smoothstep(1.0 + pw * 14.0, 1.0 - pw * 14.0, d));
          } else if (rest < 0.76) {
            // Corn. The wind draws waves in it.
            float rows = 0.5 + 0.5 * sin((q.x + 0.06 * sin(q.y * 7.0 + h.x * 9.0)) * 95.0);
            float wind = noise(vec2(soil.x * 2.2 - T * 0.3, soil.y * 2.2 + T * 0.12));
            ink = dye(mix(vec3(0.64, 0.46, 0.18), vec3(0.86, 0.68, 0.32), 0.65 * wind + 0.35 * rows * (1.0 - blur)), 0.12 + 0.08 * wind);
          } else {
            // A pond with lily pads.
            float shore = smoothstep(0.09, 0.09 + pw + 0.012, in1 - 0.02 * sin(atan(q.y, q.x) * 5.0 + h.x * 9.0));
            float wave = calmWater(soil * 3.4);
            vec3 water = dye(mix(vec3(0.09, 0.36, 0.45), vec3(0.27, 0.58, 0.6), wave), 0.52);
            water += vec3(0.5, 0.55, 0.5) * pow(wave, 6.0) * uSurfShine;
            vec2 g = q * 8.0;
            vec2 r = hash2(floor(g) + h * 30.0);
            vec2 c = fract(g) - 0.32 - 0.36 * r;
            float pad = smoothstep(0.27 + pw * 8.0, 0.27 - pw * 8.0, length(c)) * step(0.55, r.x) * step(0.35, abs(atan(c.y, c.x) + 1.0 - 2.0 * r.y));
            water = mix(water, dye(vec3(0.3, 0.56, 0.26), 0.32), pad);
            water = mix(water, dye(vec3(0.95, 0.72, 0.76), 0.86), smoothstep(0.1, 0.06, length(c)) * step(0.8, r.x));
            ink = mix(dye(vec3(0.68, 0.6, 0.42), 0.1), water, shore);
          }
        }
        ink = mix(ink, ink * vec3(1.25, 0.85, 0.55), uLifeTired * 0.55);
        col = mix(col, ink, laid);
      }

      if (uWaterways > 0.001) {
        float wave = calmWater(vec2(soil.x * 3.0 + bends * 2.5, soil.y * 2.2 - T * 0.12));
        vec3 water = dye(mix(vec3(0.1, 0.38, 0.5), vec3(0.3, 0.64, 0.68), wave * 0.8 + 0.2 * smoothstep(-0.3, 0.0, canal)), 0.55);
        water += vec3(0.5, 0.55, 0.5) * pow(wave, 6.0) * uSurfShine;
        col = mix(col, dye(vec3(0.7, 0.62, 0.44), 0.1), smoothstep(0.045 + pw, 0.045 - pw, canal) * 0.85);
        col = mix(col, water, smoothstep(pw, -pw, canal));
      }

      // The paths, and what travels on them: one way along this plot, the other way along the next.
      float paved = smoothstep(road * 0.62 + pw, road * 0.62 - pw, edge) * (0.15 + 0.85 * lifePart(0.1 + 0.4 * h2.x, 0.6 + 0.4 * h2.x));
      col = mix(col, dye(vec3(0.72, 0.6, 0.43), 0.1) * (0.86 + 0.2 * grain), paved);
      if (uPathLights > 0.001) {
        float count = 3.0 + floor(uPathLights * 5.0 + h2.y);
        float g = atan(rel.y, rel.x) / TAU * count - T * 0.055 * (0.7 + 0.6 * h.x) * count * 0.4;
        float along = (fract(g) - 0.5) / count * TAU * mid;
        float across = edge - road * 0.3;
        float dot1 = exp(-(along * along * 900.0 + across * across * 3500.0));
        float halo = exp(-(along * along * 70.0 + across * across * 160.0));
        lampLight += (dot1 * 1.1 + halo * 0.35) * uPathLights * made * (0.35 + 0.65 * lamps);
      }

      // The middle of the round town: a square with a sun on its floor.
      if (around > 0.5) {
        float R = 0.075;
        float r = away / R;
        vec3 floor1 = dye(vec3(0.84, 0.74, 0.54), 0.1);
        float star = 0.5 + 0.5 * cos(atan(p.y, p.x) * 12.0 + uGardentownRun * 0.5);
        floor1 = mix(floor1, dye(vec3(0.93, 0.64, 0.24), 0.05), smoothstep(0.02, -0.02, r - 0.55 - 0.33 * star));
        floor1 = mix(floor1, dye(vec3(0.32, 0.66, 0.7), 0.52) + 0.2 * lamps * lampInk, smoothstep(0.33, 0.29, r));
        floor1 = mix(floor1, dye(vec3(0.16, 0.36, 0.18), 0.25), smoothstep(0.88, 0.92, r));
        float on = smoothstep(1.0 + px / R, 1.0 - px / R, r);
        col = mix(col, floor1, on);
        lampLight = mix(lampLight, 0.25 * lamps, on);
      }

      vec3 lightInk = dye(lampInk, 0.08);
      if (uGardentownClouds > 0.001) {
        vec2 c = p * 1.7 + vec2(T * 0.018, T * 0.007) + uLifeKind * 5.1;
        vec2 under = c + vec2(0.24, -0.2);
        float dark = smoothstep(0.42, 0.72, noise(under) * 0.62 + noise(under * 2.3 + 4.0) * 0.38);
        shade *= 1.0 - 0.36 * dark * uGardentownClouds;
      }
      col = col * shade + lightInk * lampLight * uGlow * (0.55 + 0.45 * lamps);

      // Clicks: a wave of light that wakes up the lamps, plot by plot.
      for (int k = 0; k < uTapCount; k++) {
        vec4 tap = uTaps[k];
        float far1 = length(p - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05));
        float ring = far1 - tap.z * 0.22 + 0.06 * h.y;
        float wave = exp(-ring * ring * (ring > 0.0 ? 420.0 : 45.0)) * tap.w * sqrt(uTapSize) * smoothstep(4.5, 1.2, tap.z);
        col += (lightInk * (0.16 + 0.9 * paved + 0.4 * hedge) + col * 0.35) * wave;
      }

      if (uGardentownBalloons > 0.001) {
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float size = (0.028 + 0.05 * uGardentownBalloons) * (0.75 + 0.5 * hash1(fi + 3.0));
          float along = fract(hash1(fi + 8.0) + T * 0.0035 * (1.0 + 0.4 * hash1(fi + 1.0)));
          vec2 at = vec2((along - 0.5) * (uAspect + 0.5), -0.33 + 0.22 * fi + 0.035 * sin(T * 0.09 + fi * 2.0));
          vec2 d = p - at;
          col *= 1.0 - 0.38 * smoothstep(1.15, 0.8, length(d + sun * size * 1.5) / size);
          float r = length(d) / size;
          if (r > 1.1) continue;
          float s = px / size;
          float part = floor((atan(d.y, d.x) / TAU + T * 0.004) * 10.0);
          vec3 silk = dye(mod(part, 2.0) < 0.5 ? vec3(0.94, 0.62, 0.3) : vec3(0.95, 0.86, 0.66), 0.1 + 0.2 * fi + 0.4 * mod(part, 2.0));
          silk = mix(silk, dye(vec3(0.16, 0.44, 0.48), 0.5), smoothstep(0.24, 0.2, r));
          silk *= shade * (0.78 + 0.32 * dot(d / size, sun) + 0.12 * (1.0 - r)) + lamps * vec3(0.35, 0.22, 0.1);
          col = mix(col, silk, smoothstep(1.0 + s, 1.0 - s, r));
        }
      }
      if (uGardentownClouds > 0.001) {
        vec2 c = p * 1.7 + vec2(T * 0.018, T * 0.007) + uLifeKind * 5.1;
        float puff = noise(c) * 0.62 + noise(c * 2.3 + 4.0) * 0.28 + noise(c * 6.1 + 9.0) * 0.1;
        col = mix(col, dye(vec3(0.82, 0.86, 0.84), 0.55) * shade, smoothstep(0.5, 0.86, puff) * 0.72 * uGardentownClouds);
      }

      col += col * uBloom * 0.16;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(keepColor(col), 1.0);
    }
  `,
};
