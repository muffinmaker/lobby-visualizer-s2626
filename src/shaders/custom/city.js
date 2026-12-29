import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { OWN_SKY_GLSL, OWN_SKY_UNIFORMS } from '../ownSky.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// A skyline in plain silhouettes, made to lie on top of another visual as a mixer layer.
export default {
  id: 'city',
  label: 'City',
  ownAlpha: true,
  uniforms: {
    ...OWN_SKY_UNIFORMS,
    uCityTowers: {
      ...pct(0, 0, 1), label: 'Tower lights',
      help: 'A slow red light on top of the tallest buildings. 0 = none.',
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
    uniform float uPalette;
    uniform float uAspect;
    uniform float uSkylineHeight;
    uniform float uSkylineWidth;
    uniform float uSkylineLevel;
    uniform float uSkylineWindows;
    uniform float uSkylineTint;
    uniform float uSkylineHaze;
    uniform float uCityTowers;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    ${OWN_SKY_GLSL}
    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    void main() {
      float T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / clamp(uZoom, 0.3, 6.0) - vec2(uPanX, uPanY) * 0.05;
      float px = 0.75 * fwidth(p.y);
      float up = p.y - uSkylineLevel;
      vec3 air = namedPalette(0.1 + 0.1 * uColorPhase, uPalette);
      air = mix(vec3(dot(air, vec3(0.299, 0.587, 0.114))) * vec3(0.95, 0.95, 1.1), air, uSkylineTint);
      vec3 col = air * exp(-max(up, 0.0) * 5.5) * 0.4 * uSkylineHaze;
      float a = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float grid = uSkylineWidth * (1.0 - fi * 0.17);
        float gx = p.x / grid + fi * 0.37;
        float id = floor(gx) + fi * 71.0 + uLifeKind * 3.0;
        float x = fract(gx);
        float at = (floor(gx) + 0.5 - fi * 0.37) * grid;
        float middle = exp(-at * at * 1.6);
        float tall = uSkylineHeight * (0.2 + pow(hash1(id), 2.0) * (0.35 + 0.65 * middle)) * (1.15 - fi * 0.33);
        tall *= mix(0.08, 1.0, lifePart(hash1(id + 21.0), hash1(id + 25.0))); // life cycle: built one by one
        // Some buildings step back near the top.
        float narrow = 0.16 + 0.16 * hash1(id + 4.0);
        float body = hash1(id + 9.0) < 0.55 || (x > narrow && x < 1.0 - narrow) ? tall : tall * 0.78;
        float cover = smoothstep(px, -px, up - body);
        vec3 ink = air * mix(0.11, 0.014, fi * 0.5) + vec3(0.004, 0.005, 0.01);

        // The far houses fade into the light of their own sky.
        if (uOwnSky > 0.001) ink += skyLow() * uOwnSky * mix(0.34, 0.035, fi * 0.5) * (0.75 + 0.25 * hash1(id + 15.0));

        // Windows go on and off one by one, so slowly that nothing blinks.
        vec2 w = vec2(x * floor(4.0 + 3.0 * hash1(id + 2.0)), up * 80.0);
        vec2 cell = floor(w);
        vec2 pane = abs(fract(w) - 0.5);
        vec2 soft = fwidth(vec2(p.x / grid * 5.0, up * 80.0));
        float who = hash1(dot(cell, vec2(12.99, 78.23)) + id);
        float lamp = smoothstep(0.0, 0.12, uSkylineWindows * 0.62 - 0.12 - noise1(who * 400.0 + T * 0.03) * 0.75 * (0.4 + who));
        float window = lamp * smoothstep(0.24 + soft.x, 0.24 - soft.x, pane.x) * smoothstep(0.2 + soft.y, 0.2 - soft.y, pane.y)
          * step(up, tall * 0.78 - 0.012);
        ink += window * mix(vec3(1.0, 0.72, 0.4), vec3(0.65, 0.8, 1.0), step(0.85, hash1(who * 9.0))) * (0.16 + 0.1 * fi);
        col = mix(col, ink, cover);
        a = mix(a, 1.0, cover);
        if (uCityTowers > 0.001 && i < 2) {
          vec2 d = vec2((x - 0.5) * grid, up - body - 0.004);
          float beat = 0.5 + 0.5 * sin(T * 0.9 + hash1(id) * 6.28);
          float high = smoothstep(0.55, 0.7, hash1(id));
          col += vec3(1.0, 0.12, 0.08) * high * uCityTowers * beat * (exp(-dot(d, d) * 90000.0) + 0.25 * exp(-length(d) * 90.0));
        }
      }
      if (uOwnSky > 0.001) {
        col = mix(col, col + ownSky(p, uSkylineLevel, T) * (1.0 - a), uOwnSky);
        a = max(a, uOwnSky);
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, a);
    }
  `,
};
