import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';

// Still water along the bottom that mirrors the picture above it. Made for the mixer: uBelow is
// everything under this layer (black when Water is the main visual, so then only its own shine shows).
export default {
  id: 'water',
  label: 'Water',
  ownAlpha: true,
  uniforms: {
    uWaterSparkle: {
      ...pct(0, 0, 1), label: 'Glitter',
      help: 'Small glints of light on the waves. 0 = none.',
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
    uniform sampler2D uBelow;
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uShoreLevel;
    uniform float uShoreMirror;
    uniform float uShoreWaves;
    uniform float uShoreWaveSize;
    uniform float uShoreBlur;
    uniform float uShoreTint;
    uniform float uWaterSparkle;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

    void main() {
      float T = uTime * 4.0;
      float zoom = clamp(uZoom, 0.3, 6.0);
      vec2 pan = vec2(uPanX, uPanY) * 0.05;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - pan;
      float deep = uShoreLevel - p.y;
      float px = 0.75 * fwidth(p.y);
      float a = smoothstep(-px, px, deep);
      if (a <= 0.0) {
        gl_FragColor = vec4(0.0);
        return;
      }
      deep = max(deep, 0.0);
      // Waves look smaller toward the shore, as they do far away.
      float far = 1.0 / (0.16 + deep);
      float k = 1.0 / uShoreWaveSize;
      float wave = sin(deep * 26.0 * k * far + T * 0.5 + sin(p.x * 3.0 * k + T * 0.13) * 1.6)
        + 0.6 * sin(p.x * 11.0 * k + deep * 38.0 * k * far - T * 0.4)
        + 0.4 * sin(p.x * -19.0 * k + deep * 61.0 * k * far + T * 0.63);
      float sway = wave * uShoreWaves * (0.15 + deep * 1.6);
      // Clicks: a stone in the water. The rings are flat, because the water lies down in front of you.
      float ring = 0.0;
      for (int i = 0; i < uTapCount; i++) {
        vec4 tap = uTaps[i];
        vec2 spot = tap.xy / zoom - pan;
        if (spot.y > uShoreLevel) continue; // thrown into the air
        float size = 0.45 + 1.4 * (uShoreLevel - spot.y);
        float out1 = length((p - spot) * vec2(1.0, 2.7)) / size - tap.z * 0.2;
        float fade = tap.w * exp(-tap.z * 0.75) * smoothstep(7.0, 5.0, tap.z) * uTapSize;
        ring += sin(out1 * 75.0) * exp(-out1 * out1 * 130.0) * fade;
      }
      sway += ring * 1.5;
      vec2 from = vec2(p.x + sway * 0.022, uShoreLevel + deep * 1.12 + sway * 0.03);
      vec2 at = (from + pan) * zoom / vec2(uAspect, 1.0) + 0.5;
      // The mirror picture gets softer with the distance from the shore.
      float blur = uShoreBlur * (0.004 + deep * 0.09);
      vec3 seen = vec3(0.0);
      float all = 0.0;
      for (int i = -3; i <= 3; i++) {
        float fi = float(i);
        float w = exp(-fi * fi * 0.16);
        vec2 spot = at + vec2(fi * 0.12, fi) * blur * 0.33;
        seen += w * texture2D(uBelow, clamp(spot, 0.002, 0.998)).rgb;
        all += w;
      }
      seen /= all;
      vec3 ink = namedPalette(0.12 + 0.1 * uColorPhase, uPalette);
      float crest = max(wave, 0.0) * 0.5;
      vec3 col = seen * uShoreMirror * (1.0 - 0.45 * clamp(deep * 1.6, 0.0, 1.0));
      vec3 own = ink * uShoreTint * (0.018 + 0.09 * exp(-deep * 9.0) + 0.05 * crest * uShoreWaves);
      own += vec3(0.001, 0.003, 0.006) + (ink * 0.5 + 0.2) * max(ring, 0.0) * 0.45;
      if (uWaterSparkle > 0.001) {
        vec2 g = vec2(p.x * 46.0, log(deep + 0.03) * 34.0);
        float id = dot(floor(g), vec2(12.99, 78.23));
        float on = pow(0.5 + 0.5 * sin(T * (0.35 + 0.5 * hash1(id)) + hash1(id + 3.0) * 6.28), 12.0);
        vec2 d = (fract(g) - 0.5) * vec2(1.0, 2.2);
        own += mix(ink, vec3(1.0), 0.5) * on * step(0.55, hash1(id + 8.0)) * exp(-dot(d, d) * 22.0) * 0.55 * uWaterSparkle;
      }
      float gray = dot(own, vec3(0.299, 0.587, 0.114));
      own = mix(vec3(gray), own, uSaturation) * uBrightness; // what it mirrors has these already
      gl_FragColor = vec4((col + own) * a, a);
    }
  `,
};
