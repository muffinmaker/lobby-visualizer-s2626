import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';

// Reaction-diffusion (Gray-Scott). Visualizer steps a small simulation grid
// (see src/reactionDiffusion.js) and passes it in as uState; this pass only colours it.
export default {
  id: 'reaction',
  label: 'Reaction',
  simulation: 'reactionDiffusion',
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
    uniform float uRelief;
    uniform float uGlow;
    uniform float uAspect;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    float sampleV(vec2 uv) {
      return texture2D(uState, uv).g;
    }

    void main() {
      float zoom = max(uZoom, 0.3);
      // The grid wraps, so zooming out tiles it seamlessly.
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      float v = sampleV(uv);
      float t = smoothstep(0.06, 0.38, v);

      // Embossed relief from the V gradient.
      vec2 e = uStateTexel;
      float dx = sampleV(uv + vec2(e.x, 0.0)) - sampleV(uv - vec2(e.x, 0.0));
      float dy = sampleV(uv + vec2(0.0, e.y)) - sampleV(uv - vec2(0.0, e.y));
      vec3 n = normalize(vec3(-dx * 6.0 * uRelief, -dy * 6.0 * uRelief, 0.12));
      float light = clamp(dot(n, normalize(vec3(-0.4, 0.55, 0.75))), 0.0, 1.0);
      float spec = pow(light, 24.0) * uRelief;

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float hue = colorLook(t, p, uTime * 0.05, t * 0.55 + uTime * 0.01);
      vec3 ink = namedPalette(hue, uPalette);
      vec3 deep = namedPalette(hue + 0.5, uPalette) * 0.08;
      vec3 col = mix(deep, ink, t) * (0.55 + 0.6 * light);
      float rim = 1.0 - abs(t - 0.5) * 2.0;
      col += ink * rim * uGlow * 0.5;
      col += vec3(spec) * 0.5;
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
