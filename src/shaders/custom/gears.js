import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Layers of interlocking metal gears. Neighbors turn opposite ways and their teeth really mesh.
//
// Everything stands on a grid of small gears with radius 0.5. A block of 3 x 3 of them can make room for something
// else (blockAt), and all of it fits the small gears around it, because every tooth is equally big: a wheel with
// radius R has 2 * R * uTeeth of them. That is always a whole number, as uTeeth goes in steps of 4.
//   Big and small    a wheel of three gears wide, or one of two wide with four little ones around it
//   Planet gears     a ring with teeth inside and outside; planets travel round a sun in it
//   Oval gears       two that are not round. The distance between their middles never changes, so one has to
//                    speed up while the other slows down.
//   Straight gears   a long bar with teeth (a rack) that slides through the picture, with wheels on it
// Looks from before Dec 2026 have these four at 0, and then this draws exactly what it drew before.

// Not-round gears: r = p / (1 - e cos(n a)), for n = 1 an ellipse that turns around one of its focus points.
// Two of the same roll on each other without slipping. Teeth go by the length along the edge: size * a, plus a few waves.
const OVAL_SIZE = 0.625; // as long around as a wheel with this radius
const OVALS = [[1, 0.36], [2, 0.24], [3, 0.15]].map(([n, e]) => {
  const steps = 720;
  const waves = [0, 0, 0, 0];
  for (let i = 0; i < steps; i += 1) {
    const u = (i / steps) * 2 * Math.PI;
    const r = 1 / (1 - e * Math.cos(u));
    const length = Math.hypot(r, r * r * e * n * Math.sin(u));
    waves.forEach((_, k) => { waves[k] += (length * Math.cos(k * u) * (k ? 2 : 1)) / steps; });
  }
  const p = OVAL_SIZE / waves[0];
  return { n, e, p, half: p / (1 - e * e), waves: waves.slice(1).map((wave, k) => (wave * p) / ((k + 1) * n)) };
});
const num = (value) => value.toFixed(6);
const OVAL_GLSL = OVALS.map(({ n, e, p, half, waves }, i) => `${i ? 'else ' : ''}${i < 2 ? `if (kind < ${i + 1}.0) ` : ''}{
        n = ${num(n)}; e = ${num(e)}; p = ${num(p)}; far = ${num(half)}; waves = vec3(${waves.map(num).join(', ')});
      }`).join(' ');

// How suddenly one thing makes room for another (see share() in the shader): while a slider moves, and at rest.
const SOFT = 25;
const CRISP = 1e5;
const MIX_KEYS = ['uGearMix', 'uGearPlanets', 'uGearOvals', 'uGearRacks'];

export default {
  id: 'gears',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Clockwork',
  fed: ['uGearCrisp'],
  frame(u) {
    const crisp = u.uGearCrisp;
    const now = MIX_KEYS.map((key) => u[key].value).join();
    if (!crisp.value) crisp.value = CRISP; // the first picture
    else if (now !== crisp.last) crisp.value = Math.max(crisp.value * 0.8, SOFT);
    else crisp.value = Math.min(crisp.value * 1.1, CRISP);
    crisp.last = now;
  },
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
    uniform float uGearMix;
    uniform float uGearPlanets;
    uniform float uGearOvals;
    uniform float uGearRacks;
    uniform float uGearCrisp;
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

    float high;   // half as high as a tooth
    bool special; // is there anything else than small gears?

    // A share of the blocks, picked by its random number h. While a slider moves, one thing shrinks away and the
    // next one grows in its place. At rest uGearCrisp is high, and nothing is left halfway.
    float share(float amount, float h) { return clamp((amount * 1.04 - 0.02 - h) * uGearCrisp + 0.5, 0.0, 1.0); }

    // What stands in this block of 3 x 3: 0 small gears, 1 big and small, 2 planet gears, 3 ovals, 4 a rack.
    // full: how much of its size it has.
    void blockAt(vec2 block, float layer, out float what, out float full, out vec2 rnd) {
      what = 0.0;
      full = 1.0;
      rnd = vec2(0.0);
      if (!special) return;
      float other = layer * 37.0 + uLifeKind * 3.0;
      rnd = hash2(block + other + 11.0);
      vec2 pick = hash2(block + other + 53.0);
      float rack = share(uGearRacks, hash1(block.y * 1.37 + other + 5.0));
      float oval = share(uGearOvals, pick.x);
      float planet = share(uGearPlanets, pick.y);
      float big = share(uGearMix, hash1(pick.x * 7.0 + pick.y));
      float left = 1.0; // for what comes after it
      if (rack > 0.5) { what = 4.0; full = rack * 2.0 - 1.0; return; }
      left *= 1.0 - 2.0 * rack;
      if (oval > 0.5) { what = 3.0; full = (oval * 2.0 - 1.0) * left; return; }
      left *= 1.0 - 2.0 * oval;
      if (planet > 0.5) { what = 2.0; full = (planet * 2.0 - 1.0) * left; return; }
      left *= 1.0 - 2.0 * planet;
      if (big > 0.5) { what = 1.0; full = (big * 2.0 - 1.0) * left; return; }
      full = left * (1.0 - 2.0 * big);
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

    // Openings between the spokes, or round holes. u: how far out, 0.5 is at the teeth. a: the angle on the wheel.
    float openings(float u, float a, float kind, float more, float rim) {
      if (rim < 0.375 && kind >= 0.55) return 1.0; // the teeth are so deep that round holes would cut them off
      float spokes = 3.0 + floor(kind * 4.0) + more;
      float wedge = TAU / spokes;
      float sa = abs(mod(a + wedge * 0.5, wedge) - wedge * 0.5);
      if (kind < 0.55) {
        float bar = 0.045 - u * sin(min(sa, 1.5));
        return max(max(0.17 - u, u - min(rim, 0.375)), bar);
      }
      if (kind < 0.85) {
        vec2 c = vec2(cos(sa), sin(sa)) * u - vec2(cos(wedge * 0.5), sin(wedge * 0.5)) * 0.27;
        return length(c) - 0.085;
      }
      return 1.0;
    }

    // One piece of metal: its color, and how solid it is. d: from its middle (or from its middle line), r and a: how
    // far and at which angle, u: how far out where 0.5 is at the teeth, rot: how far it has turned, edge: distance to
    // its outline (inside is below 0), hole: distance to its openings, skin: the spot on the material.
    vec4 metalAt(vec2 d, float r, float a, float u, float rot, float edge, float hole, float axleSize, vec2 skin, vec2 rnd, vec2 g, float layer, float px) {
      if (edge > px) return vec4(0.0);
      float metal = smoothstep(px, -px, edge) * smoothstep(-px, px, hole);
      if (metal < 0.01) return vec4(0.0);
      bool turns = axleSize > 0.0;
      axleSize = max(axleSize, 0.001);
      // Turned metal: light runs out from the middle in soft fans.
      float lamp = a - 0.9 + layer * 0.5;
      float fan = pow(abs(cos(lamp)), 8.0) + 0.5 * pow(abs(cos(lamp * 1.0 + 1.25)), 14.0);
      float lathe = 1.0 - 0.06 * uGearMetal + 0.06 * uGearMetal * sin(r * 260.0 + rnd.x * 9.0);
      float bevel = smoothstep(0.022, 0.0, -edge) + smoothstep(0.018, 0.0, hole);
      float face = dot(d / max(r, 0.001), vec2(-0.6, 0.8));
      float groove = smoothstep(0.008, 0.002, abs(u - 0.405)) + smoothstep(0.008, 0.002, abs(u - 0.15));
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
        vec4 look = surfLook((skin * turn + rnd * 9.0) * 14.0, px * 14.0);
        look.xy = turn * look.xy;
        col = surfPaint(col) * surfRelief(look.xy);
      }
      if (uGearsEngrave > 0.001) {
        float cut = sin(r * 95.0 + 3.0 * sin((a - rot) * 12.0)) * sin(r * 95.0 - 3.0 * sin((a - rot) * 12.0));
        col *= 1.0 + 0.55 * uGearsEngrave * cut * step(u, 0.4) * step(0.15, u);
      }
      // Axle with a slot, or a jewel.
      float axle = turns ? smoothstep(px, -px, r - axleSize) : 0.0;
      float slot = smoothstep(px, -px, abs(r * sin(a - rot)) - 0.141 * axleSize) * step(r, 0.776 * axleSize);
      vec3 pin = mix(ink * 0.5, vec3(0.85), 0.35) * (0.5 + 0.55 * dot(d, vec2(-0.6, 0.8)) / axleSize) * (1.0 - slot * 0.8);
      if (turns && uGearsJewels > 0.001) {
        vec3 gem = namedPalette(hue + 0.45, uPalette);
        float cutGem = 0.6 + 0.4 * cos(floor((a + 3.14159) / TAU * 8.0) * 2.4 + T * 0.4);
        vec3 stone = gem * (0.45 + cutGem + 0.9 * smoothstep(0.03, 0.0, length(d - vec2(-0.025, 0.03))));
        pin = mix(pin, stone, uGearsJewels);
        col += gem * exp(-r * 13.0) * 0.6 * uGearsJewels * (0.5 + uGlow);
      }
      col = mix(col, pin, axle);
      return vec4(col, metal);
    }

    // A round gear with the middle at d = 0. size: its radius. more: spokes on top of the usual number.
    vec4 wheel(vec2 d, float size, float rot, float more, vec2 rnd, vec2 g, float layer, float px) {
      float r = length(d);
      if (r > size + high + px) return vec4(0.0); // past the tips of the teeth
      float a = atan(d.y, d.x);
      float edge = r - size - high * clamp(cos((a - rot) * teeth * 2.0 * size) * 1.9, -1.0, 1.0);
      float u = r * 0.5 / size;
      float hole = openings(u, a - rot, rnd.y, more, special ? 0.46 - high * 0.5 / size : 0.375) * 2.0 * size;
      return metalAt(d, r, a, u, rot, edge, hole, min(0.17 * size, 0.13), d, rnd, g, layer, px);
    }

    void over(inout vec4 best, vec4 one) { best = vec4(mix(best.rgb, one.rgb, one.a), max(best.a, one.a)); }

    // Big and small. rot: how far the small gears next to this block have turned.
    vec4 bigAndSmall(vec2 q, float rot, vec2 rnd, vec2 g, float layer, float px) {
      if (rnd.x < 0.5) return wheel(q, 1.5, -(rot + 3.14159265 / teeth) / 3.0, 3.0, rnd, g, layer, px);
      vec4 best = wheel(q, 1.0, rot * 0.5 + 0.78539816, 2.0, rnd, g, layer, px);
      // The little one on this side passes the turning on.
      float side = floor(atan(q.y, q.x) / 1.57079633 + 0.5) * 1.57079633;
      vec2 little = q - 1.25 * vec2(cos(side), sin(side));
      over(best, wheel(little, 0.25, side - 2.0 * rot - TAU / teeth, 0.0, vec2(fract(rnd.x * 5.3 + 0.4), 0.95), g, layer, px));
      return best;
    }

    // Planet gears: the ring is turned from outside, the sun turns the other way, and the planets roll between them.
    // Teeth: sun and planets 3, ring 9 (inside). So sun + 3 rings = 4 times the turning of the arms.
    vec4 planetGears(vec2 q, float rot, vec2 rnd, vec2 g, float layer, float px) {
      float r = length(q);
      if (r > 1.5 + high + px) return vec4(0.0);
      float a = atan(q.y, q.x);
      float ring = -(rot + 3.14159265 / teeth) / 3.0;
      float sun = -11.0 * ring, arms = -2.0 * ring;
      float few = teeth * 0.75;
      vec4 best = vec4(0.0);
      float wedge = rnd.y < 0.5 ? TAU / 3.0 : TAU / 4.0;
      float place = floor((a - arms) / wedge + 0.5) * wedge;
      float at = arms + place;
      vec2 to = vec2(cos(at), sin(at));
      float turned = place + at + 3.14159265 - sun + arms - 3.14159265 / few;
      over(best, wheel(q - 0.75 * to, 0.375, turned, 0.0, vec2(fract(rnd.x * 3.7 + 0.35), 0.62 + 0.2 * rnd.y), g, layer, px));
      over(best, wheel(q, 0.375, sun, 0.0, vec2(fract(rnd.x * 5.9 + 0.6), 0.9), g, layer, px));
      vec2 arm = q - to * clamp(dot(q, to), 0.0, 0.75);
      float ar = length(arm);
      over(best, metalAt(arm, ar, atan(arm.y, arm.x), 0.3, at, ar - 0.065, 1.0, 0.0, q, vec2(0.62, 0.3), g, layer, px));
      over(best, metalAt(q, r, a, 0.3, at, r - 0.13, 1.0, 0.07, q, vec2(0.62, 0.3), g, layer, px));
      if (r > 1.125 - high - px) {
        float inner = few * 3.0 * (a - ring) + few * 3.14159265 + 3.14159265;
        float edge = max(r - 1.5 - high * clamp(cos((a - ring) * teeth * 3.0) * 1.9, -1.0, 1.0), 1.125 + high * clamp(cos(inner) * 1.9, -1.0, 1.0) - r);
        over(best, metalAt(q, r, a, r / 3.0, ring, edge, 1.0, 0.0, q, rnd, g, layer, px));
      }
      return best;
    }

    // One not-round gear. late: where its teeth start.
    vec4 ovalWheel(vec2 d, float rot, float late, float n, float e, float p, vec3 waves, vec2 rnd, vec2 g, float layer, float px) {
      float r = length(d);
      if (r > p / (1.0 - e) + high + px) return vec4(0.0);
      float a = atan(d.y, d.x);
      float b = a - rot;
      float here = 1.0 / (1.0 - e * cos(n * b));
      float along = ${num(OVAL_SIZE)} * b + dot(waves, sin(n * b * vec3(1.0, 2.0, 3.0)));
      float slant = e * n * sin(n * b) * here;
      float edge = (r - p * here) / sqrt(1.0 + slant * slant) - high * clamp(cos(2.0 * teeth * along + late) * 1.9, -1.0, 1.0);
      float u = r * 0.5 / (p * here);
      return metalAt(d, r, a, u, rot, edge, openings(u, b, rnd.y, 0.0, 0.46 - high * 0.5 / (p * here)) * 2.0 * p * here, 0.085, d, rnd, g, layer, px);
    }

    vec4 ovalGears(vec2 q, vec2 rnd, vec2 g, float layer, float px) {
      float n, e, p, far; // far: half the distance between the two
      vec3 waves;
      float kind = rnd.x * 3.0;
      ${OVAL_GLSL}
      float way = fract(rnd.y * 9.0) < 0.5 ? 0.78539816 : 2.35619449;
      vec2 to = far * vec2(cos(way), sin(way));
      float one = gearTurn * 0.8 * (fract(rnd.x * 17.0) < 0.5 ? 1.0 : -1.0) + rnd.y * TAU;
      float two = 3.14159265 * (1.0 - 1.0 / n) - one - 2.0 / n * atan(e * sin(n * one), 1.0 - e * cos(n * one));
      vec4 best = ovalWheel(q + to, way + one, 0.0, n, e, p, waves, rnd, g, layer, px);
      over(best, ovalWheel(q - to, way + two, 3.14159265 * (1.0 - 2.0 * teeth * ${num(OVAL_SIZE)} / n), n, e, p, waves, vec2(fract(rnd.x * 5.0 + 0.4), rnd.y), g, layer, px));
      return best;
    }

    // A bar with teeth on both sides, and wheels that run on it. x0: where the middle of this block is.
    vec4 rackAndWheels(vec2 q, float x0, float row, float full, vec2 rnd, vec2 g, float layer, float px) {
      float slide = gearTurn * 0.5 * (row < 0.5 ? 1.0 : -1.0);
      vec4 best = vec4(0.0);
      float y = q.y / full;
      if (abs(y) < 0.25 + high + px) {
        float x = q.x + x0 - slide;
        float edge = abs(y) - 0.25 - high * clamp(cos(2.0 * teeth * x) * 1.9, -1.0, 1.0);
        float hole = length(vec2(max(abs(fract(x) - 0.5) - 0.24, 0.0), y)) - 0.07;
        best = metalAt(vec2(0.0, y), abs(y), 0.9 + (q.x + x0) * 0.9, 0.3, 0.0, edge, hole, 0.0, vec2(fract(x / 40.0) * 40.0, y), vec2(fract(row * 13.0), 0.3), g, layer, px / full);
      }
      float side = q.x < 0.0 ? -0.75 : 0.75;
      float size = q.y > 0.0 ? 0.5 : (side > 0.0) == (rnd.x < 0.5) ? 0.375 : 0.25;
      float up = q.y > 0.0 ? 1.0 : -1.0;
      vec2 d = (q - vec2(side, up * (0.25 + size))) / full;
      float phase = 2.0 * teeth * (side + x0 - slide) + 3.14159265;
      float rot = -up * (1.57079633 + phase / (2.0 * size * teeth));
      vec2 own = hash2(vec2(side + x0, up + row * 50.0));
      over(best, wheel(d, size, rot, 0.0, vec2(own.x, size < 0.3 ? 0.95 : own.y), g, layer, px / full));
      return best;
    }

    // Life cycle: gears are put in one by one, and taken out again when they are worn.
    float gearLife(vec2 rnd) { return lifePart(0.9 * pow(fract(rnd.x * 13.7 + uLifeSeed), 1.8), fract(rnd.y * 7.3 + uLifeSeed)); }

    // One layer: color, and how solid it is.
    vec4 gearLayer(vec2 g, float layer, float px0) {
      vec4 best = vec4(0.0);
      // Teeth reach into the next cell, so look there too.
      vec2 near = sign(fract(g) - 0.5);
      for (int k = 0; k < 3; k++) {
        vec2 step1 = k == 0 ? vec2(0.0) : k == 1 ? vec2(near.x, 0.0) : vec2(0.0, near.y);
        vec2 d, rnd, unused;
        float rot, there, what, full;
        gearAt(g + step1, layer, d, rot, rnd, there);
        if (there < 0.5) continue;
        blockAt(floor((floor(g) + step1) / 3.0), layer, what, full, unused);
        if (what > 0.5) continue;
        float part = gearLife(rnd) * full;
        if (part < 0.02) continue;
        over(best, wheel((d - step1) / part, 0.5, rot, 0.0, rnd, g, layer, px0 / part));
      }
      if (!special) return best;
      vec2 block = floor(g / 3.0);
      vec2 in3 = g - block * 3.0 - 1.5;
      for (int k = 0; k < 3; k++) {
        vec2 step3 = k == 0 ? vec2(0.0) : k == 1 ? vec2(sign(in3.x), 0.0) : vec2(0.0, sign(in3.y));
        if (k > 0 && abs(dot(in3, step3)) < 1.5 - high - px0) continue; // too far for its teeth
        vec2 rnd;
        float what, full;
        blockAt(block + step3, layer, what, full, rnd);
        if (what < 0.5) continue;
        float part = gearLife(rnd) * full;
        if (part < 0.02) continue;
        vec2 q = in3 - step3 * 3.0;
        vec2 mid = block + step3;
        if (what > 3.5) {
          if (k == 0) over(best, rackAndWheels(q, mid.x * 3.0 + 1.5, hash1(mid.y * 2.3 + layer * 7.0), part, rnd, g, layer, px0));
          continue;
        }
        q /= part;
        float px = px0 / part;
        // The small gears around this block: all four that touch it have turned this far.
        float rot = mod(mid.x + mid.y, 2.0) < 0.5 ? gearTurn : -gearTurn + 3.14159265 / teeth;
        if (what < 1.5) over(best, bigAndSmall(q, rot, rnd, g, layer, px));
        else if (what < 2.5) over(best, planetGears(q, rot, rnd, g, layer, px));
        else over(best, ovalGears(q, rnd, g, layer, px));
      }
      return best;
    }

    // Is there metal here? A cheaper look, for the shadow it throws on the layer below.
    float gearShadow(vec2 g, float layer) {
      vec2 d, rnd;
      float rot, there, full = 1.0;
      if (special) {
        float what;
        vec2 block = floor(g / 3.0);
        vec2 q = g - block * 3.0 - 1.5;
        blockAt(block, layer, what, full, rnd);
        if (what > 0.5) {
          float part = max(gearLife(rnd) * full, 0.01);
          if (what > 3.5) {
            vec2 c = abs(vec2(abs(q.x) - 0.75, q.y - (q.y > 0.0 ? 0.75 : -0.6)));
            return max(smoothstep(0.31, 0.2, abs(q.y)), smoothstep(0.56, 0.4, length(c) / (q.y > 0.0 ? 1.0 : 0.7))) * part;
          }
          q /= part;
          if (what > 2.5) {
            float way = fract(rnd.y * 9.0) < 0.5 ? 0.78539816 : 2.35619449;
            return smoothstep(0.72, 0.5, length(q - 0.64 * sign(dot(q, vec2(cos(way), sin(way)))) * vec2(cos(way), sin(way))));
          }
          float far = length(q);
          if (what > 1.5) return smoothstep(1.56, 1.42, far) * mix(0.6, 1.0, smoothstep(1.05, 1.17, far));
          return rnd.x < 0.5 ? smoothstep(1.56, 1.42, far) * mix(1.0, 0.55, step(rnd.y, 0.55) * step(0.51, far) * step(far, 1.125)) : smoothstep(1.06, 0.92, far);
        }
      }
      gearAt(g, layer, d, rot, rnd, there);
      float part = gearLife(rnd) * full;
      float r = length(d) / max(part, 0.01);
      return there * smoothstep(0.56, 0.42, r) * mix(1.0, 0.55, step(rnd.y, 0.55) * step(0.17, r) * step(r, 0.375));
    }

    void main() {
      surfStart();
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      teeth = max(4.0 * floor(uTeeth / 4.0 + 0.5), 8.0);
      high = 1.15 / teeth;
      special = uGearMix + uGearPlanets + uGearOvals + uGearRacks > 0.001;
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
