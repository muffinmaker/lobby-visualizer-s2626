import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';

// Cyclic cellular automaton: every cell takes on the next colour in a loop once
// enough neighbours already have it, which grows spirals and waves. Visualizer
// steps the grid (see src/cellSims.js); R = state, G = flash when a cell moved on.
export default {
  id: 'cyclic',
  label: 'Cyclic',
  simulation: 'cyclic',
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
    uniform float uGlow;
    uniform float uAspect;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    void main() {
      float zoom = max(uZoom, 0.3);
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      vec2 size = 1.0 / uStateTexel;
      vec2 g = uv * size;
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      vec4 s = texture2D(uState, (cell + 0.5) * uStateTexel);
      float state = s.r;
      float flash = s.g;

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float hue = colorLook(state, p, uTime * 0.05, state + uTime * 0.01);
      vec3 ink = namedPalette(hue, uPalette);
      float edge = 1.0 - smoothstep(0.35, 0.5, max(abs(f.x), abs(f.y)));
      // Settled cells stay dim; the moving wave fronts light up.
      float filled = 1.0 - step(0.5, s.b);
      vec3 col = ink * (0.16 + 0.84 * flash) * mix(1.0, edge, 0.35) * filled;
      col += ink * flash * flash * uGlow * 0.5 * filled;
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
