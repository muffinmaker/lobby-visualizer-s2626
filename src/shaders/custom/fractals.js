import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Eight fractals in one visual. Each type turns a point into the same few numbers (a color
// position, a distance to the pattern's edge, a "thread" distance), and one shared part colors them.
//
// uTime only ever goes inside sin/cos/fract, never times a slider: otherwise moving that slider
// after a long day on screen would make the picture jump.
export default {
  id: 'fractals',
  label: 'Fractals',
  uniforms: {
    uFractalsThreads: {
      ...pct(0, 0, 1), label: 'Light threads',
      help: 'Thin glowing threads that wind through the fractal, also through its dark parts. 0 = none.',
    },
    uFractalsRelief: {
      ...pct(0, 0, 1), label: 'Raised look',
      help: 'Lights the pattern from one side, so it looks carved. 0 = flat.',
    },
    uFractalsLines: {
      ...pct(0, 0, 1), label: 'Map lines',
      help: 'Draws thin lines between the color steps, like height lines on a map. 0 = none.',
    },
    uFractalsWaves: {
      ...pct(0, 0, 1), label: 'Light waves',
      help: 'Soft waves of light travel through the pattern. 0 = off. Calm keeps them gentle.',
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
    uniform float uScale;
    uniform float uComplexity;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uFractal;
    uniform float uArms;
    uniform float uDive;
    uniform float uMorph;
    uniform float uBands;
    uniform float uGlow;
    uniform float uFractalsThreads;
    uniform float uFractalsRelief;
    uniform float uFractalsLines;
    uniform float uFractalsWaves;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    // What every fractal type hands to the coloring.
    float gV;      // color position, grows toward the edge of the pattern
    float gDist;   // distance to the edge, in fractal units
    float gTrap;   // how close the path came to the axes (light threads)
    float gInside; // 1 = never escapes (the dark heart of the set)

    vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
    vec2 cdiv(vec2 a, vec2 b) { return vec2(dot(a, b), a.y * b.x - a.x * b.y) / max(dot(b, b), 1e-30); }
    vec2 cis(float a) { return vec2(cos(a), sin(a)); }
    mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
    vec2 cpowi(vec2 z, float n) {
      vec2 r = z;
      for (int k = 1; k < 8; k++) {
        if (float(k) >= n) break;
        r = cmul(r, z);
      }
      return r;
    }

    // Edge of the main body of z^n + c: always a richly patterned place.
    vec2 bodyEdge(float angle, float n, out vec2 w) {
      w = pow(n, -1.0 / (n - 1.0)) * cis(angle);
      return w - cpowi(w, n);
    }

    void escapeTime(vec2 z, vec2 c, float n, float ship, float grow, float maxIter) {
      // Higher powers cost more per step but settle in fewer steps.
      if (n > 2.5) maxIter *= 2.0 / n;
      float dz = 1.0 - grow;
      float r2 = dot(z, z);
      float i = 0.0;
      gTrap = 1e3;
      gInside = 1.0;
      // Plain squares, the usual case, have a loop of their own: hundreds of rounds for every pixel.
      if (n < 2.5) for (int k = 0; k < 260; k++) {
        if (i >= maxIter) break;
        dz = min(2.0 * sqrt(r2) * dz + grow, 1e30);
        if (ship > 0.5) z = abs(z);
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        r2 = dot(z, z);
        if (i > 0.5) gTrap = min(gTrap, min(abs(z.x), abs(z.y)));
        i += 1.0;
        if (r2 > 400.0) { gInside = 0.0; break; }
      }
      else for (int k = 0; k < 260; k++) {
        if (i >= maxIter) break;
        dz = min(n * pow(sqrt(r2), n - 1.0) * dz + grow, 1e30);
        z = cpowi(z, n) + c;
        r2 = dot(z, z);
        if (i > 0.5) gTrap = min(gTrap, min(abs(z.x), abs(z.y)));
        i += 1.0;
        if (r2 > 400.0) { gInside = 0.0; break; }
      }
      float lr = 0.5 * log(max(r2, 1.0001));
      float smoothI = gInside > 0.5 ? maxIter : i + 1.0 - log(lr / 2.9957) / log(n);
      gV = log2(max(smoothI, 0.0) + 1.0) * 0.55;
      gDist = gInside > 0.5 ? 0.0 : sqrt(r2) * lr / max(dz, 1e-9);
    }

    void newton(vec2 z, float n, float m1, float m2) {
      // A step that is not exactly 1 twists the borders into swirls.
      vec2 stepSize = vec2(1.0 + 0.35 * m1, 0.55 * m2);
      float s = 0.0;
      gTrap = 1e3;
      for (int k = 0; k < 32; k++) {
        vec2 zn1 = cpowi(z, n - 1.0);
        vec2 dz = cmul(stepSize, cdiv(cmul(zn1, z) - vec2(1.0, 0.0), n * zn1));
        dz *= min(1.0, 8.0 / max(length(dz), 1e-6)); // near the middle a step can be endless
        z -= dz;
        float move = dot(dz, dz);
        s += exp(-1.0 / max(sqrt(move), 1e-4));
        gTrap = min(gTrap, abs(length(z) - 0.62));
        if (move < 1e-7) break;
      }
      float root = mod(floor(atan(z.y, z.x) / TAU * n + 0.5), n) / n;
      gV = root + s * 0.32;
      gDist = 0.35 * exp(-s * 1.1);
      gInside = 0.0;
    }

    // Copies of a polygon in its own corners (3 sides = the Sierpinski triangle).
    void polygons(vec2 z, float sides, float spread, float steps) {
      float s = 2.0;
      if (sides > 7.5) s = 3.4142;
      else if (sides > 6.5) s = 3.247;
      else if (sides > 5.5) s = 3.0;
      else if (sides > 4.5) s = 2.618;
      else if (sides > 3.5) s = 2.5;
      float w = TAU / sides;
      // Morph opens and closes the gaps. (Turning the copies instead would cut hard seams.)
      s *= 1.0 + spread;
      float grown = 1.0;
      float i = 0.0;
      gTrap = 1e3;
      gInside = 1.0;
      for (int k = 0; k < 30; k++) {
        if (i >= steps) break;
        vec2 corner = cis(floor((atan(z.y, z.x) - 1.5707963) / w + 0.5) * w + 1.5707963);
        z = corner + s * (z - corner);
        grown *= s;
        i += 1.0;
        gTrap = min(gTrap, min(abs(z.x), abs(z.y)));
        if (dot(z, z) > 36.0) { gInside = 0.0; break; }
      }
      float r = length(z);
      gV = (i - log(max(r, 1.0) / 6.0) / log(s)) * 0.24;
      gDist = max(r - 1.0, 0.0) / grown;
      // The smallest copies are filled, not dark holes.
      if (gInside > 0.5) { gInside = 0.0; gDist = 0.0; }
    }

    void snowflake(vec2 p, float bend, float steps) {
      p.x = abs(p.x);
      p.y -= 0.288675;
      vec2 n = vec2(0.5, -0.8660254);
      p -= max(0.0, dot(p - vec2(0.5, 0.0), n)) * n * 2.0;
      float a = 2.0943951 + bend;
      n = vec2(sin(a), cos(a));
      p.x += 0.5;
      float grown = 1.0;
      gTrap = 1e3;
      for (int k = 0; k < 14; k++) {
        if (float(k) >= steps) break;
        p *= 3.0;
        grown *= 3.0;
        p.x -= 1.5;
        p.x = abs(p.x) - 0.5;
        p -= n * min(0.0, dot(p, n)) * 2.0;
        gTrap = min(gTrap, abs(length(p) - 1.0) * 0.6);
      }
      gDist = length(p - vec2(clamp(p.x, -1.0, 1.0), 0.0)) / grown;
      gV = -log2(gDist + 1e-6) * 0.16 + (p.y > 0.0 ? 0.0 : 0.33);
      gInside = 0.0;
    }

    void bubbles(vec2 p, float size, float steps) {
      float grown = 1.0;
      float nearest = 1e3;
      gTrap = 1e3;
      for (int k = 0; k < 14; k++) {
        if (float(k) >= steps) break;
        p = -1.0 + 2.0 * fract(0.5 * p + 0.5);
        float r2 = max(dot(p, p), 1e-5);
        float f = size / r2;
        p *= f;
        grown *= f;
        nearest = min(nearest, r2);
        gTrap = min(gTrap, abs(p.x - p.y) * 0.5);
      }
      gDist = 0.25 * min(abs(p.y), abs(p.x)) / grown;
      gV = sqrt(nearest) * 0.9 + log(grown) * 0.07;
      gInside = 0.0;
    }

    void crystal(vec2 p, vec2 c, float steps) {
      float s = 0.0;
      float last = 0.0;
      float grown = 1.0;
      gTrap = 1e3;
      for (int k = 0; k < 24; k++) {
        if (float(k) >= steps) break;
        float r2 = max(dot(p, p), 1e-5);
        p = abs(p) / r2 - c;
        grown = min(grown / r2, 1e20);
        float len = length(p);
        s += exp(-1.0 / max(abs(len - last), 1e-3));
        last = len;
        gTrap = min(gTrap, min(abs(p.x), abs(p.y)));
      }
      gV = s * 0.16;
      gDist = 0.4 * gTrap / max(sqrt(grown), 1.0);
      gInside = 0.0;
    }

    void main() {
      float kind = floor(uFractal + 0.5);
      float arms = clamp(floor(uArms + 0.5), 2.0, 8.0);
      float t = uTime;
      float detail = clamp(uComplexity / 3.0, 0.0, 1.0);
      float zoom = max(uZoom, 0.1) * sqrt(max(uScale, 0.05) / 1.0678);
      vec2 scr = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - vec2(uPanX, uPanY) * 0.05;

      // One dive: in, and back out. Every dive picks the next spot; at the turning point
      // the view is the same for all spots, so the change can't be seen.
      float cycle = t * 0.2 + 0.12;
      float diveNo = floor(cycle);
      float dive = uDive * (0.5 - 0.5 * cos(fract(cycle) * TAU));
      float spot = mod(diveNo, 4.0);

      // Two slow, never quite repeating swings for Morph.
      float m1 = uMorph * (0.65 * sin(t * 1.3) + 0.35 * sin(t * 0.83 + 1.0));
      float m2 = uMorph * (0.65 * cos(t * 1.07) + 0.35 * sin(t * 0.59 + 2.0));

      if (uLifeKind > 0.5) {
        // Another seed or life: the whole shape is bent another way.
        m1 += 0.5 * sin(uLifeKind * 2.4);
        m2 += 0.5 * cos(uLifeKind * 3.7);
      }

      float size = 2.6;
      float octaves = 6.0;
      vec2 home = vec2(0.0);
      vec2 goal = vec2(0.0);
      vec2 c = vec2(0.0);
      vec2 w = vec2(0.0);

      if (kind < 0.5) {
        // Julia: ride just outside the edge of the main body, dive at the spiral's eye.
        c = bodyEdge(1.95 + 2.2 * m1, arms, w) * (1.035 + 0.02 * m2);
        for (int k = 0; k < 4; k++) {
          vec2 wn1 = cpowi(w, arms - 1.0);
          w -= cdiv(cmul(wn1, w) + c - w, arms * wn1 - vec2(1.0, 0.0));
        }
        goal = w;
        octaves = 5.0;
      } else if (kind < 1.5) {
        if (arms < 2.5) {
          home = vec2(-0.6, 0.0);
          goal = spot < 0.5 ? vec2(-0.743643887, 0.131825904)
            : spot < 1.5 ? vec2(-0.1010963638, 0.9562865108)
            : spot < 2.5 ? vec2(-0.77568377, 0.13646737)
            : vec2(-0.16070135, 1.0375665);
          octaves = 10.0;
        } else {
          goal = bodyEdge(0.9 + spot * 1.7, arms, w);
        }
      } else if (kind < 2.5) {
        size = 3.0;
        home = vec2(-0.45, 0.5);
        goal = spot < 1.5 ? vec2(-1.7625, 0.0280) : vec2(-1.8613, 0.0040);
        octaves = 6.0;
      } else if (kind < 3.5) {
        // The nearest small copy of the middle star.
        float n = min(arms + 1.0, 8.0);
        size = 3.0;
        goal = pow(n - 1.0, -1.0 / n) * cis(3.1415927 / n);
        octaves = 3.0;
      } else if (kind < 4.5) {
        size = 2.4;
        goal = vec2(0.0, 1.0);
        octaves = 8.0;
      } else if (kind < 5.5) {
        size = 1.5;
        goal = vec2(0.5, 0.288675);
        octaves = 8.0;
      } else if (kind < 6.5) {
        size = 2.4;
        goal = vec2(1.0, 0.0);
      } else {
        size = 1.7;
        goal = vec2(0.62, 0.41);
        octaves = 4.0;
      }

      float depth = dive * octaves;
      float shrink = exp2(-depth);
      vec2 p = (turn(depth * 0.22) * scr) * size * shrink;
      p += mix(goal, home, shrink * shrink);
      float px = size * shrink / (zoom * 900.0);

      // More arms on the types that have no arms of their own: mirrored slices.
      if (kind > 4.5 && arms > 2.5) {
        float seg = TAU / arms;
        float a = abs(mod(atan(p.y, p.x) + seg * 0.5, seg) - seg * 0.5);
        p = length(p) * cis(a);
      }

      if (kind < 0.5) escapeTime(p, c, arms, 0.0, 0.0, 40.0 + 180.0 * detail + depth * 6.0);
      else if (kind < 1.5) {
        // Morph starts the sum a little off zero, which bends the whole set.
        escapeTime(vec2(m1, m2) * 0.22 * shrink, p, arms, 0.0, 1.0, 40.0 + 120.0 * detail + depth * 9.0);
      } else if (kind < 2.5) {
        p.y = -p.y; // masts up
        escapeTime(vec2(m1, m2) * 0.04 * shrink, p, arms, 1.0, 1.0, 50.0 + 170.0 * detail + depth * 8.0);
      } else if (kind < 3.5) newton(p, min(arms + 1.0, 8.0), m1, m2);
      else if (kind < 4.5) polygons(p, min(arms + 1.0, 8.0), 0.16 * m1, 5.0 + 9.0 * detail + depth);
      else if (kind < 5.5) snowflake(p, m1 * 0.22, 2.0 + 6.0 * detail + depth * 0.6);
      else if (kind < 6.5) bubbles(p, 1.12 + 0.22 * m1, 4.0 + 9.0 * detail);
      else crystal(p, vec2(0.72 + 0.16 * m1, 0.46 + 0.14 * m2), 3.0 + 10.0 * detail);

      // ---------- shared coloring ----------
      float along = gV * uBands;
      float hue = colorLook(gV, scr, t * 0.3, along * 0.6 + t * 0.3);
      vec3 ink = namedPalette(hue, uPalette);
      vec3 ink2 = namedPalette(hue + 0.4, uPalette);

      float shade = 0.5 + 0.5 * cos(along * TAU);
      vec3 col = mix(ink * 0.22, ink, shade * shade) * 0.72;

      if (uFractalsRelief > 0.001) {
        vec2 slope = vec2(dFdx(along), dFdy(along)) * 40.0;
        float light = dot(normalize(vec3(-slope, 1.0)), normalize(vec3(-0.6, 0.7, 0.45)));
        col *= mix(1.0, 0.25 + 1.5 * max(light, 0.0), uFractalsRelief);
      }
      if (uFractalsLines > 0.001) {
        float l = along * 3.0;
        float width = max(fwidth(l), 1e-4);
        float line = 1.0 - smoothstep(0.6, 1.8, abs(fract(l - 0.5) - 0.5) / width);
        col += ink2 * line * uFractalsLines * (1.0 - smoothstep(0.25, 0.7, width));
      }
      if (uFractalsWaves > 0.001) {
        float wave = 0.5 + 0.5 * sin(gV * 5.0 - t * 9.0);
        col *= 1.0 + uFractalsWaves * (1.5 * wave * wave - 0.6);
      }

      // Closer to the edge than a pixel the colors turn to noise: fade to the glow color there.
      float edgePx = gDist / px;
      float busy = smoothstep(0.12, 0.6, fwidth(along));
      float fine = max(exp(-edgePx * 0.8), busy);
      // Bubbles and Crystal are nearly all edge: a full halo would wash them out.
      float halo = exp(-edgePx / (3.0 + 22.0 * uGlow)) * (kind > 5.5 ? 0.3 : 1.0);
      // (its hue skips the fast-changing part, so neighbouring pixels agree)
      vec3 edgeInk = namedPalette(colorLook(0.5, scr, t * 0.3, t * 0.3 + 0.45 + length(scr) * 0.25), uPalette);
      col = mix(col, edgeInk * 0.55, fine * 0.9 * (1.0 - gInside));
      col += edgeInk * halo * uGlow * 0.5 * (1.0 - gInside);
      col = mix(col, ink * (0.03 + 0.12 * exp(-gTrap * 7.0)), gInside);

      if (uFractalsThreads > 0.001) {
        float thread = exp(-gTrap * 26.0) + 0.35 * exp(-gTrap * 6.0);
        col += namedPalette(hue * 0.5 + gTrap * 1.5 + 0.2, uPalette) * thread * uFractalsThreads;
      }

      if (uLifeOn > 0.5) {
        // Life cycle: the color floods out from the edge of the shape, and dries up again.
        float reach = 0.004 + 1.6 * pow(uLifeGrow * (1.0 - uLifeOld), 2.5);
        float wet = smoothstep(reach, reach * 0.4, gDist);
        col *= mix(0.04 + 0.96 * wet, 0.25 + 0.75 * uLifeGrow * (1.0 - uLifeOld), gInside);
      }

      col += col * uBloom * 0.25;
      // Soft shoulder, so bright palettes keep their color instead of turning white.
      col /= 1.0 + 0.45 * max(col.r, max(col.g, col.b));
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
