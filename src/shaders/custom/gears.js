import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Layers of interlocking metal gears. Neighbors turn opposite ways and their teeth really mesh.
export default {
  id: 'gears',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Clockwork',
  uniforms: {
    uGearsJewels: {
      ...pct(0, 0, 1), label: 'Jewels',
      help: 'Puts a glowing jewel in the middle of each gear, like in a fine watch. 0 = plain axles.',
    },
    uGearsTick: {
      ...pct(0, 0, 1), label: 'Ticking',
      help: 'The gears move in small steps like a clock instead of turning evenly. Calm keeps them turning evenly.',
    },
    uGearsSteam: {
      ...pct(0, 0, 1), label: 'Steam',
      help: 'Warm steam drifts between the gears. 0 = none.',
    },
    uGearsEngrave: {
      ...pct(0, 0, 1), label: 'Engraving',
      help: 'Cuts fine watchmaker lines into the metal. 0 = smooth.',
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
    uniform float uAspect;
    uniform float uGlow;
    uniform float uTeeth;
    uniform float uGearSize;
    uniform float uGearLayers;
    uniform float uGearCount;
    uniform float uGearMetal;
    uniform float uGearShine;
    uniform float uSpin;
    uniform float uGearsJewels;
    uniform float uGearsTick;
    uniform float uGearsSteam;
    uniform float uGearsEngrave;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float T;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    float gearTurn;
    float teeth;

    // Distance to the edge of a gear (inside is below 0), before the holes are cut.
    float gearEdge(float r, float a, float rot) {
      float tooth = cos((a - rot) * teeth);
      float high = 1.15 / teeth;
      return r - 0.5 - high * clamp(tooth * 1.9, -1.0, 1.0);
    }

    // The gear in this cell of the grid. Teeth of 4, 8, 12… keep all four neighbors in step.
    void gearAt(vec2 g, float layer, out vec2 d, out float rot, out vec2 rnd, out float there) {
      vec2 cell = floor(g);
      d = fract(g) - 0.5;
      float odd = mod(cell.x + cell.y, 2.0);
      rot = odd < 0.5 ? gearTurn : -gearTurn + 3.14159 / teeth;
      rnd = hash2(cell + layer * 37.0 + uLifeKind * 3.0);
      there = step(rnd.x, uGearCount);
    }

    // One layer: color, how solid it is, and how high the surface stands.
    vec4 gearLayer(vec2 g, float layer, float px0) {
      vec4 best = vec4(0.0);
      // Teeth reach into the next cell, so look there too.
      vec2 near = sign(fract(g) - 0.5);
      for (int k = 0; k < 3; k++) {
        vec2 step1 = k == 0 ? vec2(0.0) : k == 1 ? vec2(near.x, 0.0) : vec2(0.0, near.y);
        vec2 d, rnd;
        float rot, there;
        gearAt(g + step1, layer, d, rot, rnd, there);
        if (there < 0.5) continue;
        d -= step1;
        // Life cycle: gears are put in one by one, and taken out again when they are worn.
        float part = lifePart(0.9 * pow(fract(rnd.x * 13.7 + uLifeSeed), 1.8), fract(rnd.y * 7.3 + uLifeSeed));
        if (part < 0.02) continue;
        d /= part;
        float px = px0 / part;
        float r = length(d);
        if (r > 0.5 + 1.15 / teeth + px) continue; // past the tips of the teeth
        float a = atan(d.y, d.x);
        float edge = gearEdge(r, a, rot);
        if (edge > px) continue;
        // Openings between the spokes, or round holes.
        float spokes = 3.0 + floor(rnd.y * 4.0);
        float wedge = TAU / spokes;
        float sa = abs(mod(a - rot + wedge * 0.5, wedge) - wedge * 0.5);
        float hole = 1.0;
        if (rnd.y < 0.55) {
          float bar = 0.045 - r * sin(min(sa, 1.5));
          hole = max(max(0.17 - r, r - 0.375), bar);
        } else if (rnd.y < 0.85) {
          vec2 c = vec2(cos(sa), sin(sa)) * r - vec2(cos(wedge * 0.5), sin(wedge * 0.5)) * 0.27;
          hole = length(c) - 0.085;
        }
        float metal = smoothstep(px, -px, edge) * smoothstep(-px, px, hole);
        if (metal < 0.01) continue;
        // Turned metal: light runs out from the middle in soft fans.
        float lamp = a - 0.9 + layer * 0.5;
        float fan = pow(abs(cos(lamp)), 8.0) + 0.5 * pow(abs(cos(lamp * 1.0 + 1.25)), 14.0);
        float lathe = 1.0 - 0.06 * uGearMetal + 0.06 * uGearMetal * sin(r * 260.0 + rnd.x * 9.0);
        float bevel = smoothstep(0.022, 0.0, -edge) + smoothstep(0.018, 0.0, hole);
        float face = dot(d / max(r, 0.001), vec2(-0.6, 0.8));
        float groove = smoothstep(0.008, 0.002, abs(r - 0.405)) + smoothstep(0.008, 0.002, abs(r - 0.15));
        float hue = colorLook(rnd.x, g * 0.3, T * 0.05, rnd.x * 0.9 + layer * 0.17);
        vec3 paint = namedPalette(hue, uPalette);
        vec3 raw = mix(vec3(0.72, 0.5, 0.24), vec3(0.62, 0.65, 0.7), step(0.55, fract(rnd.x * 7.0)));
        raw = mix(raw, vec3(0.7, 0.36, 0.22), step(0.8, fract(rnd.y * 5.0)));
        vec3 ink = mix(paint * paint * 0.95, raw, uGearMetal);
        if (uLifeTired > 0.0) {
          float rust = noise1(a * 3.0 + rnd.x * 40.0) * 0.5 + noise1(r * 23.0 + a * 1.5 + rnd.y * 30.0) * 0.5;
          ink = mix(ink, vec3(0.42, 0.17, 0.06) * (0.6 + 0.8 * rust), uLifeTired * smoothstep(0.75 - 0.6 * uLifeTired, 0.85, rust + 0.25 * rnd.x));
        }
        vec3 col = ink * lathe * (mix(0.62, 0.3 + 0.25 * (1.0 - surfShine), uGearMetal) + uGearShine * surfShine * mix(0.4, 0.75, uGearMetal) * fan) + vec3(1.0, 0.95, 0.85) * fan * fan * 0.2 * uGearShine * surfShine;
        col *= 1.0 - groove * 0.45;
        col += (ink * 0.6 + 0.25) * bevel * face * 0.75 * (0.4 + 0.6 * surfShine);
        if (uSurfTexture > 0.5) {
          // The material turns with the gear, the light stays where it is.
          float cr = cos(rot), sr = sin(rot);
          mat2 turn = mat2(cr, sr, -sr, cr);
          vec4 look = surfLook((d * turn + rnd * 9.0) * 14.0, px * 14.0);
          look.xy = turn * look.xy;
          col = surfPaint(col) * surfRelief(look.xy);
        }
        if (uGearsEngrave > 0.001) {
          float cut = sin(r * 95.0 + 3.0 * sin((a - rot) * 12.0)) * sin(r * 95.0 - 3.0 * sin((a - rot) * 12.0));
          col *= 1.0 + 0.55 * uGearsEngrave * cut * step(r, 0.4) * step(0.15, r);
        }
        // Axle with a slot, or a jewel.
        float axle = smoothstep(px, -px, r - 0.085);
        float slot = smoothstep(px, -px, abs(r * sin(a - rot)) - 0.012) * step(r, 0.066);
        vec3 pin = mix(ink * 0.5, vec3(0.85), 0.35) * (0.5 + 0.55 * dot(d, vec2(-0.6, 0.8)) / 0.085) * (1.0 - slot * 0.8);
        if (uGearsJewels > 0.001) {
          vec3 gem = namedPalette(hue + 0.45, uPalette);
          float cutGem = 0.6 + 0.4 * cos(floor((a + 3.14159) / TAU * 8.0) * 2.4 + T * 0.4);
          vec3 stone = gem * (0.45 + cutGem + 0.9 * smoothstep(0.03, 0.0, length(d - vec2(-0.025, 0.03))));
          pin = mix(pin, stone, uGearsJewels);
          col += gem * exp(-r * 13.0) * 0.6 * uGearsJewels * (0.5 + uGlow);
        }
        col = mix(col, pin, axle);
        best = vec4(mix(best.rgb, col, metal), max(best.a, metal));
      }
      return best;
    }

    // Is there metal here? A cheaper look, for the shadow it throws on the layer below.
    float gearShadow(vec2 g, float layer) {
      vec2 d, rnd;
      float rot, there;
      gearAt(g, layer, d, rot, rnd, there);
      float part = lifePart(0.9 * pow(fract(rnd.x * 13.7 + uLifeSeed), 1.8), fract(rnd.y * 7.3 + uLifeSeed));
      float r = length(d) / max(part, 0.01);
      return there * smoothstep(0.56, 0.42, r) * mix(1.0, 0.55, step(rnd.y, 0.55) * step(0.17, r) * step(r, 0.375));
    }

    void main() {
      surfStart();
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      teeth = max(4.0 * floor(uTeeth / 4.0 + 0.5), 8.0);
      float t = T * uSpin * 0.5;
      if (uGearsTick > 0.001) {
        float beat = t * 4.0;
        float f = fract(beat);
        float jump = floor(beat) + smoothstep(0.0, 0.25, f) + 0.1 * sin(f * 26.0) * exp(-f * 9.0) * smoothstep(0.0, 0.2, f);
        t = mix(t, jump / 4.0, uGearsTick);
      }
      vec3 glow = namedPalette(0.1 + T * 0.006, uPalette);
      vec3 col = vec3(0.012, 0.011, 0.014) + glow * 0.09 * uGlow * exp(-dot(p, p) * 2.0);
      float solid = 0.0; // where there is metal, for use as a layer
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        if (fi >= uGearLayers) break;
        // From the back to the front: nearer gears are bigger and brighter.
        float depth = uGearLayers - 1.0 - fi;
        float scale = 1.0 / (uGearSize * pow(0.72, depth));
        float ca = cos(fi * 0.55 + 0.2), sa = sin(fi * 0.55 + 0.2);
        vec2 g = mat2(ca, sa, -sa, ca) * p * scale + vec2(fi * 3.37 + 0.5, fi * 5.71 + 0.5);
        gearTurn = t * (fi == 1.0 || fi == 3.0 ? -1.0 : 1.0) * (1.0 + depth * 0.35);
        col *= 1.0 - 0.68 * gearShadow(g + vec2(-0.05, 0.08), fi);
        vec4 one = gearLayer(g, fi, max(fwidth(p.y) * scale, 0.0005));
        col = mix(col, one.rgb * pow(0.55, depth), one.a);
        solid = mix(solid, 1.0, one.a);
        if (uGearsSteam > 0.001) {
          vec2 s = p * 3.0 + vec2(fi * 4.0 + T * 0.05, -T * 0.16);
          float puff = noise1(s.x + sin(s.y * 1.3) * 1.2) * noise1(s.y * 1.1 + sin(s.x * 1.7 + fi) + 7.0);
          col += (glow * 0.4 + 0.3) * puff * puff * uGearsSteam * 0.4;
        }
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, solid);
    }
  `,
};
