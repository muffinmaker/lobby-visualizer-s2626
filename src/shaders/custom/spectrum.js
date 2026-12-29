import { LIFE_GLSL } from '../../lifeCycle.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct, toggle } from '../../uniformSpecs.js';

// Audio spectrum bars. Visualizer fills uBands / uPeaks (64 log-spaced bands)
// from Music Mode, or with a gentle idle spectrum when no audio is live.
export default {
  id: 'spectrum',
  label: 'Spectrum',
  audio: true,
  uniforms: {
    uSpectrumStyle: {
      ...choice(0, 'Bar style', ['Solid', 'Blocks', 'Outline', 'Thin lines']),
      help: 'How each bar is drawn: solid, stacked blocks like an old stereo, just the outline, or a thin line. Solid is the normal look. Not used by the Wave layout.',
    },
    uSpectrumWave: {
      ...pct(0, 0, 1), label: 'Rolling wave',
      help: 'Sends a gentle wave rolling across the bars, so they move even when the room is quiet. 0 = off.',
    },
    uSpectrumHeightColor: {
      ...pct(0, 0, 1), label: 'Color by height',
      help: 'Colors the bars by how tall they are instead of left to right, like a level meter. 0 = off.',
    },
    uSpectrumSparks: {
      ...pct(0, 0, 1), label: 'Rising sparks',
      help: 'Little sparks float up out of the top of each bar. More = brighter sparks. 0 = off. Not used by the Wave layout.',
    },
    uSpectrumBackdrop: {
      ...pct(0, 0, 1), label: 'Background glow',
      help: 'A soft colored glow behind the bars that swells with the bass. 0 = plain black background.',
    },
    uSpectrumFloor: {
      ...pct(0, 0, 1), label: 'Shiny floor',
      help: 'Makes the floor under the bars shiny, with a brighter reflection and a glowing floor line. 0 = the normal faint reflection. Bars and Wave layouts only.',
    },
    uSpectrumFlip: {
      ...toggle(0), label: 'Upside down',
      help: 'Hangs the bars from the top of the screen instead of standing them on the floor. Bars and Wave layouts only.',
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
    uniform float uLayout;
    uniform float uBarCount;
    uniform float uGap;
    uniform float uGain;
    uniform float uGlow;
    uniform float uRound;
    uniform float uCaps;
    uniform float uAspect;
    uniform float uSpectrumStyle;
    uniform float uSpectrumWave;
    uniform float uSpectrumHeightColor;
    uniform float uSpectrumSparks;
    uniform float uSpectrumBackdrop;
    uniform float uSpectrumFloor;
    uniform float uSpectrumFlip;
    uniform float uBands[64];
    uniform float uPeaks[64];
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    float bandAt(float x) {
      float fi = clamp(x, 0.0, 1.0) * 63.0;
      int i0 = int(floor(fi));
      int i1 = min(i0 + 1, 63);
      return mix(uBands[i0], uBands[i1], fract(fi));
    }

    float peakAt(float x) {
      float fi = clamp(x, 0.0, 1.0) * 63.0;
      int i0 = int(floor(fi));
      int i1 = min(i0 + 1, 63);
      return mix(uPeaks[i0], uPeaks[i1], fract(fi));
    }

    // Rolling wave: extra height (0..1 of the bar range) that travels across the bars.
    float rollAt(float x) {
      if (uSpectrumWave <= 0.001) return 0.0;
      return uSpectrumWave * 0.45 * (0.5 + 0.5 * sin(x * 14.0 - uTime * 2.6));
    }

    float hash11(float n) {
      return fract(sin(n * 91.3458) * 47453.5453);
    }

    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    // Life cycle: the bars join in one after another, from the middle, and leave from the sides.
    float barLife(float bx, float sampleX, float mirrorBands) {
      if (uLifeOn < 0.5) return 1.0;
      float order = mirrorBands > 0.5 ? sampleX : abs(bx * 2.0 - 1.0);
      return lifePart(0.95 * order, 1.0 - order);
    }

    // One bar column: x01 across the row, y measured up from the baseline.
    // Returns (fill, glow, cap, barX) for a row of n bars.
    vec4 barColumn(float x01, float y, float n, float maxH, float mirrorBands) {
      float cell = x01 * n;
      float idx = floor(cell);
      float bx = (idx + 0.5) / n;
      float sampleX = mirrorBands > 0.5 ? abs(bx * 2.0 - 1.0) : bx;
      float roll = rollAt(sampleX) * maxH;
      float part = barLife(bx, sampleX, mirrorBands);
      float h = max((bandAt(sampleX) * maxH + roll) * part, 0.004);
      float pk = (peakAt(sampleX) * maxH + roll) * part;
      float cellW = 1.0 / n;
      float halfW = cellW * 0.5 * (1.0 - uGap);
      vec2 p = vec2((fract(cell) - 0.5) * cellW, y - h * 0.5);
      float r = min(halfW, h * 0.5) * uRound;
      float d = sdRoundBox(p, vec2(halfW, h * 0.5), r);
      float aa = fwidth(d) + 1e-4;
      float fill = 1.0 - smoothstep(-aa, aa, d);
      float glow = exp(-max(d, 0.0) * 60.0) * (1.0 - fill);
      float style = floor(uSpectrumStyle + 0.5);
      if (style > 0.5) {
        // The glow follows the drawn shape, so gaps and hollow insides stay dark.
        float ds = d;
        if (style < 1.5) {
          // Blocks: cut the bar into stacked segments.
          float seg = fract(y / 0.03);
          float sa = fwidth(y / 0.03) + 1e-4;
          fill *= smoothstep(0.28 - sa, 0.28 + sa, seg);
          ds = max(d, 0.0);
        } else if (style < 2.5) {
          // Outline only.
          float edge = abs(d + 0.0035) - 0.0025;
          fill = 1.0 - smoothstep(-aa, aa, edge);
          ds = edge;
        } else {
          // Thin line down the middle of each bar.
          float dl = max(abs(p.x) - max(halfW * 0.18, 0.0012), abs(p.y) - h * 0.5);
          fill = 1.0 - smoothstep(-aa, aa, dl);
          ds = dl;
        }
        glow = exp(-max(ds, 0.0) * (d > 0.0 ? 60.0 : 160.0)) * (1.0 - fill) * (d > 0.0 || style > 2.5 ? 1.0 : 0.25);
      }
      float capD = max(abs(p.x) - halfW, abs(y - pk - 0.012) - 0.004);
      float cap = uCaps > 0.5 ? 1.0 - smoothstep(-aa, aa, capD) : 0.0;
      return vec4(fill, glow, cap, sampleX);
    }

    // Sparks rising from the top of the bar column at x01 (2 per column).
    float sparksAt(float x01, float y, float n, float maxH, float mirrorBands) {
      float cell = x01 * n;
      float idx = floor(cell);
      float bx = (idx + 0.5) / n;
      float sampleX = mirrorBands > 0.5 ? abs(bx * 2.0 - 1.0) : bx;
      float h = max((bandAt(sampleX) + rollAt(sampleX)) * maxH * barLife(bx, sampleX, mirrorBands), 0.004);
      float cellW = 1.0 / n;
      float px = (fract(cell) - 0.5) * cellW;
      float rad = clamp(cellW * 0.22, 0.003, 0.012);
      float s = 0.0;
      for (int k = 0; k < 2; k++) {
        float seed = hash11(idx * 1.7 + float(k) * 13.1 + mirrorBands * 5.0);
        float life = fract(uTime * (0.25 + seed * 0.3) + seed * 7.0);
        float sy = h + 0.01 + life * (0.12 + 0.18 * seed);
        float sx = (hash11(seed * 31.0 + floor(uTime * (0.25 + seed * 0.3) + seed * 7.0)) - 0.5) * cellW * 0.6;
        float d = length(vec2(px - sx, y - sy));
        s += smoothstep(rad, rad * 0.2, d) * (1.0 - life);
      }
      return s * uSpectrumSparks * 1.6;
    }

    vec3 inkFor(float x, float y, vec2 p) {
      if (uSpectrumHeightColor > 0.001) x = mix(x, y * 1.3, uSpectrumHeightColor);
      float hue = colorLook(x, p, uTime * 0.08, x * 0.75 + y * 0.35 + uTime * 0.02);
      return namedPalette(hue, uPalette);
    }

    void main() {
      float zoom = max(uZoom, 0.3);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - vec2(uPanX, uPanY) * 0.06;
      float lay = floor(uLayout + 0.5);
      float n = floor(clamp(uBarCount, 4.0, 128.0));
      vec3 col = vec3(0.0);

      if (lay < 0.5 || lay > 2.5) {
        // Bars (0) along a floor with a soft reflection, or Wave (3).
        // The floor stays put; zoom scales the bars around it.
        float width = uAspect / zoom * 0.92;
        float x01 = p.x / width + 0.5;
        float base = -0.36;
        float sy = uSpectrumFlip > 0.5 ? 0.5 - vUv.y : vUv.y - 0.5;
        float y = (sy - uPanY * 0.06 - base) / zoom;
        float maxH = 0.78 * uGain;
        if (lay > 2.5) {
          float h = (bandAt(x01) + rollAt(x01)) * maxH * barLife(x01, x01, 0.0);
          float d = y - h;
          float aa = fwidth(d) + 1e-4;
          float area = (1.0 - smoothstep(-aa, aa, d)) * step(0.0, y) * smoothstep(0.0, 0.5, h - d * 0.2);
          float line = exp(-abs(d) * 140.0);
          vec3 ink = inkFor(x01, y, p);
          col = ink * (area * 0.35 * (0.4 + y / max(h, 0.02)) + line * (0.9 + uGlow));
          col += ink * exp(-abs(d) * 22.0) * uGlow * 0.35;
          if (uSpectrumFloor > 0.001 && y < 0.0) {
            float hm = h;
            float dm = -y - hm;
            float aam = fwidth(dm) + 1e-4;
            float areaM = (1.0 - smoothstep(-aam, aam, dm)) * 0.35 + exp(-abs(dm) * 140.0);
            col += ink * areaM * uSpectrumFloor * 0.5 * exp(y * 3.0);
          }
        } else {
          vec4 b = barColumn(x01, abs(y), n, maxH, 0.0);
          vec3 ink = inkFor(b.w, abs(y), p);
          float shade = 0.55 + 0.45 * clamp(abs(y) / max(maxH, 0.01), 0.0, 1.0);
          float refl = y < 0.0 ? 0.28 * exp(y * 7.0) : 1.0;
          if (uSpectrumFloor > 0.001 && y < 0.0) refl = mix(refl, 0.75 * exp(y * 2.2), uSpectrumFloor);
          col = ink * (b.x * shade + b.y * uGlow * 0.9 + b.z * 1.2) * refl;
          if (uSpectrumSparks > 0.001 && y > 0.0) col += ink * sparksAt(x01, y, n, maxH, 0.0);
        }
        if (uSpectrumFloor > 0.001) {
          vec3 floorInk = namedPalette(x01 * 0.75 + uTime * 0.02, uPalette);
          col += floorInk * exp(-abs(y) * 260.0) * uSpectrumFloor * 0.9;
        }
        col *= step(0.0, x01) * step(x01, 1.0);
      } else if (lay < 1.5) {
        // Mirror: bass in the middle, bars reach up and down from the centre line.
        float width = uAspect / zoom * 0.92;
        float x01 = p.x / width + 0.5;
        float maxH = 0.44 * uGain;
        vec4 b = barColumn(x01, abs(p.y), n, maxH, 1.0);
        vec3 ink = inkFor(b.w, abs(p.y), p);
        col = ink * (b.x * (0.6 + 0.5 * abs(p.y) / max(maxH, 0.01)) + b.y * uGlow * 0.9 + b.z * 1.2);
        if (uSpectrumSparks > 0.001) col += ink * sparksAt(x01, abs(p.y), n, maxH, 1.0);
        col *= step(0.0, x01) * step(x01, 1.0);
      } else {
        // Radial: bars around a ring, mirrored left/right so bass sits at the top.
        float r = length(p);
        float a = atan(p.x, p.y) / 6.2831853 + 0.5;
        float bass = bandAt(0.04);
        float r0 = 0.17 + bass * 0.04 * uGain;
        vec4 b = barColumn(a, r - r0, n, 0.3 * uGain, 1.0);
        float inside = step(r0, r) ;
        vec3 ink = inkFor(b.w, r, p);
        col = ink * (b.x * inside * 0.95 + b.y * uGlow * 0.9 * inside + b.z * 1.2 * inside);
        if (uSpectrumSparks > 0.001) col += ink * inside * sparksAt(a, r - r0, n, 0.3 * uGain, 1.0);
        float ring = exp(-abs(r - r0 + 0.01) * 180.0);
        float core = smoothstep(r0, 0.0, r) * (0.12 + bass * 0.5);
        vec3 coreInk = namedPalette(uTime * 0.03 + bass * 0.3, uPalette);
        col += coreInk * (ring * (0.6 + uGlow) + core * 0.6);
      }

      if (uSpectrumBackdrop > 0.001) {
        float bassB = bandAt(0.03);
        vec2 q = (vUv - vec2(0.5, lay < 0.5 || lay > 2.5 ? (uSpectrumFlip > 0.5 ? 0.85 : 0.15) : 0.5)) * vec2(uAspect, 1.0);
        float halo = exp(-dot(q, q) * (2.2 - bassB * 1.2));
        vec3 backInk = namedPalette(uTime * 0.025 + vUv.x * 0.3, uPalette);
        col += backInk * halo * uSpectrumBackdrop * (0.18 + bassB * 0.35);
      }

      col *= 1.0 + uBloom * 0.25;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
