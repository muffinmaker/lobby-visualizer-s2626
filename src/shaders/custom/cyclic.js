import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';

// Cyclic cellular automaton: every cell takes on the next colour in a loop once
// enough neighbours already have it, which grows spirals and waves. Visualizer
// steps the grid (see src/cellSims.js); R = state, G = flash when a cell moved on.
// Between two steps (uStatePhase 0 to 1) a cell's new color grows from its middle over the
// old one, so slow speeds flow instead of jumping. uCyclicNew picks another way to arrive, and
// uCyclicSmoother lets it take up to four steps, so several colors can be on their way at once.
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
    uCyclicNew: {
      ...choice(0, 'New squares', ['Grow', 'Pop in', 'Bounce', 'Fade in', 'Grow and fade']),
      help: 'How a square gets its new color. Grow is the normal look: from small to full size. Pop in snaps up at its own moment, Bounce drops in and hops, Fade in goes from see-through to solid. Easiest to see with a low Speed or big cells. Calm turns Pop in and Bounce into Grow.',
    },
    uCyclicSmoother: {
      ...pct(0, 0, 1),
      label: 'Smoother steps',
      help: 'Gives each new square more time, up to four steps, so the next ones start before it is done and the picture flows. 0 = one step, the normal look. Helps most at higher Speed.',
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
    uniform float uCyclicNew;
    uniform float uCyclicSmoother;
    uniform float uCyclicShape;
    uniform float uCyclicSmooth;
    uniform float uCyclicStill;
    uniform float uCyclicBorders;
    uniform float uCyclicGrid;
    uniform float uCyclicBevel;
    uniform float uSurfShine;
    uniform sampler2D uState;
    uniform vec2 uStateTexel;
    uniform sampler2D uStatePrev;
    uniform float uStatePhase;
    uniform sampler2D uState2Ago;
    uniform sampler2D uState3Ago;
    uniform sampler2D uState4Ago;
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

    // The grid 0 to 4 steps ago.
    vec4 gridAgo(int steps, vec2 at) {
      if (steps == 0) return texture2D(uState, at);
      if (steps == 1) return texture2D(uStatePrev, at);
      if (steps == 2) return texture2D(uState2Ago, at);
      if (steps == 3) return texture2D(uState3Ago, at);
      return texture2D(uState4Ago, at);
    }

    // How far (0 to 1) the change made that many steps ago has come. Normally only the newest
    // one is still going on; Smoother steps gives each up to four steps.
    float progress(int steps) {
      float t = clamp((uStatePhase + float(steps)) / (1.0 + 3.0 * uCyclicSmoother), 0.0, 1.0);
      return mix(t, t * t * (3.0 - 2.0 * t), min(uCyclicSmoother * 3.0, 1.0));
    }

    float stateOf(vec4 t) {
      return t.b > 0.5 ? -1.0 : t.r;
    }

    // Colour of a whole cell, fading from the steps before to the newest one.
    vec3 blendedColor(vec2 at, vec2 p) {
      if (uCyclicSmoother < 0.001) { // only the newest change is still going on: two grids do
        vec3 now = cellColor(texture2D(uState, at), p, 1.0);
        if (uStatePhase > 0.999) return now;
        return mix(cellColor(texture2D(uStatePrev, at), p, 1.0), now, uStatePhase);
      }
      vec3 col = vec3(0.0);
      float solid = 0.0;
      // From the newest down, stopping once nothing older can show through.
      for (int k = 0; k <= 4; k++) {
        if (solid > 0.999) break;
        float t = k > 3 ? 1.0 : progress(k);
        if (t > 0.999) t = 1.0;
        col += cellColor(gridAgo(k, at), p, 1.0) * t * (1.0 - solid);
        solid += t * (1.0 - solid);
      }
      return col;
    }

    // 1 where this cell and the one at offset o have different colours, faded between steps.
    float differs(vec2 cell, vec2 o) {
      vec2 here = (cell + 0.5) * uStateTexel;
      vec2 there = (cell + o + 0.5) * uStateTexel;
      if (uCyclicSmoother < 0.001) {
        float now = step(0.01, abs(stateOf(texture2D(uState, there)) - stateOf(texture2D(uState, here))));
        if (uStatePhase > 0.999) return now;
        return mix(step(0.01, abs(stateOf(texture2D(uStatePrev, there)) - stateOf(texture2D(uStatePrev, here)))), now, uStatePhase);
      }
      float d = 0.0;
      float solid = 0.0;
      for (int k = 0; k <= 4; k++) {
        if (solid > 0.999) break;
        float t = k > 3 ? 1.0 : progress(k);
        if (t > 0.999) t = 1.0;
        d += step(0.01, abs(stateOf(gridAgo(k, there)) - stateOf(gridAgo(k, here)))) * t * (1.0 - solid);
        solid += t * (1.0 - solid);
      }
      return d;
    }

    // Falls to full size, then hops twice, each time lower.
    float bounce(float t) {
      if (t < 0.3636) return 7.5625 * t * t;
      if (t < 0.7273) return 7.5625 * (t - 0.5455) * (t - 0.5455) + 0.75;
      if (t < 0.9091) return 7.5625 * (t - 0.8182) * (t - 0.8182) + 0.9375;
      return 7.5625 * (t - 0.9545) * (t - 0.9545) + 0.9844;
    }

    // Each cell pops at its own moment: up fast, a quick dip, and back to full size.
    float pop(float t, vec2 cell) {
      float start = 0.6 * fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      t = clamp((t - start) / 0.4, 0.0, 1.0);
      return t < 0.35 ? sin(t / 0.35 * 1.5708) : 1.0 - 0.3 * sin((t - 0.35) / 0.65 * 3.14159) * (1.0 - t);
    }

    // Width of a cell's soft edge. Close up (past 3.2x, slider 75) it gets thinner in the cell, so it
    // stays as sharp on screen.
    float edgeSoft(float cellsPerPixel) {
      return min(0.04, max(0.128 / max(uZoom, 0.3), cellsPerPixel));
    }

    // How much of a cell's new colour covers this spot when its change is t (0 to 1) done.
    float arrive(float t, vec2 f, vec2 cell, float cellsPerPixel) {
      if (uCyclicNew > 2.5 && uCyclicNew < 3.5) return t;
      float size = t;
      if (uCyclicNew > 0.5 && uCyclicNew < 1.5) size = pop(t, cell);
      else if (uCyclicNew > 1.5 && uCyclicNew < 2.5) size = bounce(t);
      float q = max(abs(f.x), abs(f.y));
      float full = 0.5;
      if (uCyclicShape > 1.5) {
        q = (abs(f.x) + abs(f.y)) * 0.7071;
        full = 0.36;
      } else if (uCyclicShape > 0.5) {
        q = length(f);
        full = 0.45;
      }
      float soft = max(edgeSoft(cellsPerPixel), cellsPerPixel); // about one screen pixel
      float reach = mix(-0.5 * soft, full + 0.5 * soft, size);
      float cover = clamp((reach - q) / soft + 0.5, 0.0, 1.0);
      return uCyclicNew > 3.5 ? cover * t : cover;
    }

    void main() {
      float zoom = max(uZoom, 0.3);
      vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(uPanX, uPanY) * 0.02;
      vec2 size = 1.0 / uStateTexel;
      vec2 g = uv * size;
      float cellsPerPixel = fwidth(g.y);
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      vec2 at = (cell + 0.5) * uStateTexel;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float edge = mix(1.0, 1.0 - smoothstep(0.35, 0.5, max(abs(f.x), abs(f.y))), 0.35);

      // The colours of the last steps on top of each other, from the newest down, until one
      // covers this spot. Cells that kept their colour fade their glow. Settled cells stay dim; the moving wave fronts light up.
      vec3 col = vec3(0.0);
      float solid = 0.0;
      vec4 s = texture2D(uState, at);
      vec4 top = s;
      if (uCyclicSmoother < 0.001) {
        // Only the newest change is still going on, so two grids are enough.
        float grown = 1.0;
        vec4 was = s;
        if (uStatePhase < 0.999) {
          was = texture2D(uStatePrev, at);
          grown = uStatePhase;
          if (abs(stateOf(s) - stateOf(was)) > 0.01) grown = arrive(uStatePhase, f, cell, cellsPerPixel);
        }
        if (grown > 0.0) col += cellColor(s, p, edge) * grown;
        if (grown < 1.0) col += cellColor(was, p, edge) * (1.0 - grown);
        if (grown <= 0.5) top = was;
      } else for (int k = 0; k <= 4; k++) {
        float grown = 1.0;
        vec4 below = s;
        float t = k > 3 ? 1.0 : progress(k);
        if (t < 0.999) {
          below = gridAgo(k + 1, at);
          // Cells that kept their colour fade their glow; changed ones get the new colour.
          grown = t;
          if (abs(stateOf(s) - stateOf(below)) > 0.01) grown = arrive(t, f, cell, cellsPerPixel);
        }
        if (grown > 0.0) col += cellColor(s, p, edge) * grown * (1.0 - solid);
        if (solid <= 0.5) top = grown > 0.5 ? s : below;
        solid += grown * (1.0 - solid);
        if (solid > 0.999) break;
        s = below;
      }
      float hue = colorLook(top.r, p, uTime * 0.05, top.r + uTime * 0.01);
      vec3 ink = namedPalette(hue, uPalette);
      float filled = 1.0 - step(0.5, top.b);

      if (uCyclicShape > 0.5) {
        float d = uCyclicShape < 1.5 ? length(f) - 0.42 : (abs(f.x) + abs(f.y)) * 0.7071 - 0.33;
        float soft = edgeSoft(cellsPerPixel);
        col *= 1.0 - smoothstep(-soft, 0.75 * soft, d);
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
        col = col * (1.0 + uCyclicBevel * rim * facing * 0.9) + ink * shine * uSurfShine * uCyclicBevel * 0.35 * filled;
      }
      if (uCyclicBorders > 0.001) {
        float line = 0.0;
        if (f.x > 0.36) line = max(line, smoothstep(0.36, 0.5, f.x) * differs(cell, vec2(1.0, 0.0)));
        if (f.x < -0.36) line = max(line, smoothstep(0.36, 0.5, -f.x) * differs(cell, vec2(-1.0, 0.0)));
        if (f.y > 0.36) line = max(line, smoothstep(0.36, 0.5, f.y) * differs(cell, vec2(0.0, 1.0)));
        if (f.y < -0.36) line = max(line, smoothstep(0.36, 0.5, -f.y) * differs(cell, vec2(0.0, -1.0)));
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
