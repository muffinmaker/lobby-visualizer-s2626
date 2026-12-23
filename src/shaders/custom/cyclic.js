import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';

// Cyclic cellular automaton: every cell takes on the next colour in a loop once
// enough neighbours already have it, which grows spirals and waves. Visualizer
// steps the grid (see src/cellSims.js); R = state, G = flash when a cell moved on.
// Between two steps (uStatePhase 0 to 1) a cell's new color grows from its middle over the
// old one, so slow speeds flow instead of jumping.
// The uCyclic* looks below all start off, so older presets draw exactly as before.
export default {
  id: 'cyclic',
  label: 'Cyclic',
  simulation: 'cyclic',
  uniforms: {
    uCyclicDrop: {
      ...choice(0, 'Drop shape', ['Circle', 'Mixed', 'Square', 'Diamond', 'Triangle', 'Star', 'Heart', 'Ring', 'Cross']),
      help: 'The shape of the fresh bursts of cells (Seed drops sets how often they land). Circle is the normal look; Mixed picks a new shape each time.',
    },
    uCyclicShape: {
      ...choice(0, 'Cell shape', ['Squares', 'Dots', 'Diamonds']),
      help: 'How each cell is drawn. Squares is the normal look.',
    },
    uCyclicSmooth: {
      ...pct(0, 0, 1),
      label: 'Smooth blend',
      help: 'Blends neighbouring cells into soft, flowing color instead of blocks. 0 = sharp cells.',
    },
    uCyclicStill: {
      ...pct(0, 0, 1),
      label: 'Light up still cells',
      help: 'Makes the cells that are not changing brighter, so the whole screen is colored. 0 = only the moving waves glow.',
    },
    uCyclicBorders: {
      ...pct(0, 0, 1),
      label: 'Color borders',
      help: 'Draws bright lines where two different colors meet, like a map. 0 = no lines.',
    },
    uCyclicGrid: {
      ...pct(0, 0, 1),
      label: 'Grid lines',
      help: 'Shows faint lines between all cells, like graph paper. 0 = no lines.',
    },
    uCyclicBevel: {
      ...pct(0, 0, 1),
      label: '3D bevel',
      help: 'Gives each cell a raised, shiny edge like a tile. 0 = flat cells.',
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
    uniform float uGlow;
    uniform float uAspect;
    uniform float uCyclicShape;
    uniform float uCyclicSmooth;
    uniform float uCyclicStill;
    uniform float uCyclicBorders;
    uniform float uCyclicGrid;
    uniform float uCyclicBevel;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    uniform sampler2D uStatePrev;
    uniform float uStatePhase;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    // Colour of one cell. edge darkens it towards its rim (1 = no darkening).
    vec3 cellColor(vec4 s, vec2 p, float edge) {
      float hue = colorLook(s.r, p, uTime * 0.05, s.r + uTime * 0.01);
      vec3 ink = namedPalette(hue, uPalette);
      float filled = 1.0 - step(0.5, s.b);
      float base = 0.16 + 0.64 * uCyclicStill;
      vec3 col = ink * (base + (1.0 - base) * s.g) * edge * filled;
      col += ink * s.g * s.g * uGlow * 0.5 * filled;
      return col;
    }

    // Colour of a whole cell, fading from the step before to the newest one.
    vec3 blendedColor(vec2 at, vec2 p) {
      vec3 now = cellColor(texture2D(uState, at), p, 1.0);
      if (uStatePhase > 0.999) return now;
      return mix(cellColor(texture2D(uStatePrev, at), p, 1.0), now, uStatePhase);
    }

    float stateOf(vec4 t) {
      return t.b > 0.5 ? -1.0 : t.r;
    }

    // 1 where this cell and the one at offset o have different colours, faded between steps.
    float differs(vec2 cell, vec2 o, float now, float was) {
      vec2 at = (cell + o + 0.5) * uStateTexel;
      float d = step(0.01, abs(stateOf(texture2D(uState, at)) - now));
      if (uStatePhase > 0.999) return d;
      return mix(step(0.01, abs(stateOf(texture2D(uStatePrev, at)) - was)), d, uStatePhase);
    }

    void main() {
      float zoom = max(uZoom, 0.3);
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      vec2 size = 1.0 / uStateTexel;
      vec2 g = uv * size;
      float cellsPerPixel = fwidth(g.y);
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      vec4 s = texture2D(uState, (cell + 0.5) * uStateTexel);
      vec4 was = s;
      float grown = 1.0;
      if (uStatePhase < 0.999) {
        was = texture2D(uStatePrev, (cell + 0.5) * uStateTexel);
        // Cells that kept their colour fade their glow; changed ones grow the new colour.
        grown = uStatePhase;
        if (abs(stateOf(s) - stateOf(was)) > 0.01) {
          float q = max(abs(f.x), abs(f.y));
          float full = 0.5;
          if (uCyclicShape > 1.5) {
            q = (abs(f.x) + abs(f.y)) * 0.7071;
            full = 0.36;
          } else if (uCyclicShape > 0.5) {
            q = length(f);
            full = 0.45;
          }
          float soft = max(0.04, cellsPerPixel); // about one screen pixel
          float reach = mix(-0.5 * soft, full + 0.5 * soft, uStatePhase);
          grown = clamp((reach - q) / soft + 0.5, 0.0, 1.0);
        }
      }

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      vec4 top = grown > 0.5 ? s : was;
      float hue = colorLook(top.r, p, uTime * 0.05, top.r + uTime * 0.01);
      vec3 ink = namedPalette(hue, uPalette);
      float edge = mix(1.0, 1.0 - smoothstep(0.35, 0.5, max(abs(f.x), abs(f.y))), 0.35);
      // Settled cells stay dim; the moving wave fronts light up.
      float filled = 1.0 - step(0.5, top.b);
      vec3 col = vec3(0.0);
      if (grown > 0.0) col += cellColor(s, p, edge) * grown;
      if (grown < 1.0) col += cellColor(was, p, edge) * (1.0 - grown);

      if (uCyclicShape > 0.5) {
        float d = uCyclicShape < 1.5 ? length(f) - 0.42 : (abs(f.x) + abs(f.y)) * 0.7071 - 0.33;
        col *= 1.0 - smoothstep(-0.04, 0.03, d);
      }
      if (uCyclicSmooth > 0.001) {
        // Bilinear blend of the four nearest cell colours.
        vec2 gb = g - 0.5;
        vec2 c0 = floor(gb);
        vec2 w = smoothstep(0.0, 1.0, fract(gb));
        vec3 a = blendedColor((c0 + 0.5) * uStateTexel, p);
        vec3 b = blendedColor((c0 + vec2(1.5, 0.5)) * uStateTexel, p);
        vec3 c = blendedColor((c0 + vec2(0.5, 1.5)) * uStateTexel, p);
        vec3 e = blendedColor((c0 + 1.5) * uStateTexel, p);
        col = mix(col, mix(mix(a, b, w.x), mix(c, e, w.x), w.y), uCyclicSmooth);
      }
      if (uCyclicBevel > 0.001) {
        float rim = smoothstep(0.3, 0.48, max(abs(f.x), abs(f.y)));
        float facing = dot(normalize(f + 1e-4), vec2(-0.7071, 0.7071));
        float shine = pow(max(0.0, 1.0 - length(f - vec2(-0.15, 0.15)) * 4.0), 2.0);
        col = col * (1.0 + uCyclicBevel * rim * facing * 0.9) + ink * shine * uCyclicBevel * 0.35 * filled;
      }
      if (uCyclicBorders > 0.001) {
        float now = stateOf(s);
        float old = stateOf(was);
        float line = 0.0;
        if (f.x > 0.36) line = max(line, smoothstep(0.36, 0.5, f.x) * differs(cell, vec2(1.0, 0.0), now, old));
        if (f.x < -0.36) line = max(line, smoothstep(0.36, 0.5, -f.x) * differs(cell, vec2(-1.0, 0.0), now, old));
        if (f.y > 0.36) line = max(line, smoothstep(0.36, 0.5, f.y) * differs(cell, vec2(0.0, 1.0), now, old));
        if (f.y < -0.36) line = max(line, smoothstep(0.36, 0.5, -f.y) * differs(cell, vec2(0.0, -1.0), now, old));
        col = mix(col, vec3(0.95) + ink * 0.15, line * uCyclicBorders);
      }
      if (uCyclicGrid > 0.001) {
        float line = smoothstep(0.45, 0.5, max(abs(f.x), abs(f.y)));
        col += mix(vec3(0.22, 0.24, 0.3), ink * 0.5, 0.4) * line * uCyclicGrid;
      }
      col *= 1.0 + uBloom * 0.2;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
