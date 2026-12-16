import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';

// Audio spectrum bars. Visualizer fills uBands / uPeaks (64 log-spaced bands)
// from Music Mode, or with a gentle idle spectrum when no audio is live.
export default {
  id: 'spectrum',
  label: 'Spectrum',
  audio: true,
  uniforms: {},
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
    uniform float uBands[64];
    uniform float uPeaks[64];
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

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

    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    // One bar column: x01 across the row, y measured up from the baseline.
    // Returns (fill, glow, cap, barX) for a row of n bars.
    vec4 barColumn(float x01, float y, float n, float maxH, float mirrorBands) {
      float cell = x01 * n;
      float idx = floor(cell);
      float bx = (idx + 0.5) / n;
      float sampleX = mirrorBands > 0.5 ? abs(bx * 2.0 - 1.0) : bx;
      float h = max(bandAt(sampleX) * maxH, 0.004);
      float pk = peakAt(sampleX) * maxH;
      float cellW = 1.0 / n;
      float halfW = cellW * 0.5 * (1.0 - uGap);
      vec2 p = vec2((fract(cell) - 0.5) * cellW, y - h * 0.5);
      float r = min(halfW, h * 0.5) * uRound;
      float d = sdRoundBox(p, vec2(halfW, h * 0.5), r);
      float aa = fwidth(d) + 1e-4;
      float fill = 1.0 - smoothstep(-aa, aa, d);
      float glow = exp(-max(d, 0.0) * 60.0) * (1.0 - fill);
      float capD = max(abs(p.x) - halfW, abs(y - pk - 0.012) - 0.004);
      float cap = uCaps > 0.5 ? 1.0 - smoothstep(-aa, aa, capD) : 0.0;
      return vec4(fill, glow, cap, sampleX);
    }

    vec3 inkFor(float x, float y, vec2 p) {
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
        float y = ((vUv.y - 0.5) - uPanY * 0.06 - base) / zoom;
        float maxH = 0.78 * uGain;
        if (lay > 2.5) {
          float h = bandAt(x01) * maxH;
          float d = y - h;
          float aa = fwidth(d) + 1e-4;
          float area = (1.0 - smoothstep(-aa, aa, d)) * step(0.0, y) * smoothstep(0.0, 0.5, h - d * 0.2);
          float line = exp(-abs(d) * 140.0);
          vec3 ink = inkFor(x01, y, p);
          col = ink * (area * 0.35 * (0.4 + y / max(h, 0.02)) + line * (0.9 + uGlow));
          col += ink * exp(-abs(d) * 22.0) * uGlow * 0.35;
        } else {
          vec4 b = barColumn(x01, abs(y), n, maxH, 0.0);
          vec3 ink = inkFor(b.w, abs(y), p);
          float shade = 0.55 + 0.45 * clamp(abs(y) / max(maxH, 0.01), 0.0, 1.0);
          float refl = y < 0.0 ? 0.28 * exp(y * 7.0) : 1.0;
          col = ink * (b.x * shade + b.y * uGlow * 0.9 + b.z * 1.2) * refl;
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
        float ring = exp(-abs(r - r0 + 0.01) * 180.0);
        float core = smoothstep(r0, 0.0, r) * (0.12 + bass * 0.5);
        vec3 coreInk = namedPalette(uTime * 0.03 + bass * 0.3, uPalette);
        col += coreInk * (ring * (0.6 + uGlow) + core * 0.6);
      }

      col *= 1.0 + uBloom * 0.25;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
