import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';

// Reaction-diffusion (Gray-Scott). Visualizer steps a small simulation grid
// (see src/reactionDiffusion.js) and passes it in as uState; this pass only colours it.
export default {
  id: 'reaction',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  label: 'Reaction',
  simulation: 'reactionDiffusion',
  // The uReaction* looks below all start off, so older presets draw exactly as before.
  uniforms: {
    uReactionSharp: {
      ...pct(0, 0, 1),
      label: 'Sharp edges',
      help: 'Turns the soft edges of the shapes into crisp, inked lines. 0 = soft edges.',
    },
    uReactionHollow: {
      ...pct(0, 0, 1),
      label: 'Hollow shapes',
      help: 'Darkens the inside of each shape so only its outline glows. 0 = filled shapes.',
    },
    uReactionContours: {
      ...pct(0, 0, 1),
      label: 'Contour lines',
      help: 'Adds thin lines that follow the shapes, like a height map. 0 = no lines.',
    },
    uReactionMetal: {
      ...pct(0, 0, 1),
      label: 'Metal shine',
      help: 'Makes the shapes look like polished chrome with bright reflections. 0 = normal color.',
    },
    uReactionWobble: {
      ...pct(0, 0, 1),
      label: 'Wobble',
      help: 'Bends the picture with slow wavy ripples, like looking through water. 0 = still.',
    },
    uReactionBack: {
      ...pct(0, 0, 1),
      label: 'Background light',
      help: 'Fills the dark space between the shapes with a soft color. 0 = dark background.',
    },
    uReactionTint: {
      ...pct(0, 0, 1),
      label: 'Color by thickness',
      help: 'Thick parts and thin edges get more different colors. 0 = normal colors.',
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
    uniform float uRelief;
    uniform float uGlow;
    uniform float uAspect;
    uniform float uReactionSharp;
    uniform float uReactionHollow;
    uniform float uReactionContours;
    uniform float uReactionMetal;
    uniform float uReactionWobble;
    uniform float uReactionBack;
    uniform float uReactionTint;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    float sampleV(vec2 uv) {
      return texture2D(uState, uv).g;
    }

    void main() {
      surfStart();
      float zoom = max(uZoom, 0.3);
      // The grid wraps, so zooming out tiles it seamlessly.
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      if (uReactionWobble > 0.001) {
        uv += uReactionWobble * 0.012 * vec2(
          sin(uv.y * 23.0 + uTime * 0.9) + 0.5 * sin(uv.y * 51.0 - uTime * 1.3),
          sin(uv.x * 19.0 - uTime * 0.8) + 0.5 * sin(uv.x * 47.0 + uTime * 1.1));
      }
      float v = sampleV(uv);
      float t = uReactionSharp > 0.001
        ? smoothstep(mix(0.06, 0.2, uReactionSharp), mix(0.38, 0.22, uReactionSharp), v)
        : smoothstep(0.06, 0.38, v);

      // Embossed relief from the V gradient.
      vec2 e = uStateTexel;
      float dx = sampleV(uv + vec2(e.x, 0.0)) - sampleV(uv - vec2(e.x, 0.0));
      float dy = sampleV(uv + vec2(0.0, e.y)) - sampleV(uv - vec2(0.0, e.y));
      vec2 bump = vec2(0.0);
      if (uSurfTexture > 0.5) {
        vec3 look = surfLook(uv * vec2(uAspect, 1.0) * 14.0, surfPx * 14.0 / zoom);
        bump = look.xy * 0.07;
        surfTint = surfShade(look.z);
      }
      vec3 n = normalize(vec3(-dx * 6.0 * uRelief - bump.x, -dy * 6.0 * uRelief - bump.y, 0.12));
      float light = clamp(dot(n, normalize(vec3(-0.4, 0.55, 0.75))), 0.0, 1.0);
      float spec = pow(light, 24.0) * uRelief * uSurfShine;

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float hue = colorLook(t, p, uTime * 0.05, t * 0.55 + uTime * 0.01);
      if (uReactionTint > 0.001) hue += t * uReactionTint * 0.9;
      vec3 ink = namedPalette(hue, uPalette);
      vec3 deep = namedPalette(hue + 0.5, uPalette) * (0.08 + 0.42 * uReactionBack);
      vec3 col = mix(deep, ink, t) * (0.55 + 0.6 * light);
      if (uSurfTexture > 0.5) col *= surfRelief(vec3(bump * 8.0, 0.6));
      float rim = 1.0 - abs(t - 0.5) * 2.0;
      if (uReactionHollow > 0.001) {
        col = mix(col, mix(deep, ink * 1.3, rim), uReactionHollow);
      }
      col += ink * rim * uGlow * 0.5 * (0.35 + 0.65 * uSurfShine);
      col += vec3(spec) * 0.5;
      if (uReactionMetal > 0.001) {
        // Fake chrome: bands of a bright sky and dark ground mirrored in the slopes.
        vec3 nm = normalize(vec3(-dx * 9.0 - bump.x, -dy * 9.0 - bump.y, 0.12));
        float sky = 0.5 + 0.5 * sin(nm.y * 5.0 + nm.x * 2.5 + 0.6);
        vec3 chrome = mix(ink * 0.25, vec3(1.0) * 0.6 + ink * 0.5, sky * sky);
        chrome += vec3(pow(max(0.0, dot(nm, normalize(vec3(-0.4, 0.55, 0.75)))), 40.0)) * uSurfShine;
        col = mix(col, chrome, uReactionMetal * t * (0.25 + 0.75 * uSurfShine));
      }
      col *= surfTint;
      if (uReactionContours > 0.001) {
        float band = abs(fract(v * 14.0) - 0.5);
        float line = smoothstep(0.38, 0.48, band) * smoothstep(0.02, 0.08, v);
        col += (vec3(0.85) + ink * 0.4) * line * uReactionContours * 0.8;
      }
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
