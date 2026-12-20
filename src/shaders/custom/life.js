import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';

// Game of Life. Visualizer steps a small grid of cells (see src/cellSims.js) and
// passes it in as uState: R = alive, G = glow trail, B = age. This pass draws each
// cell as a rounded square and colours it by how long it has lived.
export default {
  id: 'life',
  label: 'Life',
  simulation: 'life',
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
    uniform float uRound;
    uniform float uGlow;
    uniform float uAspect;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    void main() {
      float zoom = max(uZoom, 0.3);
      // The grid wraps, so zooming out tiles it seamlessly.
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      vec2 size = 1.0 / uStateTexel;
      vec2 g = uv * size;
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      vec4 s = texture2D(uState, (cell + 0.5) * uStateTexel);
      float alive = s.r;
      float trail = s.g;
      float age = s.b;

      // Rounded-square cell; a fading cell shrinks as its glow dies.
      float r = mix(0.04, 0.5, uRound);
      float hs = 0.42 * mix(0.55, 1.0, max(alive, trail));
      vec2 q = abs(f) - (hs - r);
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      float shape = 1.0 - smoothstep(-0.04, 0.04, d);
      float halo = exp(-max(d, 0.0) * 7.0);

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float hue = colorLook(age, p, uTime * 0.05, age * 0.8 + uTime * 0.015);
      vec3 ink = namedPalette(hue, uPalette);
      vec3 col = vec3(0.0);
      col += ink * shape * alive * 1.1;
      col += ink * shape * trail * (1.0 - alive) * 0.45;
      col += ink * halo * trail * uGlow * 0.35;
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
