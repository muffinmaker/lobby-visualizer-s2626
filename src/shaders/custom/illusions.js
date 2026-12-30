import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, choice, pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Classic optical illusions. Each one works out a brightness from 0 (dark) to 1 (light) for
// every pixel, and shades() turns that into colors: the tricks depend on light and dark, so
// the palette may only change the hue. uTrick = 0 takes the trick away and shows what is
// really there. Only the picked illusion is calculated.
// Speed 100 moves uTime by 1.2 a second. Moving stripes use at most 2.4 stripes per uTime,
// so no spot on the screen ever flashes 3 times a second or more. Keep turning stays slow
// (0.3 radians a second at most) for the same reason: the thin stripes far out move fastest.
export default {
  id: 'illusions',
  label: 'Optical Illusions',
  uniforms: {
    uIllusionsRainbow: {
      ...pct(0, 0, 1), label: 'Rainbow',
      help: 'Spreads more palette colors across the picture. 0 = one pair of colors. Needs Color amount above 0.',
    },
    uIllusionsWave: {
      ...pct(0, 0, 1), label: 'Wavy',
      help: 'Bends the whole pattern in slow waves. 0 = straight.',
    },
    uIllusionsReveal: {
      ...pct(0, 0, 1), label: 'Show the secret',
      help: 'Now and then the trick fades away, so people can see what is really there, and then it comes back. 0 = never.',
    },
    uIllusionsSwap: {
      ...choice(0, 'Swap light and dark', ['Off', 'On']),
      help: 'Makes the dark parts light and the light parts dark.',
    },
    // Dragging with the mouse moves Turn; a one-finger swipe moves Keep turning (src/turning.js).
    uIllusionsTurn: {
      ...center(50, -3.1416, 3.1416), label: 'Turn',
      help: 'Turns the pattern around its middle. Drag the picture with the mouse to do the same. 50 is upright.',
    },
    uIllusionsSpin: {
      ...center(50, -0.3, 0.3), label: 'Keep turning',
      help: 'Keeps the pattern slowly turning. 50 is still, right is clockwise, left is the other way. On a phone, swipe with one finger.',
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
    uniform float uIllusion;
    uniform float uTrick;
    uniform float uDensity;
    uniform float uTint;
    uniform float uSway;
    uniform float uIllusionsRainbow;
    uniform float uIllusionsWave;
    uniform float uIllusionsReveal;
    uniform float uIllusionsSwap;
    uniform highp float uIllusionsTurn; // "highp" keeps it live while the slider is at 50, see orb.js
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Soft-edged step: w is the size of one pixel in the same units as d.
    float edge(float d, float w) {
      return smoothstep(-w, w, d);
    }

    // Half dark, half light, once per 1 of x. Stripes finer than a pixel turn into even grey.
    float stripes(float x, float w) {
      float s = edge(abs(fract(x) - 0.5) - 0.25, max(w, 1e-4) * 0.75);
      return mix(s, 0.5, smoothstep(0.3, 0.6, w));
    }

    float checker(vec2 q, vec2 w) {
      float a = stripes(q.x, w.x);
      float b = stripes(q.y, w.y);
      return a + b - 2.0 * a * b;
    }

    // Disc of black, dark, white, light steps around each ring. The eye reads that order as
    // turning. Without the trick both middle steps are the same grey, and it stands still.
    float snakeDisc(vec2 f, float r, float radius, float count, float dir, float turn, float px, float trick) {
      float rr = r / radius;
      float ringPos = log(max(rr, 0.02)) / log(0.76);
      float ring = floor(ringPos);
      float a = (atan(f.y, f.x) + turn) / TAU * count * dir + 0.5 * mod(ring, 2.0);
      float u = fract(a);
      float w = max(px * count / (TAU * max(r, 0.01)), 0.002);
      float darkStep = mix(0.5, 0.3, trick);
      float lightStep = mix(0.5, 0.72, trick);
      float v = mix(0.0, darkStep, edge(u - 0.18, w));
      v = mix(v, 1.0, edge(u - 0.5, w));
      v = mix(v, lightStep, edge(u - 0.68, w));
      v = mix(v, 0.0, edge(u - 1.0 + w, w));
      return mix(0.04, v, edge(rr - 0.12, px / radius));
    }

    float snakes(vec2 p, float px, float trick, float t) {
      float cell = mix(1.0, 0.3, uDensity);
      vec2 q = p / cell + 0.5; // a big disc sits in the middle
      px /= cell;
      vec2 id = floor(q);
      vec2 f = fract(q) - 0.5;
      float odd = mod(id.x + id.y, 2.0);
      float turn = uSway * 0.5 * sin(t * 1.3 + odd * 3.14159);
      float r = length(f);
      if (r < 0.49) return snakeDisc(f, r, 0.49, 26.0, odd < 0.5 ? 1.0 : -1.0, turn, px, trick);
      // Smaller discs fill the gaps in the corners.
      vec2 g = fract(q + 0.5) - 0.5;
      vec2 gid = floor(q + 0.5);
      float godd = mod(gid.x + gid.y, 2.0);
      float gr = length(g);
      if (gr < 0.205) return snakeDisc(g, gr, 0.205, 18.0, godd < 0.5 ? -1.0 : 1.0, uSway * 0.5 * sin(t * 1.3 + godd * 3.14159), px, trick);
      return 0.5;
    }

    // Fraser's false spiral: every ring is a true circle, but its tilted dashes pull the eye inward.
    float falseSpiral(vec2 p, float px, float trick, float t) {
      float r = max(length(p), 1e-4);
      float gap = mix(0.34, 0.13, uDensity);
      float n = 2.0 * floor(TAU / (gap * 2.5) + 0.5); // even, so the background meets up all the way round
      float a = atan(p.y, p.x) / TAU + t * 0.03 + uSway * 0.08 * sin(t * 1.1);
      float v = log(r) / gap;
      float ring = floor(v);
      float fv = v - ring - 0.5;
      float wa = px * n / (TAU * r);
      float wv = px / (r * gap);
      float dash = stripes(n * a - fv * trick * 1.3, wa + wv * trick);
      // The background leans the same way, in quieter greys.
      float back = mix(0.3, 0.62, stripes(n * 0.5 * a - v * trick * 0.5 + 0.25 * mod(ring, 2.0) * (1.0 - trick), wa + wv));
      float cord = 1.0 - edge(abs(fv) - 0.2, wv);
      return mix(mix(back, dash, cord), 0.0, 1.0 - edge(r - 0.012, px));
    }

    // Café wall: all the lines are level, but shifted tiles make them look slanted.
    float cafeWall(vec2 p, float px, float trick, float t) {
      float h = mix(0.17, 0.05, uDensity);
      float y = p.y / h;
      float row = floor(y);
      float fy = y - row;
      float lean = mix(1.0, sin(t * 1.4), uSway);
      float shift = trick * 0.25 * lean * (mod(row, 2.0) - 0.5);
      float tile = stripes(p.x / (h * 2.2) + shift + t * 0.12, px / (h * 2.2));
      float mortar = 1.0 - edge(min(fy, 1.0 - fy) - 0.035, px / h);
      return mix(tile, 0.5, mortar);
    }

    // Flat checkerboard that seems to swell into a ball. shade darkens its rim.
    float bulge(vec2 p, float trick, float t, out float shade) {
      vec2 c = uSway * vec2(0.45 * sin(t * 0.9), 0.16 * sin(t * 1.37));
      vec2 d = p - c;
      float radius = 0.46;
      float rr = clamp(length(d) / radius, 1e-3, 1.0);
      float ball = asin(rr) / rr / 1.5707963;
      d *= mix(1.0, ball * ball, trick);
      shade = 1.0 - trick * 0.55 * smoothstep(0.55, 1.0, rr) * (1.0 - smoothstep(0.985, 1.0, rr));
      vec2 q = (d + c) / mix(0.24, 0.07, uDensity) + vec2(0.25 + t * 0.2, 0.25);
      return checker(q, fwidth(q));
    }

    // Scintillating grid: dark spots seem to blink in the white dots you are not looking at.
    float sparkleGrid(vec2 p, float px, float trick, float t) {
      float cell = mix(0.22, 0.07, uDensity);
      vec2 q = rot(0.785 + uSway * 0.4 * sin(t * 0.8)) * p / cell + vec2(t * 0.15, 0.0);
      float w = px / cell;
      vec2 f = abs(fract(q) - 0.5);
      float line = 1.0 - edge(min(f.x, f.y) - 0.1, w);
      float dotSpot = 1.0 - edge(length(f) - 0.155, w);
      return mix(line * 0.5, mix(0.5, 1.0, trick), dotSpot);
    }

    // Every dot only slides back and forth on a straight line; together they look like a rolling wheel.
    float rollingDots(vec2 p, float px, float trick, float t) {
      float wide = 0.98;
      vec2 id = floor(p / wide + 0.5);
      vec2 f = p - id * wide;
      float dir = mod(id.x + id.y, 2.0) < 0.5 ? 1.0 : -1.0;
      f = rot(uSway * 0.6 * sin(t * 0.7)) * f;
      float n = floor(mix(3.0, 16.0, uDensity) + 0.5);
      float radius = 0.42;
      float size = mix(0.04, 0.024, uDensity);
      float r = length(f);
      float v = mix(0.0, 0.16, 1.0 - edge(r - radius - size - 0.01, px));
      float track = 0.0;
      float dots = 0.0;
      for (int i = 0; i < 16; i++) {
        float fi = float(i);
        if (fi >= n) break;
        float th = fi / n * 3.14159265;
        vec2 along = vec2(cos(th), sin(th));
        float where = radius * cos(dir * t * 5.0 + th);
        dots = max(dots, 1.0 - edge(length(f - along * where) - size, px));
        track = max(track, 1.0 - edge(abs(dot(f, vec2(-along.y, along.x))) - 0.002, px));
      }
      track *= 1.0 - edge(r - radius, px);
      v = mix(v, 0.6, track * (1.0 - trick));
      return mix(v, 1.0, dots);
    }

    // Two plain sets of rings; where they cross, new curves appear that nobody drew.
    float moire(vec2 p, float px, float trick, float t) {
      float freq = mix(12.0, 46.0, uDensity);
      float apart = trick * 0.22 * (1.0 + uSway * 0.7 * sin(t * 1.7));
      vec2 c = apart * vec2(cos(t * 0.6), sin(t * 0.6));
      float a = stripes(length(p - c) * freq, px * freq);
      float b = stripes(length(p + c) * freq, px * freq);
      return max(a * b, 0.36 * max(a, b));
    }

    // Stare at the middle for 20 seconds, then look away: the room seems to move.
    float hypno(vec2 p, float px, float trick, float t) {
      float r = max(length(p), 1e-4);
      float arms = floor(mix(1.0, 12.0, uDensity) + 0.5);
      float coil = trick * (2.4 + uSway * 0.9 * sin(t * 0.9));
      float x = arms * atan(p.y, p.x) / TAU + coil * log(r) - t * 2.4;
      return stripes(x, px / r * (arms / TAU + coil));
    }

    vec3 clearInk(float hue) {
      vec3 ink = namedPalette(hue, uPalette);
      // Take out most of the grey, so dark steps stay colorful instead of muddy.
      ink -= 0.7 * min(ink.r, min(ink.g, ink.b));
      return ink / max(max(ink.r, max(ink.g, ink.b)), 0.05);
    }

    // Brightness 0–1 to a color that is just as dark or light.
    vec3 shades(float v, float hue) {
      vec3 a = clearInk(hue);
      vec3 b = clearInk(hue + 0.4);
      vec3 c = mix(b * 0.05, b * 0.4, smoothstep(0.0, 0.33, v));
      c = mix(c, a * 0.8, smoothstep(0.33, 0.7, v));
      c = mix(c, mix(a, vec3(1.0), 0.35), smoothstep(0.7, 1.0, v));
      return mix(vec3(v), c, uTint) * (1.0 - uBlackness);
    }

    void main() {
      float zoom = max(uZoom, 0.25);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - vec2(uPanX, uPanY) * 0.05;
      float px = max(abs(dFdy(p.y)), 1e-5) * 0.75;
      float t = uTime;
      float turnC = cos(uIllusionsTurn), turnS = sin(uIllusionsTurn);
      p = vec2(turnC * p.x - turnS * p.y, turnS * p.x + turnC * p.y);
      vec2 flat_p = p;
      p += uIllusionsWave * 0.07 * vec2(sin(p.y * 5.0 + t * 1.6), sin(p.x * 4.0 - t * 1.3));

      float secret = uIllusionsReveal * smoothstep(0.55, 0.9, 0.5 - 0.5 * cos(t * 1.2));
      float trick = uTrick * (1.0 - secret);

      float which = floor(uIllusion + 0.5);
      float shade = 1.0;
      float v;
      if (which < 0.5) v = snakes(p, px, trick, t);
      else if (which < 1.5) v = falseSpiral(p, px, trick, t);
      else if (which < 2.5) v = cafeWall(p, px, trick, t);
      else if (which < 3.5) v = bulge(p, trick, t, shade);
      else if (which < 4.5) v = sparkleGrid(p, px, trick, t);
      else if (which < 5.5) v = rollingDots(p, px, trick, t);
      else if (which < 6.5) v = moire(p, px, trick, t);
      else v = hypno(p, px, trick, t);
      v = clamp(v, 0.0, 1.0);
      if (uIllusionsSwap > 0.5) v = 1.0 - v;

      float hue = colorLook(length(flat_p), flat_p, t * 0.06, t * 0.03);
      hue += uIllusionsRainbow * (flat_p.x * 0.5 + flat_p.y * 0.35 + t * 0.06);
      vec3 col = shades(v, hue) * shade * 0.8;
      if (uLifeOn > 0.5) {
        // Life cycle: it is drawn from the middle outwards, and wiped out again.
        float far = length((vUv - 0.5) * vec2(uAspect, 1.0)) + 0.06 * v;
        float reach = 0.16 + 1.3 * uLifeGrow * (1.0 - 0.9 * uLifeOld);
        col *= smoothstep(reach, reach - 0.12, far);
      }
      col += col * uBloom * 0.15;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
