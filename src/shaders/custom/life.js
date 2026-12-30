import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, choice, pct } from '../../uniformSpecs.js';

// Game of Life. Visualizer steps a small grid of cells (see src/cellSims.js) and
// passes it in as uState: R = alive, G = glow trail, B = age. This pass draws each
// cell as a rounded square and colours it by how long it has lived.
// The uLife* looks below all start off, so older presets draw exactly as before.
export default {
  id: 'life',
  label: 'Life',
  simulation: 'life',
  uniforms: {
    uLifeShape: {
      ...choice(0, 'Cell shape', ['Squares', 'Dots', 'Diamonds', 'Plus signs']),
      help: 'How each living cell is drawn. Squares is the normal look (Roundness only changes Squares).',
    },
    uLifeGap: {
      ...center(50, 1.3, 0.7),
      label: 'Space between cells',
      help: 'Middle is normal. Left grows the cells until they touch; right shrinks them for wider gaps.',
    },
    uLifeHollow: {
      ...pct(0, 0, 1),
      label: 'Hollow cells',
      help: 'Draws only the outline of each cell. 0 = solid cells.',
    },
    uLifeGrid: {
      ...pct(0, 0, 1),
      label: 'Grid lines',
      help: 'Shows faint lines between all cells, like graph paper. 0 = no lines.',
    },
    uLifeBevel: {
      ...pct(0, 0, 1),
      label: '3D bevel',
      help: 'Gives each cell a raised, shiny edge like a button. 0 = flat cells.',
    },
    uLifeFlash: {
      ...pct(0, 0, 1),
      label: 'New cell flash',
      help: 'Cells that were just born light up white for a moment. 0 = no flash.',
    },
    uLifeAgeHue: {
      ...pct(0, 0, 1),
      label: 'Age rainbow',
      help: 'Older cells shift further through the colors, so long-lived groups stand out. 0 = normal colors.',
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
    uniform float uRound;
    uniform float uGlow;
    uniform float uAspect;
    uniform vec2 uResolution;
    uniform float uLifeShape;
    uniform float uLifeGap;
    uniform float uLifeHollow;
    uniform float uLifeGrid;
    uniform float uLifeBevel;
    uniform float uSurfShine;
    uniform float uLifeFlash;
    uniform float uLifeAgeHue;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    float boxDist(vec2 f, vec2 hb, float r) {
      vec2 q = abs(f) - (hb - r);
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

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
      float hs = 0.42 * mix(0.55, 1.0, max(alive, trail)) * uLifeGap;
      float d;
      if (uLifeShape < 0.5) {
        d = boxDist(f, vec2(hs), r);
      } else if (uLifeShape < 1.5) {
        d = length(f) - hs;
      } else if (uLifeShape < 2.5) {
        d = (abs(f.x) + abs(f.y)) * 0.7071 - hs * 0.78;
      } else {
        float arm = hs * 0.36;
        d = min(boxDist(f, vec2(hs, arm), arm * 0.4), boxDist(f, vec2(arm, hs), arm * 0.4));
      }
      // Close up (past 3.2x, slider 75) the edge gets thinner in the cell, so it stays as sharp on screen,
      // and the glow ends at the cell's border instead of being cut off there.
      float soft = 0.04;
      float halo = exp(-max(d, 0.0) * 7.0);
      if (zoom > 3.2) {
        soft = min(0.04, max(0.128 / zoom, 0.6 * size.y / (zoom * uResolution.y)));
        halo *= 1.0 - smoothstep(0.3, 0.5, max(abs(f.x), abs(f.y))) * smoothstep(3.2, 8.0, zoom);
      }
      float shape = 1.0 - smoothstep(-soft, soft, d);
      if (uLifeHollow > 0.001) {
        shape = mix(shape, shape * smoothstep(-0.14, -0.09, d), uLifeHollow);
      }

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float hue = colorLook(age, p, uTime * 0.05, age * 0.8 + uTime * 0.015);
      if (uLifeAgeHue > 0.001) hue += age * uLifeAgeHue * 2.5;
      vec3 ink = namedPalette(hue, uPalette);
      vec3 col = vec3(0.0);
      col += ink * shape * alive * 1.1;
      col += ink * shape * trail * (1.0 - alive) * 0.45;
      col += ink * halo * trail * uGlow * 0.35;

      if (uLifeBevel > 0.001) {
        // Light from the top-left: lit edges brighten, far edges darken, plus a small shine.
        float rim = smoothstep(-0.16, -0.02, d);
        float facing = dot(normalize(f + 1e-4), vec2(-0.7071, 0.7071));
        float shade = 1.0 + uLifeBevel * rim * facing * 0.9;
        float shine = pow(max(0.0, 1.0 - length(f - vec2(-0.14, 0.14)) * 4.5), 2.0);
        col = col * shade + vec3(shine) * uSurfShine * uLifeBevel * shape * max(alive, trail * 0.5) * 0.6;
      }
      if (uLifeFlash > 0.001) {
        float born = alive * (1.0 - smoothstep(0.0, 0.07, age));
        col += vec3(1.0, 0.96, 0.88) * shape * born * uLifeFlash * 1.2;
      }
      if (uLifeGrid > 0.001) {
        float line = smoothstep(0.45, 0.5, max(abs(f.x), abs(f.y)));
        col += mix(vec3(0.22, 0.24, 0.3), ink * 0.5, 0.4) * line * uLifeGrid;
      }
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
