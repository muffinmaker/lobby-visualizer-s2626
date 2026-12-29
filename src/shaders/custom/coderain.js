import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { MAX_TAPS, TAPS_GLSL } from '../../taps.js';

// Columns of made-up letters that light up from the top down, like the computer screens in old films.
export default {
  id: 'coderain',
  label: 'Code Rain',
  uniforms: {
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
        + uCoderainColumns * hash(vec2(col, 23.0)) + layer * 0.06);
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
