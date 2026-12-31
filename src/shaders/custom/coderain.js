import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { MAX_TAPS, TAPS_GLSL } from '../../taps.js';
import { FLAT_VERTEX, LOOK_UNIFORMS } from '../common.js';

const PICTURES = 5; // in dream() below

// Columns of made-up letters that light up from the top down, like the computer screens in old films.
export default {
  id: 'coderain',
  label: 'Code Rain',
  // Which picture the letters are at (whole part), and how far (the rest). At Speed 20 one takes about a minute.
  fed: ['uCoderainStory'],
  frame(u, step) {
    // The first one lights up soon: a look in a show lasts only half a minute.
    u.uCoderainStory.value = u.uCoderainDream.value > 0 ? ((u.uCoderainStory.value || 0.08) + step / 4.8) % (PICTURES * 100) : 0;
  },
  uniforms: {
    uCoderainDream: {
      ...pct(0, 0, 1), label: 'Pictures in the code',
      help: 'Letter by letter a picture lights up in the rain: a planet, a tree, mountains, a sailing boat, a balloon. It stays a while, rains away, and the next one comes, about one a minute. Higher = clearer. 0 = only rain.',
    },
    uCoderainWave: {
      ...pct(0, 0, 1), label: 'Sway',
      help: 'The columns bend from side to side like a curtain in the wind. 0 = straight down.',
    },
    uCoderainSparks: {
      ...pct(0, 0, 1), label: 'Stray letters',
      help: 'Single letters light up and fade between the streams. Higher = more of them. 0 = none.',
    },
    uCoderainRows: {
      ...pct(0, 0, 1), label: 'Scan line',
      help: 'A soft bright line wanders down the screen and lights every letter it passes. 0 = none.',
    },
    uCoderainColumns: {
      ...pct(0, 0, 1), label: 'Color by column',
      help: 'Gives every column its own color from the palette. 0 = all the same color.',
    },
  },
  vertex: FLAT_VERTEX,
  fragment: /* glsl */ `
    ${LOOK_UNIFORMS}
    uniform float uGlow;
    uniform float uLetterSize;
    uniform float uStreamLength;
    uniform float uStreams;
    uniform float uStreamMix;
    uniform float uLetterChange;
    uniform float uRainLayers;
    uniform float uHeadLight;
    uniform float uCoderainWave;
    uniform float uCoderainSparks;
    uniform float uCoderainRows;
    uniform float uCoderainColumns;
    uniform float uCoderainDream;
    uniform float uCoderainStory;
    ${TAPS_GLSL}
    ${LIFE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;
    float PX; // one screen pixel, in picture units
    float gShock = 0.0; // how hard a click's wave hits this spot

    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }

    float bar(vec2 p, vec2 a, vec2 b) {
      vec2 ab = b - a;
      return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
    }

    // Distance to a made-up letter: a few strokes picked by the seed. p runs from -0.5 to 0.5.
    float letter(vec2 p, float seed) {
      p.x *= 1.25;
      float bits = floor(seed * 1023.99);
      float d = 9.0;
      if (mod(bits, 2.0) >= 1.0) d = min(d, bar(p, vec2(-0.28, 0.34), vec2(0.28, 0.34)));
      if (mod(bits, 4.0) >= 2.0) d = min(d, bar(p, vec2(-0.28, 0.02), vec2(0.28, 0.02)));
      if (mod(bits, 8.0) >= 4.0) d = min(d, bar(p, vec2(-0.28, -0.34), vec2(0.28, -0.34)));
      if (mod(bits, 16.0) >= 8.0) d = min(d, bar(p, vec2(-0.28, 0.34), vec2(-0.28, -0.02)));
      if (mod(bits, 32.0) >= 16.0) d = min(d, bar(p, vec2(0.28, 0.34), vec2(0.28, -0.34)));
      if (mod(bits, 64.0) >= 32.0) d = min(d, bar(p, vec2(0.0, 0.42), vec2(0.0, -0.1)));
      if (mod(bits, 128.0) >= 64.0) d = min(d, bar(p, vec2(0.24, 0.1), vec2(-0.26, -0.38)));
      if (mod(bits, 256.0) >= 128.0) d = min(d, bar(p, vec2(-0.1, -0.12), vec2(0.1, -0.36)));
      // Never an empty letter.
      if (d > 8.0) d = min(bar(p, vec2(-0.28, 0.2), vec2(0.28, 0.2)), bar(p, vec2(0.05, 0.4), vec2(-0.12, -0.38)));
      return d;
    }

    float disk(vec2 p, float r) { return smoothstep(r + 0.012, r - 0.012, length(p)); }

    // The picture in the letters, at p (picture heights from the middle): how bright, and which color.
    vec2 dream(vec2 p, float kind, float T) {
      p /= clamp(uAspect * 1.1, 0.5, 1.0); // phones held upright: fit the width
      if (kind < 0.5) {
        // A planet with a ring, lit from the left.
        vec2 q = mat2(0.95, 0.31, -0.31, 0.95) * p;
        float r = length(p) / 0.25;
        float ball = step(r, 1.0) * (0.3 + 0.7 * smoothstep(-0.7, 0.8, dot(p / 0.25, vec2(-0.75, 0.45)))) * (0.85 + 0.15 * sin(q.y * 60.0));
        float o = length(q * vec2(1.0, 3.6));
        float ring = smoothstep(0.33, 0.35, o) * smoothstep(0.5, 0.48, o) * (1.0 - 0.7 * smoothstep(0.012, 0.0, abs(o - 0.415)));
        bool front = q.y < 0.0 || r > 1.0;
        return ring > 0.05 && front ? vec2(ring * 0.9, 0.3) : vec2(ball, 0.0);
      }
      if (kind < 1.5) {
        // A tree on a hill. Its leaves move a little.
        float ground = smoothstep(0.01, -0.01, p.y + 0.36 - 0.05 * cos(p.x * 3.0));
        float trunk = smoothstep(0.008, -0.008, abs(p.x - 0.02 * sin(p.y * 9.0)) - 0.026 - 0.05 * smoothstep(-0.2, -0.36, p.y)) * step(-0.34, p.y) * step(p.y, 0.02);
        trunk = max(trunk, smoothstep(0.03, 0.015, min(bar(p, vec2(0.0, -0.14), vec2(-0.13, 0.02)), bar(p, vec2(0.0, -0.1), vec2(0.14, 0.04)))));
        vec2 c = p - vec2(0.012 * sin(T * 0.4 + p.y * 5.0), 0.0);
        float crown = 0.0;
        crown = max(crown, disk(c - vec2(-0.16, 0.08), 0.13));
        crown = max(crown, disk(c - vec2(0.17, 0.1), 0.13));
        crown = max(crown, disk(c - vec2(0.0, 0.2), 0.18));
        crown = max(crown, disk(c - vec2(-0.09, 0.27), 0.11));
        crown = max(crown, disk(c - vec2(0.11, 0.26), 0.11));
        float lit = crown * (0.5 + 0.5 * smoothstep(-0.25, 0.3, c.y - c.x * 0.6));
        if (lit > 0.05) return vec2(lit, 0.0);
        return trunk > 0.05 ? vec2(trunk * 0.6, 0.35) : vec2(ground * 0.4, 0.2);
      }
      if (kind < 2.5) {
        // Mountains with snow on top, and a moon.
        float ridge = max(0.2 - abs(p.x + 0.2) * 0.95, 0.06 - abs(p.x - 0.34) * 0.8) + 0.025 * sin(p.x * 23.0) + 0.012 * sin(p.x * 51.0);
        float moon = disk(p - vec2(0.3, 0.27), 0.095);
        if (p.y > ridge) return vec2(moon, 0.35);
        float snow = step(ridge - 0.09 - 0.03 * sin(p.x * 47.0), p.y) * step(-0.08, p.y);
        float face = 0.32 + 0.22 * step(0.0, sin(p.x * 14.0 + p.y * 9.0));
        float edge = smoothstep(0.5, 0.2, abs(p.y + 0.05)) * smoothstep(0.95, 0.6, abs(p.x));
        return vec2(max(snow, face) * edge, snow > 0.5 ? 0.0 : 0.16);
      }
      if (kind < 3.5) {
        // A sailing boat that rocks on the waves.
        float a = 0.06 * sin(T * 0.35);
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (p + vec2(0.0, 0.02 - 0.01 * sin(T * 0.5)));
        float h = (q.y + 0.13) / 0.5;
        float main_ = step(0.0, h) * step(h, 1.0) * step(0.018, q.x) * step(q.x, 0.27 * (1.0 - h) + 0.02);
        float jib = step(0.0, h) * step(h, 0.86) * step(q.x, -0.018) * step(-0.2 * (0.86 - h) - 0.02, q.x);
        float hull = step(-0.26, q.y) * step(q.y, -0.16) * step(abs(q.x + 0.01), 0.27 + (q.y + 0.16) * 0.9);
        float wave = p.y + 0.27 - 0.018 * sin(p.x * 14.0 + T * 0.5);
        float sea = wave < 0.0 ? (0.25 + 0.4 * smoothstep(0.35, 0.95, sin(wave * 75.0 + 2.0 * sin(p.x * 9.0 + T * 0.3)))) * smoothstep(0.85, 0.5, abs(p.x)) * smoothstep(-0.24, -0.1, wave) : 0.0;
        if (sea > 0.0) return vec2(sea, 0.3);
        return hull > 0.5 ? vec2(0.7, 0.18) : vec2(max(main_, jib * 0.75), 0.0);
      }
      // A striped balloon that floats up and down.
      p.y -= 0.02 * sin(T * 0.3);
      vec2 q = p - vec2(0.0, 0.12);
      float wide = q.y > 0.0 ? sqrt(max(0.0576 - q.y * q.y, 0.0)) : 0.24 * sqrt(max(1.0 - pow(-q.y / 0.36, 1.7), 0.0));
      float in_ = step(abs(q.x), wide) * step(-0.31, q.y);
      float stripe = step(0.0, sin(asin(clamp(q.x / max(wide, 0.001), -1.0, 1.0)) * 4.0 + 0.8));
      float basket = step(abs(p.x), 0.045) * step(-0.38, p.y) * step(p.y, -0.3);
      float ropes = step(-0.31, p.y) * step(p.y, -0.18) * smoothstep(0.02, 0.008, abs(abs(p.x) - 0.045));
      if (in_ > 0.5) return vec2((0.55 + 0.45 * stripe) * (0.6 + 0.4 * smoothstep(0.22, -0.15, q.x)), stripe * 0.32);
      return vec2(max(basket * 0.8, ropes * 0.5), 0.15);
    }

    // One sheet of rain. Returns the light of the letters, with the white of the heads in w.
    vec4 sheet(vec2 p, float layer, float T) {
      float size = uLetterSize * (1.0 - 0.28 * layer);
      p.x += uCoderainWave * 0.09 * sin(p.y * 2.6 + T * 0.35 + layer * 2.0);
      vec2 g = p / vec2(size * 0.82, size);
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      float col = cell.x + layer * 71.0 + uLifeKind;
      float rowsTall = 1.3 / size;
      float light = 0.0;
      float head = 0.0;
      // Two streams can share a column.
      for (int i = 0; i < 2; i++) {
        float s = float(i) * 19.0;
        if (hash(vec2(col, 3.0 + s)) > uStreams * (i == 0 ? 1.4 : 0.6)) continue;
        float pace = mix(1.0, 0.45 + 1.4 * hash(vec2(col, 7.0 + s)), uStreamMix);
        float tail = max(uStreamLength * rowsTall * (0.6 + 0.8 * hash(vec2(col, 11.0 + s))), 2.0);
        float lap = rowsTall * 1.15 + tail * 1.2;
        float at = mod(T * pace * 7.0 + hash(vec2(col, 13.0 + s)) * lap, lap);
        // Rows behind the head: 0 at the head, growing upward.
        float behind = cell.y - floor(rowsTall * 0.55 - at);
        if (behind < 0.0 || behind > tail) continue;
        // Life cycle: every stream wakes up and is switched off at its own moment.
        float part = lifePart(hash(vec2(col, 31.0 + s)), hash(vec2(col, 37.0 + s)));
        float fade = 1.0 - behind / tail;
        light = max(light, fade * fade * part);
        // The head hands over to the next letter softly instead of blinking.
        if (behind < 1.0) head = max(head, (1.0 - fract(at) * 0.5) * part);
        else if (behind < 2.0) head = max(head, (0.5 - fract(at) * 0.5) * part);
      }
      if (uCoderainSparks > 0.001) {
        float turn = T * 0.3 + hash(cell + layer * 5.0 + 40.0) * 9.0;
        float on = step(hash(cell + floor(turn) * 3.7 + 90.0), uCoderainSparks * 0.16);
        light = max(light, on * 0.6 * sin(fract(turn) * 3.14159));
      }
      if (uCoderainRows > 0.001) {
        float line = 0.75 - mod(T * 0.12, 1.5);
        light += uCoderainRows * 0.45 * exp(-abs(p.y - line) * 14.0);
      }
      float own = 0.0;
      if (uCoderainDream > 0.001) {
        // The letters of the picture light up one by one, from the top, and go out the same way.
        float at = fract(uCoderainStory);
        float stay = smoothstep(0.1, 0.4, at) * (1.0 - smoothstep(0.74, 0.97, at));
        light *= 1.0 - 0.72 * stay * uCoderainDream;
        head *= 1.0 - 0.6 * stay * uCoderainDream;
        if (layer < 0.5) {
          vec2 spot = (cell + 0.5) * vec2(size * 0.82, size);
          vec2 seen = dream(spot, mod(floor(uCoderainStory) + uLifeKind, ${PICTURES}.0), T);
          float turn = 0.45 * hash(cell + 61.0) + 0.35 * clamp(0.5 - spot.y, 0.0, 1.0);
          float on = smoothstep(turn, turn + 0.2, (at - 0.08) / 0.34) * (1.0 - smoothstep(turn, turn + 0.2, (at - 0.72) / 0.26));
          float shine = seen.x * on * uCoderainDream * (0.9 + 0.1 * sin(T * 0.7 + hash(cell + 7.0) * 6.28));
          if (shine > light) own = seen.y;
          light = max(light, shine);
        }
      }
      light += gShock * 0.9;
      head = max(head, gShock * 0.6);
      if (light < 0.004) return vec4(0.0);
      // Letters change now and then, each at its own moment.
      float beat = floor(T * uLetterChange * (0.4 + hash(cell + 17.0)) + hash(cell + 29.0) * 8.0);
      float d = letter(f * 1.12, hash(vec2(cell.x + layer * 37.0, cell.y + beat * 13.7)));
      float px = PX * 1.12 / size;
      float ink = smoothstep(0.055 + px, 0.055 - px, d);
      float halo = exp(-max(d - 0.04, 0.0) * 9.0) * uGlow * 0.55;
      float hue = colorLook(light * 0.35, p, T * 0.05, 0.08 + (1.0 - light) * 0.16
        + uCoderainColumns * hash(vec2(col, 23.0)) + layer * 0.06 + own);
      vec3 color = namedPalette(hue, uPalette) * (ink * 1.15 + halo) * light;
      return vec4(color, head * ink * uHeadLight);
    }

    void main() {
      float T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      PX = fwidth(p.y);
      // A click: a wave runs out from there, lights every letter it meets and shoves it aside.
      for (int i = 0; i < ${MAX_TAPS}; i++) {
        if (i >= uTapCount) break;
        vec4 tap = uTaps[i];
        vec2 away = p - tap.xy / max(uZoom, 0.1) + vec2(uPanX, uPanY) * 0.05;
        float far = length(away);
        float front = (far - tap.z * 0.6) / (0.06 + 0.04 * tap.z);
        float hit = exp(-front * front) * exp(-tap.z * 0.9) * smoothstep(7.0, 5.0, tap.z) * tap.w * min(uTapSize, 1.6);
        gShock += hit;
        p -= away / max(far, 0.02) * hit * 0.05;
      }
      vec3 col = vec3(0.0);
      float heads = 0.0;
      for (int i = 0; i < 4; i++) {
        float layer = float(i);
        if (layer >= uRainLayers) break;
        vec4 one = sheet(p + vec2(layer * 0.37, layer * 0.21), layer, T * (1.0 - 0.2 * layer));
        float near = pow(0.48, layer);
        col += one.rgb * near;
        heads += one.w * near;
      }
      col += vec3(heads) * 0.75;
      col += col * uBloom * 0.25;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
