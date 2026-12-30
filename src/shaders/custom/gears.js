import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';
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
//
// Drawn as (uGearsStyle) picks what they look like. 0 is real metal. In the others drawnAt() takes the place of
// metalAt(): the same shapes in flat color, as a CAD model, or as lines on paper. marksAt() adds the center lines,
// pitch circles (where two gears touch) and measurements to the drawings. At 0 none of this is built into the shader.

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
/** Saved looks store the number, so a new one goes at the end. */
const GEAR_STYLES = ['Real gears', 'Plain', 'CAD model', 'CAD drawing', 'Blueprint', 'Ink drawing'];
// Draws itself (uGearsDraw): one round is a drawing that is made (1), gears that turn (RUNS), and lines that fade (FADES).
const RUNS = 2;
const FADES = 0.2;
const FIRST_LINES = 0.24; // from here on every drawing soon has lines
const SHEETS = 97; // after this many drawings the first one comes again
const ease = (x) => { const f = Math.max(0, Math.min(1, x)); return f * f * (3 - 2 * f); };

/** Counts on where the drawing is. Returns true when the picture changes at once, because it starts or stops drawing itself. */
function drawOn(u, step) {
  const { uGearsPen: pen, uGearsSheet: sheet, uGearsRun: run } = u;
  const drawing = u.uGearsDraw.value > 0.0005 && u.uGearsStyle.value > 1.5;
  const changed = drawing !== Boolean(pen.drawing);
  pen.drawing = drawing;
  if (!drawing) {
    pen.value = 1;
    sheet.value = 0;
    run.value = 0;
    return changed;
  }
  if (changed) pen.clock = FIRST_LINES; // they are there at once
  // Many drawings have nothing to draw before that moment, so the pencil hurries to it: the paper is not empty for long.
  pen.clock += step * (0.1 + 0.5 * u.uGearsDraw.value) * (pen.clock < FIRST_LINES + 0.05 ? 8 : 1);
  if (pen.clock >= 1 + RUNS + FADES) {
    pen.clock = 0.1; // nothing is drawn much earlier
    run.value = 0;
    sheet.value = (sheet.value + 1) % SHEETS;
  }
  // The same speed as without drawing, once they have got going.
  run.value += step * 2 * u.uSpin.value * ease((pen.clock - 1) / 0.2);
  pen.value = pen.clock < 1 + RUNS ? Math.min(pen.clock, 1) : 1 + (pen.clock - 1 - RUNS) / FADES;
  return changed;
}
const MIX_KEYS = ['uGearMix', 'uGearPlanets', 'uGearOvals', 'uGearRacks'];

export default {
  id: 'gears',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Clockwork',
  // Wrap onto (uFx3dShape): its value comes along with the other settings. uGearsPen: 0-1 while it is drawn, 1-2 while
  // it fades. uGearsSheet: the number of the drawing. uGearsRun: how far the gears have turned in it.
  fed: ['uGearCrisp', 'uFx3dShape', 'uGearsPen', 'uGearsSheet', 'uGearsRun'],
  fineLines: (values) => values.uGearsStyle > 1.5, // keeps thin lines whole on a 3D shape, see fineLines() in src/Visualizer.js
  frame(u, step) {
    const crisp = u.uGearCrisp;
    const now = MIX_KEYS.map((key) => u[key].value).join();
    if (!crisp.value) crisp.value = CRISP; // the first picture
    else if (now !== crisp.last) crisp.value = Math.max(crisp.value * 0.8, SOFT);
    else crisp.value = Math.min(crisp.value * 1.1, CRISP);
    crisp.last = now;
    return drawOn(u, step);
  },
  uniforms: {
    uGearsStyle: {
      ...choice(0, 'Drawn as', GEAR_STYLES), inSight: true,
      help: 'Real gears are metal with light on them. Plain is flat color without any texture. CAD model looks like a 3D design program. CAD drawing is thin colored lines on black, Blueprint white lines on blue, and Ink drawing dark lines on brown paper.',
    },
    uGearsLines: {
      ...pct(50, 0.0006, 0.0034), label: 'Line thickness',
      help: 'How thick the lines are drawn, from a fine pencil to a marker.',
    },
    uGearsNotes: {
      ...pct(50, 0, 1), label: 'Measurements',
      help: 'How many gears have their size written on them, with arrows, like in a real technical drawing. 0 = none.',
    },
    uGearsDraw: {
      ...pct(0, 0, 1), label: 'Draws itself',
      help: 'The drawing appears line by line, as if someone draws it. Then the gears start to turn, and later a new drawing begins. High draws faster. 0 = the whole drawing is there all the time.',
    },
    uGearsPaper: {
      ...pct(100, 0, 1), label: 'Paper',
      help: 'How strongly the paper or background behind the gears shows. 0 leaves only the gears or the lines, which is good for a layer on top of another visual.',
    },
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
    uniform float uFx3dShape;
    uniform float uGearsJewels;
    uniform float uGearsTick;
    uniform float uGearsSteam;
    uniform float uGearsEngrave;
    uniform float uGearsStyle;
    uniform float uGearsLines;
    uniform float uGearsNotes;
    uniform float uGearsPaper;
    uniform float uGearsDraw;
    uniform float uGearsPen;
    uniform float uGearsSheet;
    uniform float uGearsRun;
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
      float other = layer * 37.0 + (uLifeKind + uGearsSheet) * 3.0;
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
      rnd = hash2(cell + layer * 37.0 + (uLifeKind + uGearsSheet) * 3.0);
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

    vec3 paper;      // what is behind the gears, in every style but the first
    float pen;       // how thick a line is, in pixels
    float layerTurn; // how far this layer lies turned, so that words on it stand straight
    float layerDeep; // 0 for the layer in front

    // Draws itself. Every wheel has its own time to be drawn: those in the middle come first.
    #define DRAWING (uGearsDraw > 0.0005 && uGearsStyle > 1.5)
    float whole; // how far this wheel is drawn, with all that belongs to it: 0 not begun, 1 finished
    float drawn; // the same for the part of it that is drawn now
    vec2 sheetAt; // the middle of the sheet, in the places of this layer
    float sheetScale;

    void beginAt(vec2 at, float pick) {
      float order = 1.0 - exp(-2.2 * max(length(at - sheetAt) / sheetScale - 0.4, 0.0));
      whole = clamp((uGearsPen - 0.8 * min(order * 0.92 + 0.08 * pick + layerDeep * 0.05, 1.0)) / 0.2, 0.0, 1.0);
      drawn = whole;
    }
    // Parts of a wheel come one after another. from: how far the whole must be before this one begins.
    void comes(float from) { if (DRAWING) drawn = clamp((whole - from) / (1.0 - from), 0.0, 1.0); }
    // Is this spot of a line drawn already? The line is made between these two moments; x: how far along it, 0 to 1.
    float inked(float from, float to, float x) {
      if (!DRAWING) return 1.0;
      return clamp((clamp((drawn - from) / (to - from), 0.0, 1.0) * 1.02 - x) * 50.0, 0.0, 1.0);
    }
    // In the end the lines fade, one wheel a bit before another.
    float unfaded(float pick) { return 1.0 - smoothstep(0.4 * pick, 0.4 * pick + 0.6, uGearsPen - 1.0); }

    // The outline of teeth. base: distance to the pitch circle, wave: 1 in the middle of a tooth, -1 between two.
    float teethEdge(float base, float wave) {
      if (uGearsStyle < 0.5) return base - high * clamp(wave * 1.9, -1.0, 1.0);
      // The same outline as a true distance, so that a line along it is equally thick everywhere.
      float side = (base - high * wave * 1.9) / sqrt(1.0 + 19.1 * max(1.0 - wave * wave, 0.0));
      return max(base - high, min(base + high, side));
    }

    // How many times smaller a 3D shape shows the picture (Wrap onto). Lines are drawn that much thicker.
    float shrunk() {
      float s = uFx3dShape;
      if (s < 0.5) return 1.0;
      if (s < 5.5) return s < 2.5 ? 1.2 : 1.6; // globe and column; tunnel, floor and cube
      if (s < 8.5) return s < 6.5 ? 1.7 : s < 7.5 ? 1.6 : 1.2; // donut, diamond, room
      return 2.8; // the thin rings
    }

    // How much ink there is, this far from the middle of a line.
    float stroke(float far, float wide, float px) { return clamp((wide * 0.5 - abs(far)) / px + 0.5, 0.0, 1.0); }
    // Long dash, short dash: the line for the middle of something round.
    float dashDot(float x) {
      float f = fract(x + 0.31);
      return f < 0.62 || (f > 0.74 && f < 0.88) ? 1.0 : 0.0;
    }

    // The usual colors of such a drawing, or those of the palette (Real metal low).
    vec3 inkFor(float pick, float hue) {
      vec3 usual = vec3(0.8, 0.9, 1.0);
      if (uGearsStyle < 3.5) usual = pick < 0.34 ? vec3(0.25, 0.85, 0.95) : pick < 0.6 ? vec3(0.35, 0.9, 0.45) : pick < 0.8 ? vec3(0.95, 0.85, 0.35) : vec3(0.85, 0.85, 0.88);
      vec3 mine = namedPalette(hue, uPalette);
      if (uGearsStyle < 4.5) return mix(mine * 0.85 + 0.15, usual, uGearMetal);
      vec3 dark = mix(mine * mine * 0.22, vec3(0.07, 0.05, 0.06), uGearMetal);
      return mix(mine * 0.6 + 0.3, dark, smoothstep(0.25, 0.45, uGearsPaper)); // light ink without paper
    }
    vec3 markInk() {
      vec3 usual = uGearsStyle < 3.5 ? vec3(0.85, 0.3, 0.28) : uGearsStyle < 4.5 ? vec3(0.45, 0.66, 0.95) : vec3(0.42, 0.1, 0.06);
      vec3 mine = namedPalette(0.55 + T * 0.006, uPalette);
      if (uGearsStyle > 4.5) return mix(mine * 0.6 + 0.2, mix(mine * mine * 0.35, usual, uGearMetal), smoothstep(0.25, 0.45, uGearsPaper));
      return mix(mine * 0.75, usual, uGearMetal);
    }

    // metalAt() for every style but the first. Takes the same numbers.
    vec4 drawnAt(vec2 d, float r, float a, float u, float rot, float edge, float hole, float axleSize, vec2 skin, vec2 rnd, vec2 g, float layer, float px) {
      float body = smoothstep(px, -px, edge) * smoothstep(-px, px, hole);
      if (body < 0.01) return vec4(0.0);
      bool turns = axleSize > 0.0;
      axleSize = max(axleSize, 0.001);
      float inside = min(-edge, hole);
      float wide = min(pen * px, high * 0.3);
      float hue = colorLook(rnd.x, g * 0.3, T * 0.05, rnd.x * 0.9 + layer * 0.17);
      // The slot for the key that holds a wheel on its axle.
      vec2 own = vec2(cos(rot) * d.x + sin(rot) * d.y, cos(rot) * d.y - sin(rot) * d.x);
      float axle = turns ? r - axleSize * 0.62 : 1.0;
      if (turns) axle = min(axle, max(abs(own.y) - axleSize * 0.18, abs(own.x - axleSize * 0.4) - axleSize * 0.45));
      vec3 gem = namedPalette(hue + 0.45, uPalette);
      vec3 rust = vec3(0.4, 0.19, 0.09);

      if (uGearsStyle > 2.5) {
        vec3 ink = mix(inkFor(rnd.x, hue), rust, 0.7 * uLifeTired);
        float line = stroke(inside - wide * 0.5, wide, px);
        float thin = wide * 0.55;
        float round1 = fract(a / TAU + rnd.y * 3.0), outline = inked(0.25, 0.65, round1);
        if (DRAWING) {
          // Where the pen is now, the line is still wet.
          float back = (clamp((drawn - 0.25) / 0.4, 0.0, 1.0) * 1.02 - round1) * TAU * r;
          float wet = back > 0.0 && drawn < 0.65 ? smoothstep(0.22, 0.0, back) : 0.0;
          line = max(stroke(-edge - wide * 0.5, wide * (1.0 + 1.6 * wet), px) * outline, stroke(hole - wide * 0.5, wide, px) * inked(0.55, 0.8, round1));
        }
        if (turns) {
          line = max(line, stroke(axle, wide * 0.8, px) * inked(0.45, 0.55, round1));
          line = max(line, 0.8 * stroke(r - axleSize, thin, px) * inked(0.4, 0.5, round1));
          if (axleSize > 0.05) line = max(line, 0.6 * stroke((u - 0.42) * r / max(u, 0.01), thin, px) * inked(0.6, 0.75, round1));
        }
        // Slanted lines: here the part is shown cut through.
        if (axle > 0.0 && fract(rnd.x * 23.0 + rnd.y) < 0.3) line = max(line, 0.55 * stroke((fract((g.x + g.y) * 11.0) - 0.5) / 15.6, thin, px) * inked(0.75, 0.95, round1));
        vec3 fill = paper * 1.12;
        if (turns) fill = mix(fill, gem * (uGearsStyle > 4.5 ? 0.5 : 0.8), uGearsJewels * smoothstep(px, -px, axle));
        // Not quite solid, like tracing paper: what lies behind shines through a little.
        return vec4(mix(fill, ink, line), body * mix(0.86 * outline, 1.0, line));
      }

      vec3 mine = namedPalette(hue, uPalette);
      float gray = fract(rnd.x * 7.0);
      vec3 col;
      if (uGearsStyle < 1.5) {
        vec3 usual = gray < 0.4 ? vec3(0.62, 0.47, 0.27) : gray < 0.75 ? vec3(0.47, 0.52, 0.57) : vec3(0.6, 0.34, 0.24);
        col = mix(mix(mine, vec3(dot(mine, vec3(0.333))), 0.12) * 0.66 + 0.06, usual, uGearMetal);
        col = mix(col, rust, 0.7 * uLifeTired);
        if (turns) col = mix(col, mix(col * 0.38, gem * 0.8, uGearsJewels), smoothstep(px, -px, axle));
      } else {
        vec3 usual = gray < 0.5 ? vec3(0.5, 0.56, 0.62) : gray < 0.7 ? vec3(0.3, 0.45, 0.62) : gray < 0.85 ? vec3(0.62, 0.5, 0.28) : vec3(0.36, 0.52, 0.42);
        col = mix(mine * 0.62 + 0.05, usual, uGearMetal);
        col = mix(col, rust, 0.7 * uLifeTired);
        // A wheel is thinner between its rim and the middle. Light comes from the top left.
        vec2 lamp = vec2(cos(layerTurn + 2.2), sin(layerTurn + 2.2));
        float face = dot(d / max(r, 0.001), lamp);
        float shine = 0.25 + 0.75 * uGearShine * surfShine;
        float slope = 0.02;
        float lit = 0.8 + 0.09 * dot(d, lamp) / (0.3 + r);
        float line = stroke(inside - wide * 0.5, wide * 0.8, px);
        float far = min(-edge, 1.0);
        if (far < slope) lit += face * 0.42 * shine;
        else if (hole < slope) lit -= face * 0.35 * shine;
        line = max(line, 0.45 * stroke(inside - slope, wide * 0.5, px));
        if (turns && axleSize > 0.05) {
          float scale = r / max(u, 0.01);
          float rim = (u - 0.4) * scale, hub = r - axleSize * 1.45;
          float low = min(-rim, hub); // how far into the thin part
          if (low > 0.0) lit *= low < slope ? 0.86 - face * 0.3 * shine * (-rim < hub ? 1.0 : -1.0) : 0.8;
          line = max(line, 0.7 * stroke(low, wide * 0.6, px));
        }
        if (turns) {
          float in1 = smoothstep(px, -px, axle);
          col = mix(col, mix(vec3(0.42, 0.44, 0.47), gem, uGearsJewels), in1);
          line = max(line, stroke(axle, wide * 0.8, px));
        }
        col *= lit;
        if (DRAWING) {
          // First only its edges, in light lines, then the color comes in.
          float solid1 = smoothstep(0.65, 1.0, drawn);
          line *= inked(0.1, 0.65, fract(a / TAU + rnd.y * 3.0));
          col = mix(col, mix(vec3(0.5, 0.68, 0.82), vec3(0.02, 0.025, 0.035), solid1), line);
          body *= max(line, solid1);
        } else col = mix(col, vec3(0.02, 0.025, 0.035), line);
      }
      if (uSurfTexture > 0.5) {
        float cr = cos(rot), sr = sin(rot);
        mat2 turn = mat2(cr, sr, -sr, cr);
        vec4 look = surfLook((skin * turn + rnd * 9.0) * 14.0, px * 14.0);
        col = surfPaint(col) * surfRelief(turn * look.xy);
      }
      return vec4(col, body);
    }

    // Distance to a number, as someone draws it with straight strokes. One sign is 1 high.
    float digitFar(vec2 q, float n) {
      if (n < 0.0) { // the sign for "across"
        vec2 along = vec2(0.3, 0.52);
        return min(abs(length(q) - 0.36), length(q - along * clamp(dot(q, along) / dot(along, along), -1.0, 1.0)));
      }
      // Which of the seven strokes: top, right above, right below, bottom, left below, left above, middle.
      float on = n < 0.5 ? 63.0 : n < 1.5 ? 6.0 : n < 2.5 ? 91.0 : n < 3.5 ? 79.0 : n < 4.5 ? 102.0
        : n < 5.5 ? 109.0 : n < 6.5 ? 125.0 : n < 7.5 ? 7.0 : n < 8.5 ? 127.0 : 111.0;
      float far = 9.0;
      for (int i = 0; i < 7; i++) {
        if (mod(on, 2.0) > 0.5) {
          vec2 c = i == 0 ? vec2(0.0, 0.5) : i == 1 ? vec2(0.25, 0.25) : i == 2 ? vec2(0.25, -0.25) : i == 3 ? vec2(0.0, -0.5)
            : i == 4 ? vec2(-0.25, -0.25) : i == 5 ? vec2(-0.25, 0.25) : vec2(0.0);
          bool flat1 = i == 0 || i == 3 || i == 6;
          vec2 b = abs(q - c) - (flat1 ? vec2(0.25, 0.0) : vec2(0.0, 0.25));
          far = min(far, length(max(b, 0.0)));
        }
        on = floor(on * 0.5);
      }
      return far;
    }

    // What a draftsman adds to a wheel: center lines, the pitch circle, and how big it is. pitch: its radius here,
    // size: the radius to write down (0: nothing).
    vec4 marksAt(vec2 d, float r, float a, float pitch, float size, vec2 rnd, float px) {
      float wide = min(pen * px, high * 0.3) * 0.55;
      vec3 ink = markInk();
      float line = stroke(d.x, wide, px) * dashDot(abs(d.y) / 0.16) * inked(0.0, 0.12, 0.5 - 0.4 * d.y / pitch);
      line = max(line, stroke(d.y, wide, px) * dashDot(abs(d.x) / 0.16) * inked(0.08, 0.2, 0.5 + 0.4 * d.x / pitch));
      line = max(line, stroke(r - pitch, wide, px) * dashDot(a / TAU * floor(max(size, 0.25) * 40.0)) * inked(0.12, 0.35, fract(a / TAU + rnd.y * 3.0)));
      vec4 marks = vec4(ink, line * 0.75);
      if (size < 0.45 || layerDeep > 1.5 || fract(rnd.x * 31.0 + rnd.y * 17.0) >= uGearsNotes) return marks;
      // Not every wheel is measured at the same place: across the pitch circle, the tips of the teeth or the inner circle.
      float place = fract(rnd.x * 13.0 + rnd.y * 5.0);
      if (place > 0.36) size = place > 0.68 && size < 0.7 ? size * 0.81 : size + high * 0.87;
      float way = layerTurn + (rnd.y < 0.5 ? 0.55 : -0.55);
      vec2 to = vec2(cos(way), sin(way));
      vec2 q = vec2(dot(d, to), dot(d, vec2(-to.y, to.x)));
      vec3 note = mix(inkFor(0.7, 0.3), ink, 0.25);
      float left = size - abs(q.x); // from the tip of the arrow
      float arrow = stroke(q.y, wide * 1.3, px) * step(0.0, left);
      arrow *= inked(0.8, 0.9, abs(q.x) / size);
      if (left < 0.085) arrow = max(arrow, clamp((left * 0.24 - abs(q.y)) / px + 0.5, 0.0, 1.0) * step(0.0, left) * inked(0.88, 0.92, 0.5));
      float tall = size < 0.7 ? 0.085 : 0.12;
      vec2 w = (q - vec2(size * 0.56, tall * 0.95)) / tall;
      w.x -= w.y * 0.2;
      float number = floor(4.0 * size * teeth + 0.5); // across, when every tooth stands for 2
      float signs = number < 99.5 ? 3.0 : 4.0;
      vec2 box = abs(w) - vec2(signs * 0.4 + 0.1, 0.72);
      if (max(box.x, box.y) < 0.0) {
        float at = w.x / 0.8 + signs * 0.5;
        float i = clamp(floor(at), 0.0, signs - 1.0);
        float n = i < 0.5 ? -1.0 : mod(floor(number / pow(10.0, signs - 1.0 - i) + 0.001), 10.0);
        float word = stroke(digitFar(vec2((at - i - 0.5) * 0.8, w.y), n), max(wide * 2.0 / tall, 0.1), px / tall);
        return vec4(mix(paper * 1.12, note, word), 0.94 * inked(0.9, 1.0, max(at, 0.0) / signs)); // on a clean spot
      }
      marks.rgb = mix(marks.rgb, note, arrow);
      marks.a = max(marks.a, arrow);
      return marks;
    }

    // One piece of metal: its color, and how solid it is. d: from its middle (or from its middle line), r and a: how
    // far and at which angle, u: how far out where 0.5 is at the teeth, rot: how far it has turned, edge: distance to
    // its outline (inside is below 0), hole: distance to its openings, skin: the spot on the material.
    vec4 metalAt(vec2 d, float r, float a, float u, float rot, float edge, float hole, float axleSize, vec2 skin, vec2 rnd, vec2 g, float layer, float px) {
      if (edge > px) return vec4(0.0);
      if (uGearsStyle > 0.5) return drawnAt(d, r, a, u, rot, edge, hole, axleSize, skin, rnd, g, layer, px);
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

    void over(inout vec4 best, vec4 one) {
      if (uGearsStyle < 0.5) {
        best = vec4(mix(best.rgb, one.rgb, one.a), max(best.a, one.a));
        return;
      }
      float all = one.a + best.a * (1.0 - one.a);
      best = vec4((one.rgb * one.a + best.rgb * best.a * (1.0 - one.a)) / max(all, 0.0001), all);
    }

    // A round gear with the middle at d = 0. size: its radius. more: spokes on top of the usual number.
    vec4 wheel(vec2 d, float size, float rot, float more, vec2 rnd, vec2 g, float layer, float px) {
      float r = length(d);
      if (r > size + high + px) return vec4(0.0); // past the tips of the teeth
      float a = atan(d.y, d.x);
      float edge = teethEdge(r - size, cos((a - rot) * teeth * 2.0 * size));
      float u = r * 0.5 / size;
      float hole = openings(u, a - rot, rnd.y, more, special ? 0.46 - high * 0.5 / size : 0.375) * 2.0 * size;
      vec4 one = metalAt(d, r, a, u, rot, edge, hole, min(0.17 * size, 0.13), d, rnd, g, layer, px);
      if (uGearsStyle > 2.5) over(one, marksAt(d, r, a, size, size, rnd, px));
      return one;
    }

    // Big and small. rot: how far the small gears next to this block have turned.
    vec4 bigAndSmall(vec2 q, float rot, vec2 rnd, vec2 g, float layer, float px) {
      if (rnd.x < 0.5) return wheel(q, 1.5, -(rot + 3.14159265 / teeth) / 3.0, 3.0, rnd, g, layer, px);
      vec4 best = wheel(q, 1.0, rot * 0.5 + 0.78539816, 2.0, rnd, g, layer, px);
      // The little one on this side passes the turning on.
      float side = floor(atan(q.y, q.x) / 1.57079633 + 0.5) * 1.57079633;
      vec2 little = q - 1.25 * vec2(cos(side), sin(side));
      comes(0.45 + 0.1 * mod(side / 1.57079633 + 4.0, 4.0));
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
      comes(0.4 + 0.12 * mod(floor(place / wedge + 0.5) + 4.0, 4.0));
      over(best, wheel(q - 0.75 * to, 0.375, turned, 0.0, vec2(fract(rnd.x * 3.7 + 0.35), 0.62 + 0.2 * rnd.y), g, layer, px));
      comes(0.3);
      over(best, wheel(q, 0.375, sun, 0.0, vec2(fract(rnd.x * 5.9 + 0.6), 0.9), g, layer, px));
      comes(0.75);
      vec2 arm = q - to * clamp(dot(q, to), 0.0, 0.75);
      float ar = length(arm);
      over(best, metalAt(arm, ar, atan(arm.y, arm.x), 0.3, at, ar - 0.065, 1.0, 0.0, q, vec2(0.62, 0.3), g, layer, px));
      over(best, metalAt(q, r, a, 0.3, at, r - 0.13, 1.0, 0.07, q, vec2(0.62, 0.3), g, layer, px));
      comes(0.0);
      if (r > 1.125 - high - px) {
        float inner = few * 3.0 * (a - ring) + few * 3.14159265 + 3.14159265;
        float edge = max(teethEdge(r - 1.5, cos((a - ring) * teeth * 3.0)), teethEdge(1.125 - r, -cos(inner)));
        over(best, metalAt(q, r, a, r / 3.0, ring, edge, 1.0, 0.0, q, rnd, g, layer, px));
      }
      if (uGearsStyle > 2.5) over(best, marksAt(q, r, a, 1.5, 1.5, rnd, px));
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
      float edge = teethEdge((r - p * here) / sqrt(1.0 + slant * slant), cos(2.0 * teeth * along + late));
      float u = r * 0.5 / (p * here);
      vec4 one = metalAt(d, r, a, u, rot, edge, openings(u, b, rnd.y, 0.0, 0.46 - high * 0.5 / (p * here)) * 2.0 * p * here, 0.085, d, rnd, g, layer, px);
      if (uGearsStyle > 2.5) over(one, marksAt(d, r, b, p * here, 0.0, rnd, px));
      return one;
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
      comes(0.35);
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
        float edge = teethEdge(abs(y) - 0.25, cos(2.0 * teeth * x));
        // The bar is drawn from the middle of the sheet to both ends, in one go.
        if (DRAWING) beginAt(g - vec2(0.0, q.y), hash1(row * 7.0));
        float hole = length(vec2(max(abs(fract(x) - 0.5) - 0.24, 0.0), y)) - 0.07;
        best = metalAt(vec2(0.0, y), abs(y), 0.9 + (q.x + x0) * 0.9, 0.3, 0.0, edge, hole, 0.0, vec2(fract(x / 40.0) * 40.0, y), vec2(fract(row * 13.0), 0.3), g, layer, px / full);
        if (uGearsStyle > 2.5) over(best, vec4(markInk(), 0.75 * inked(0.0, 0.15, 0.0) * dashDot(x / 0.16) * stroke(y, min(pen * px / full, high * 0.3) * 0.55, px / full)));
      }
      float side = q.x < 0.0 ? -0.75 : 0.75;
      float size = q.y > 0.0 ? 0.5 : (side > 0.0) == (rnd.x < 0.5) ? 0.375 : 0.25;
      float up = q.y > 0.0 ? 1.0 : -1.0;
      vec2 d = (q - vec2(side, up * (0.25 + size))) / full;
      if (DRAWING) beginAt(g - d, 0.5 + 0.5 * up);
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
        if (DRAWING) {
          beginAt(g - d + step1, rnd.x);
          if (whole <= 0.0) continue;
        }
        vec4 one = wheel((d - step1) / part, 0.5, rot, 0.0, rnd, g, layer, px0 / part);
        if (DRAWING) one.a *= unfaded(rnd.y);
        over(best, one);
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
          if (k > 0) continue;
          vec4 bar = rackAndWheels(q, mid.x * 3.0 + 1.5, hash1(mid.y * 2.3 + layer * 7.0), part, rnd, g, layer, px0);
          if (DRAWING) bar.a *= unfaded(0.5);
          over(best, bar);
          continue;
        }
        q /= part;
        float px = px0 / part;
        // The small gears around this block: all four that touch it have turned this far.
        float rot = mod(mid.x + mid.y, 2.0) < 0.5 ? gearTurn : -gearTurn + 3.14159265 / teeth;
        if (DRAWING) {
          beginAt(g - q * part, rnd.x);
          if (whole <= 0.0) continue;
        }
        vec4 one = what < 1.5 ? bigAndSmall(q, rot, rnd, g, layer, px)
          : what < 2.5 ? planetGears(q, rot, rnd, g, layer, px) : ovalGears(q, rnd, g, layer, px);
        if (DRAWING) one.a *= unfaded(rnd.y);
        over(best, one);
      }
      return best;
    }

    // The shadow of a wheel comes with its color.
    float shadeAt(vec2 at, vec2 rnd) {
      if (!DRAWING) return 1.0;
      beginAt(at, rnd.x);
      return smoothstep(0.65, 1.0, whole) * unfaded(rnd.y);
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
          float shade = shadeAt(what > 3.5 ? g - vec2(0.0, q.y) : g - q, what > 3.5 ? vec2(0.5) : rnd);
          if (what > 3.5) {
            vec2 c = abs(vec2(abs(q.x) - 0.75, q.y - (q.y > 0.0 ? 0.75 : -0.6)));
            return max(smoothstep(0.31, 0.2, abs(q.y)), smoothstep(0.56, 0.4, length(c) / (q.y > 0.0 ? 1.0 : 0.7))) * part * shade;
          }
          q /= part;
          if (what > 2.5) {
            float way = fract(rnd.y * 9.0) < 0.5 ? 0.78539816 : 2.35619449;
            return smoothstep(0.72, 0.5, length(q - 0.64 * sign(dot(q, vec2(cos(way), sin(way)))) * vec2(cos(way), sin(way)))) * shade;
          }
          float far = length(q);
          if (what > 1.5) return shade * smoothstep(1.56, 1.42, far) * mix(0.6, 1.0, smoothstep(1.05, 1.17, far));
          return shade * (rnd.x < 0.5 ? smoothstep(1.56, 1.42, far) * mix(1.0, 0.55, step(rnd.y, 0.55) * step(0.51, far) * step(far, 1.125)) : smoothstep(1.06, 0.92, far));
        }
      }
      gearAt(g, layer, d, rot, rnd, there);
      float part = gearLife(rnd) * full;
      float r = length(d) / max(part, 0.01);
      return there * shadeAt(g - d, rnd) * smoothstep(0.56, 0.42, r) * mix(1.0, 0.55, step(rnd.y, 0.55) * step(0.17, r) * step(r, 0.375));
    }

    void main() {
      surfStart();
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      teeth = max(4.0 * floor(uTeeth / 4.0 + 0.5), 8.0);
      high = 1.15 / teeth;
      special = uGearMix + uGearPlanets + uGearOvals + uGearRacks > 0.001;
      float t = DRAWING ? uGearsRun : T * uSpin * 0.5;
      if (uGearsTick > 0.001) {
        float beat = t * 4.0;
        float f = fract(beat);
        float jump = floor(beat) + smoothstep(0.0, 0.25, f) + 0.1 * sin(f * 26.0) * exp(-f * 9.0) * smoothstep(0.0, 0.2, f);
        t = mix(t, jump / 4.0, uGearsTick);
      }
      vec3 glow = namedPalette(0.1 + T * 0.006, uPalette);
      vec3 col = vec3(0.012, 0.011, 0.014) + glow * 0.09 * uGlow * exp(-dot(p, p) * 2.0);
      float solid = 0.0; // where there is metal, for use as a layer
      float pixel = fwidth(p.y);
      float wide = max(uGearsLines / max(uZoom, 0.7), 0.9 * pixel) * shrunk(); // of a line
      if (uGearsStyle > 0.5) {
        float light = (0.8 + 0.45 * uGlow * exp(-dot(p, p) * 1.6)) * uGearsPaper;
        vec3 mine = namedPalette(0.6, uPalette);
        paper = uGearsStyle < 1.5 ? mix(mine * 0.12, vec3(0.075, 0.085, 0.1), uGearMetal)
          : uGearsStyle < 2.5 ? mix(mine * 0.16 + 0.04, mix(vec3(0.2, 0.23, 0.27), vec3(0.08, 0.1, 0.14), vUv.y), uGearMetal)
          : uGearsStyle < 3.5 ? mix(mine * 0.04, vec3(0.025, 0.03, 0.038), uGearMetal)
          : uGearsStyle < 4.5 ? mix(mine * 0.2 + vec3(0.0, 0.01, 0.03), vec3(0.03, 0.13, 0.33), uGearMetal)
          : mix(mine * 0.24 + 0.17, vec3(0.46, 0.38, 0.27), uGearMetal);
        paper *= light;
        col = paper;
        if (uGearsStyle > 2.5) {
          if (uSurfTexture > 0.5) {
            vec4 look = surfLook(p * 7.0, pixel * 7.0);
            paper = surfPaint(paper) * surfRelief(look.xy);
            col = paper;
          }
          // Squared paper, with every fifth line stronger.
          vec2 small = abs(fract(p / 0.05 + 0.5) - 0.5) * 0.05, big = abs(fract(p / 0.25 + 0.5) - 0.5) * 0.25;
          float squares = max(0.4 * stroke(min(small.x, small.y), wide * 0.35, pixel), stroke(min(big.x, big.y), wide * 0.45, pixel));
          col = mix(col, markInk(), squares * (uGearsStyle > 4.5 ? 0.16 : 0.2) * uGearsPaper);
        }
        solid = uGearsPaper;
      }
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        if (fi >= uGearLayers) break;
        // From the back to the front: nearer gears are bigger and brighter.
        float depth = uGearLayers - 1.0 - fi;
        float scale = 1.0 / (uGearSize * pow(0.72, depth));
        float ca = cos(fi * 0.55 + 0.2), sa = sin(fi * 0.55 + 0.2);
        vec2 g = mat2(ca, sa, -sa, ca) * p * scale + vec2(fi * 3.37 + 0.5, fi * 5.71 + 0.5);
        gearTurn = t * (fi == 1.0 || fi == 3.0 ? -1.0 : 1.0) * (1.0 + depth * 0.35);
        layerDeep = depth;
        sheetAt = vec2(fi * 3.37 + 0.5, fi * 5.71 + 0.5);
        sheetScale = scale;
        if (uGearsStyle < 2.5) {
          float shade = uGearsStyle < 0.5 ? 0.68 : 0.45;
          col *= 1.0 - shade * gearShadow(g + vec2(-0.05, 0.08), fi);
        }
        float px = max(fwidth(p.y) * scale, 0.0005);
        pen = wide * scale / px;
        layerTurn = fi * 0.55 + 0.2;
        vec4 one = gearLayer(g, fi, px);
        if (uGearsStyle < 0.5) one.rgb *= pow(0.55, depth);
        else one.rgb = mix(uGearsStyle < 2.5 ? paper * 0.6 : paper, one.rgb, pow(0.62, depth));
        col = mix(col, one.rgb, one.a);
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
