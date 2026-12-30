import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL, MAX_PLANTS, PLANTS_GLSL } from '../../lifeCycle.js';

// Glowing jellyfish pulse slowly up through deep water. With Rising above 0 each one swims up and out of
// the picture, and another one, of another kind, comes up from below in its place.
// Looks from before Dec 2026 have Rising and Kinds at 0: those jellyfish all look alike and stay in the picture.

// After this many jellyfish in one place the counting starts over, before the numbers get too big for the graphics card.
const RUN_LAP = 4096;

export default {
  id: 'jelly',
  label: 'Jellyfish',
  // Counted up here and not in the shader: Rising can then change without the jellyfish jumping.
  fed: ['uJellyRun'],
  frame(u, step) {
    // Starting over at 0 gives a look without Rising the jellyfish it was saved with.
    u.uJellyRun.value = u.uSwimUp.value > 0 ? (u.uJellyRun.value + step * u.uSwimUp.value) % RUN_LAP : 0;
  },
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
    uniform float uSwimUp;
    uniform float uSwarmKinds;
    uniform float uJellyRun;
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

    // What this one looks like. The numbers here are the plain jellyfish; pickKind changes them.
    float kTall, kHems, kHemDeep, kRibs, kRings, kThreads, kFrills, kBox, kYolk;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    // Six kinds that live in the sea, and the plain one. want: how much it differs from the plain one.
    // Returns how long its tentacles are.
    float pickKind(float r, float want) {
      kTall = 1.0; kHems = 14.0; kHemDeep = 0.05; kRibs = 0.2; kRings = 0.55; kThreads = 6.0; kFrills = 1.0; kBox = 0.0; kYolk = 0.0;
      if (want < 0.001) return 1.0;
      float kind = floor(r * 7.0);
      float tall = 1.0, hems = 14.0, deep = 0.05, ribs = 0.2, rings = 0.55, threads = 6.0, frills = 1.0, box = 0.0, yolk = 0.0, reach = 1.0;
      if (kind < 0.5) { // moon jelly: a flat dish with four bright rings and a short fringe
        tall = 0.6; hems = 26.0; deep = 0.02; ribs = 0.08; rings = 1.0; threads = 11.0; frills = 0.6; reach = 0.3;
      } else if (kind < 1.5) { // sea nettle: stripes, and long lace arms
        tall = 0.92; hems = 20.0; ribs = 0.95; rings = 0.0; threads = 4.0; frills = 1.5; reach = 1.3;
      } else if (kind < 2.5) { // box jelly: tall and square, with a few long threads
        tall = 1.3; hems = 4.0; deep = 0.015; ribs = 0.05; rings = 0.15; threads = 2.0; frills = 0.0; box = 1.0; reach = 1.25;
      } else if (kind < 3.5) { // lion's mane: deep lobes and a thick mane
        tall = 0.66; hems = 8.0; deep = 0.12; ribs = 0.45; rings = 0.1; threads = 14.0; frills = 1.3; reach = 1.1;
      } else if (kind < 4.5) { // cauliflower jelly: a high dome on short thick arms
        tall = 1.12; hems = 10.0; deep = 0.08; ribs = 0.0; rings = 0.0; threads = 0.0; frills = 2.0; reach = 0.5;
      } else if (kind < 5.5) { // fried egg jelly: flat, with a bright yolk
        tall = 0.48; hems = 11.0; deep = 0.07; ribs = 0.25; rings = 0.0; threads = 8.0; frills = 1.2; yolk = 1.0; reach = 0.5;
      }
      kTall = mix(kTall, tall, want);
      kHems = floor(mix(kHems, hems, want) + 0.5);
      kHemDeep = mix(kHemDeep, deep, want);
      kRibs = mix(kRibs, ribs, want);
      kRings = mix(kRings, rings, want);
      kThreads = floor(mix(kThreads, threads, want) + 0.5);
      kFrills = mix(kFrills, frills, want);
      kBox = box * want;
      kYolk = yolk * want;
      return mix(1.0, reach, want);
    }

    // One jellyfish; q is measured in bell widths, with the edge of the bell at y = 0.
    vec4 jellyfish(vec2 q, float px, float seed, float beat, vec3 ink, vec3 ink2) {
      float squeeze = 0.5 + 0.5 * sin(beat);
      float half1 = 1.0 - 0.2 * squeeze * uSwimPulse;
      float tall = (0.86 + 0.2 * squeeze * uSwimPulse) * kTall;
      vec3 col = vec3(0.0);
      float solid = 0.0;
      if (q.y > -0.22 && q.y < 1.3 * max(kTall, 1.0)) {
        // The bell: a dome with a wavy hem.
        float hem = -0.07 - kHemDeep * cos(q.x / half1 * kHems);
        vec2 e = vec2(q.x / half1, max(q.y, 0.0) / tall);
        float r = length(e);
        if (kBox > 0.0) { vec2 b = e * e; r = mix(r, sqrt(sqrt(b.x * b.x + b.y * b.y)), kBox); }
        float edge = px * 1.5 + 0.004;
        float inside = smoothstep(1.0 + edge, 1.0 - edge, r) * smoothstep(hem - 0.02, hem + 0.02, q.y);
        float hemLine = exp(-abs(q.y - hem) * 26.0) * smoothstep(1.02, 0.95, abs(q.x) / half1);
        col += ink2 * hemLine * 0.75;
        if (inside > 0.0) {
          float rim = pow(clamp(r, 0.0, 1.0), 5.0);
          float across = q.x / (half1 * sqrt(max(1.0 - e.y * e.y, 0.02)));
          float ribs = pow(abs(sin(asin(clamp(across, -1.0, 1.0)) * 8.0)), 6.0);
          col += ink * inside * (0.16 + 0.75 * rim + kRibs * ribs * (1.0 - e.y) + 0.25 * e.y);
          // Four rings shine through the dome.
          if (kRings > 0.001) for (int k = 0; k < 3; k++) {
            vec2 c = q - vec2((float(k) - 1.0) * 0.36 * half1, 0.42 + 0.1 * (1.0 - abs(float(k) - 1.0)));
            c.x *= 1.0 + 0.5 * abs(float(k) - 1.0);
            col += ink2 * exp(-pow((length(c) - 0.13) * 17.0, 2.0)) * kRings * inside;
          }
          if (kYolk > 0.0) {
            vec2 c = (q - vec2(0.0, 0.3 * tall)) / vec2(half1, 0.62 * tall);
            col = mix(col, ink2 * (0.75 + 0.5 * c.y) + 0.12, smoothstep(0.62, 0.45, length(c)) * inside * kYolk * 0.85);
          }
          col += vec3(0.8, 0.9, 1.0) * inside * exp(-dot(e - vec2(-0.42, 0.62), e - vec2(-0.42, 0.62)) * 26.0) * 0.35;
          if (uJellyDots > 0.001) {
            vec2 d = vec2((fract(q.x / half1 * 5.5) - 0.5) / 5.5, q.y - hem - 0.06);
            col += (ink2 + 0.5) * exp(-dot(d, d) * 1500.0) * uJellyDots * 1.3 * inside;
          }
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
        float slice = x / narrow * kThreads;
        if (kThreads > 0.5 && abs(slice) < kThreads + 0.6) {
          float id = clamp(floor(slice), -kThreads, kThreads - 1.0);
          float r1 = hash1(id + seed * 3.0);
          float wave = 0.2 * sin(below * (3.0 + 2.0 * r1) - beat + r1 * TAU) * min(below * 2.0, 1.0);
          float d = abs(slice - id - 0.5 - wave) * narrow / kThreads;
          float fade = smoothstep(0.55 + 0.45 * r1, 0.0, len) * smoothstep(0.0, 0.06, below);
          float thread = exp(-d * 85.0) + 0.25 * exp(-d * 18.0) * uGlow;
          col += ink * thread * fade * 0.7;
          if (uJellyDots > 0.001) {
            float bead = pow(0.5 + 0.5 * sin(below * 24.0 + r1 * 40.0 + beat), 8.0);
            col += (ink2 + 0.4) * bead * exp(-d * 60.0) * fade * uJellyDots * 1.4;
          }
        }
        // Frilly arms in the middle.
        float frills = uFrills * kFrills;
        // No arm reaches further out than this, or further down than wide = 0.
        if (frills > 0.001 && len < 0.741 && abs(q.x - sway * 0.8) < 0.34 + (0.05 + 0.12 * frills) * 1.35) {
          for (int k = 0; k < 3; k++) {
            float fk = float(k) - 1.0;
            float mid = fk * 0.24 * (1.0 - len * 0.5) + 0.1 * sin(below * 2.3 - beat * 0.8 + fk * 2.0 + seed) * min(below, 1.0);
            float wide = (0.05 + 0.12 * frills) * (1.0 - len * 1.35) * (1.0 + 0.35 * sin(below * 19.0 + fk * 2.0 - beat));
            float d = abs(q.x - sway * 0.8 - mid);
            if (d >= wide) continue;
            float arm = smoothstep(wide, wide * 0.35, d);
            float lace = 0.55 + 0.45 * sin(below * 33.0 + d * 60.0 + fk);
            col += mix(ink, ink2, 0.6) * arm * lace * 0.5 * min(frills, 1.4);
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
      float scared = 0.0; // how far clicks can send one
      for (int k = 0; k < uTapCount; k++) scared += 0.16 * uTaps[k].w * uTapSize;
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
        // Rising: where it is on its way up, and how many went before it in this place.
        float way = fract(fi * 0.618034 + 0.31) + uJellyRun;
        float turn = floor(way);
        way -= turn;
        float kindOf = uLifeKind + turn * 7.0;
        float on = smoothstep(0.0, 0.06, uSwimUp);
        float x = (fract(fi * 0.754877 + 0.42 + uLifeKind * 0.381) - 0.5) * min(uAspect, 2.4) * 0.92 + uCurrent * 0.07 * sin(T * 0.12 + fi * 1.9);
        if (uSwimUp > 0.0) x = mix(x, (fract(fi * 0.754877 + 0.42 + kindOf * 0.381) - 0.5) * min(uAspect, 2.4) * 0.92 + (0.02 + uCurrent * 0.07) * sin(way * 9.0 + fi * 1.9), on);
        if (young.z > 0.0) x = young.x / max(uZoom, 0.1) - uPanX * 0.05 + 0.05 * sin(T * 0.11 + fi);
        // Too far to the side, however big this one is and wherever a click sends it: done, before the work starts.
        float most = uBellSize * mix(0.42, 1.0, near) * mix(1.0, 1.45, uSwarmKinds);
        if (abs(p.x - x) > most * 3.4 + scared) continue;
        // Life cycle: big ones hatch first. Old ones shrink, go pale and sink.
        float part = uLifeOn < 0.5 ? 1.0 : young.z > 0.0 ? young.z : lifePart(1.0 - near, 0.2 + 0.8 * hash1(fi + uLifeSeed));
        if (uLifeOn > 0.5 && young.z <= 0.0 && near > 0.6) part = max(part, 0.05); // eggs wait at the bottom
        if (part <= 0.001) continue;
        float r1 = hash1(fi + 1.7 + kindOf), r2 = hash1(fi * 2.3 + 5.1 + kindOf);
        float reach = pickKind(hash1(fi * 3.1 + 9.4 + kindOf), uSwarmKinds);
        gLong = uTentacleLength * reach * mix(0.15, 1.0, part * part) + 0.001;
        float size = uBellSize * mix(0.42, 1.0, near) * mix(0.16, 1.0, part);
        size *= mix(1.0, 0.6 + 0.85 * hash1(fi * 1.3 + 2.9 + kindOf), uSwarmKinds);
        float beat = T * (0.9 + 0.35 * r2) + fi * 2.1;
        // They rise and sink slowly and never leave the picture. Every push lifts them a little.
        float y = 0.1 + 0.36 * sin(T * 0.035 * (0.8 + 0.5 * r1) + 0.4 + fi * 2.4 + uLifeKind * 1.7) - 0.09 * size * sin(beat + 0.9) * uSwimPulse;
        float shown = 1.0;
        if (uSwimUp > 0.0) {
          // Some are quick at first and others at the end, so they overtake each other. Young ones are small.
          float f = way + 0.13 * (r1 - 0.5) * sin(way * TAU);
          float low = min(-0.5, -0.5 / max(uZoom, 0.1) - uPanY * 0.05), high = max(0.5, 0.5 / max(uZoom, 0.1) - uPanY * 0.05);
          float rise = mix(low - 1.4 * size * max(kTall, 1.0), high + size * (0.2 + 0.9 * gLong), f);
          y = mix(y, rise - 0.09 * size * sin(beat + 0.9) * uSwimPulse, on);
          shown = mix(1.0, smoothstep(0.0, 0.03, way) * smoothstep(1.0, 0.97, way), on);
          size *= mix(1.0, mix(0.62, 1.0, smoothstep(0.05, 0.5, f)), on);
        }
        if (uLifeOn > 0.5 && young.z > 0.0) {
          shown = 1.0;
          y = young.y / max(uZoom, 0.1) - uPanY * 0.05 + 0.07 * sin(T * 0.07 + fi * 2.0) - 0.09 * size * sin(beat + 0.9) * uSwimPulse;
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
        if (shown <= 0.0 || abs(d.x) > size * 3.4 || d.y > size * 3.4 || -d.y > size * max(3.4, 1.3 * gLong + 1.3)) continue;
        float lean = 0.22 * uCurrent * sin(T * 0.12 + fi * 1.9 + 1.4);
        d = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * d;
        float hue = colorLook(r2, d, T * 0.05, r2 * 0.8 + T * 0.006);
        vec4 one = jellyfish(d / size, px / size, fi, beat, namedPalette(hue, uPalette), namedPalette(hue + 0.22, uPalette));
        float dim = mix(0.3, 1.0, near) * (0.6 + 0.4 * uGlow) * smoothstep(0.0, 0.25, part) * shown;
        if (part < 0.5) one.rgb += (namedPalette(hue, uPalette) + 0.3) * exp(-dot(d, d) / (size * size) * 1.5) * (1.0 - 2.0 * part); // still an egg
        col = col * (1.0 - one.a * 0.75 * shown) + one.rgb * dim;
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
