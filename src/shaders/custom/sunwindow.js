import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { SOLARPUNK_GLSL } from '../solarpunk.js';

// Solarpunk: a stained-glass window. A sunflower made of sun panels, vines on both sides, hills below,
// and daylight that wanders behind the glass.

export default {
  id: 'sunwindow',
  label: 'Sun Window',
  fed: ['uSunwindowRun'],
  frame(u, step) {
    u.uSunwindowRun.value += step * u.uSunWander.value;
  },
  uniforms: {
    uSunwindowShimmer: {
      ...pct(0, 0, 1), label: 'Shimmer',
      help: 'Single pieces of glass light up softly and fade again, as if leaves moved outside. 0 = none.',
    },
    uSunwindowCells: {
      ...pct(0, 0, 1), label: 'Sun panels',
      help: 'Turns the petals of the sunflower into blue sun panels with fine silver lines. 0 = plain glass.',
    },
    uSunwindowFrame: {
      ...pct(0, 0, 1), label: 'Border',
      help: 'A border of small square panes around the window. 0 = none, higher = wider.',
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
    uniform float uSunPetals;
    uniform float uSunSize;
    uniform float uRayPanes;
    uniform float uWhiplash;
    uniform float uVines;
    uniform float uGlassHills;
    uniform float uLead;
    uniform float uDaylight;
    uniform float uNatural;
    uniform float uSurfShine;
    uniform float uSunwindowRun;
    uniform float uSunwindowShimmer;
    uniform float uSunwindowCells;
    uniform float uSunwindowFrame;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${SOLARPUNK_GLSL}

    varying vec2 vUv;

    // The pane this pixel is in: its color, its number, and how far away its lead is.
    vec3 ink;
    float pane, lead, order;

    // Lay a shape over what is there. d: how far outside it we are (below 0 = inside).
    void lay(float d, vec3 color, float id, float edge, float when) {
      if (d < 0.0) {
        ink = color; pane = id; order = when;
        lead = min(edge, -d);
      } else lead = min(lead, d);
    }

    float stemAt(float y, float phase) {
      return (0.075 * sin(y * 4.6 + phase) + 0.025 * sin(y * 11.0 + phase * 2.0)) * (0.35 + 0.65 * uWhiplash);
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      gP = p;
      float px = fwidth(p.y);
      float wide = max(uAspect * 0.5, 0.28);
      float kind = uLifeKind;
      vec2 mid = vec2(0.0, 0.07);
      float R = uSunSize * min(1.0, wide / 0.5);

      // The sky: rays that bend like whips, cut into panes by arcs.
      vec2 q = p - mid;
      float r = max(length(q), 1e-4);
      float side = q.x < 0.0 ? -1.0 : 1.0;
      float turn = atan(abs(q.x), q.y) / 3.14159265;
      float bent = turn + uWhiplash * 0.085 * sin(r * 7.0 - 1.4 + kind) * smoothstep(0.0, 0.16, turn) * smoothstep(1.0, 0.84, turn);
      float n = max(floor(uRayPanes + 0.5), 2.0);
      float s = bent * n + 0.5;
      float ray = floor(s), sf = fract(s);
      float a1 = log(r / R) * 2.1 + 0.9 * hash1(ray + 3.0 + kind) + 0.35 * sin(ray * 2.0);
      float arc = floor(a1), af = fract(a1);
      pane = ray * 7.0 + arc * 31.0 + (side > 0.0 || ray < 0.5 || ray > n - 0.5 ? 0.0 : 113.0); // the panes in the middle go across
      lead = min(min(sf, 1.0 - sf) * 3.14159265 / n * r, min(af, 1.0 - af) * r / 2.1);
      float middle = R * exp((arc + 0.5 - 0.9 * hash1(ray + 3.0 + kind) - 0.35 * sin(ray * 2.0)) / 2.1);
      float out1 = clamp((middle - R) / 0.75, 0.0, 1.0); // one color for each pane
      float odd = hash1(pane + kind);
      vec3 near = mod(ray, 2.0) < 0.5 ? vec3(0.98, 0.76, 0.32) : vec3(0.97, 0.62, 0.36);
      vec3 far = mix(vec3(0.24, 0.6, 0.66), vec3(0.16, 0.42, 0.62), odd);
      // Clear steps from gold to blue: colors halfway between the two are dull.
      float step1 = out1 + 0.24 * (odd - 0.5);
      vec3 between = odd < 0.5 ? vec3(0.9, 0.52, 0.46) : vec3(0.5, 0.7, 0.42);
      ink = dye(step1 < 0.3 ? near : step1 < 0.42 ? between : far, 0.12 + 0.62 * out1 + 0.08 * odd);
      order = 0.25 + 0.55 * out1 + 0.2 * odd;

      // Hills, from far to near, with a river between them.
      if (uGlassHills > 0.001) {
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float ph = fi * 2.3 + kind * 1.9;
          float x = p.x * (1.7 + 0.5 * fi);
          float top = -0.5 + uGlassHills * (0.4 - 0.088 * fi) + 0.052 * sin(x * 1.6 + ph) * (0.4 + 0.6 * uWhiplash) + 0.018 * sin(x * 3.7 + ph * 2.0);
          float slope = (0.052 * 1.6 * cos(x * 1.6 + ph) * (0.4 + 0.6 * uWhiplash) + 0.018 * 3.7 * cos(x * 3.7 + ph * 2.0)) * (1.7 + 0.5 * fi);
          float d = (p.y - top) / sqrt(1.0 + slope * slope);
          if (d > 0.1) continue;
          bool river = i == 2;
          float cut = river ? (p.x + 0.8 * d) * 2.6 + fi : (p.x + (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * (d * 1.1 + d * d * 4.0)) * (6.5 - fi) + fi * 0.37;
          float id = floor(cut), f = fract(cut);
          float h = hash1(id + fi * 17.0 + kind);
          vec3 green = river ? mix(vec3(0.2, 0.55, 0.7), vec3(0.4, 0.75, 0.78), h) : mix(vec3(0.16, 0.44, 0.22), vec3(0.6, 0.72, 0.24), 0.75 * h + 0.08 * fi);
          float e = min(f, 1.0 - f) / (river ? 2.6 : 6.5 - fi) * 0.8;
          if (river) e = min(e, abs(d + 0.045 + 0.012 * sin(p.x * 14.0)));
          lay(d, dye(green, (river ? 0.68 : 0.3) + 0.12 * h), 400.0 + id + fi * 41.0 + (river && d < -0.045 ? 7.0 : 0.0), e, 0.15 * fi + 0.35 * h);
        }
      }

      // Vines climb up on both sides, with a flower at the tip.
      float climb = uVines * (uLifeOn > 0.5 ? 0.12 + 0.88 * uLifeGrow : 1.0);
      if (uVines > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float ph = 1.2 + fi * 2.6 + kind * 1.3;
          float foot = wide * (0.86 - 0.36 * fi) + 0.02;
          if (i == 1 && wide < 0.6) break;
          float tip = -0.5 + (0.92 - 0.3 * fi) * climb;
          vec2 v = vec2(abs(p.x) - foot, p.y);
          if (abs(v.x) > 0.36) continue;
          float across = v.x - stemAt(v.y, ph);
          float grid = 0.115;
          for (int k = -2; k <= 1; k++) {
            float id = floor(v.y / grid) + float(k);
            float y0 = (id + 0.5) * grid;
            float fresh = smoothstep(tip + 0.02, tip - 0.16, y0);
            if (fresh < 0.05 || y0 < -0.62) continue;
            float hand = mod(id, 2.0) < 0.5 ? 1.0 : -1.0;
            vec2 l = v - vec2(stemAt(y0, ph), y0);
            l.x *= hand;
            l = rot(-(0.52 + 0.25 * hash1(id + fi * 9.0 + kind))) * l;
            float long1 = (0.15 + 0.045 * hash1(id + 5.0 + kind)) * fresh;
            l.y += 0.9 * uWhiplash * l.x * (l.x - long1);
            float t = clamp(l.x / long1, 0.0, 1.0);
            float half1 = 0.047 * fresh * pow(sin(3.14159265 * pow(t, 0.8)), 0.85);
            float d = max(abs(l.y) - half1, max(-l.x, l.x - long1)) * 0.85;
            float upper = step(0.0, l.y);
            float h = hash1(id * 3.0 + upper + fi * 23.0 + kind);
            lay(d, dye(mix(vec3(0.12, 0.42, 0.24), vec3(0.5, 0.7, 0.26), 0.25 + 0.55 * upper + 0.2 * h), 0.26 + 0.14 * h),
              700.0 + id * 2.0 + upper + fi * 90.0, abs(l.y), 0.3);
          }
          lay(max(abs(across) - 0.0085, p.y - tip), dye(vec3(0.2, 0.36, 0.16), 0.22), 690.0 + fi, 1.0, 0.0);
          vec2 b = v - vec2(stemAt(tip, ph), tip);
          float fr = length(b);
          float open1 = smoothstep(0.15, 0.6, climb) * (0.075 - 0.012 * fi);
          if (fr < 0.12 && open1 > 0.004) {
            float an = atan(b.y, b.x) / TAU * 7.0;
            float leaf = floor(an), lf = abs(fract(an) - 0.5) * 2.0;
            float d = fr - open1 * (1.0 - 0.38 * lf * lf);
            lay(d, dye(mix(vec3(1.0, 0.56, 0.6), vec3(1.0, 0.8, 0.74), hash1(leaf + kind)), 0.86), 960.0 + leaf + fi * 9.0, (1.0 - lf) * fr * 0.42, 0.72);
            lay(fr - open1 * 0.32, dye(vec3(0.98, 0.8, 0.36), 0.1), 980.0 + fi, 1.0, 0.7);
          }
        }
      }

      // The sunflower: two rings of petals around a heart of seeds, which lie in spirals like in a real one.
      float petals = max(floor(uSunPetals + 0.5), 3.0);
      float ang = atan(q.x, q.y) / TAU;
      float slow = 0.012 * sin(uSunwindowRun * 0.4);
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float full = R * (1.0 - 0.2 * fi);
        if (r > full * 1.08) { lead = min(lead, r - full); continue; }
        float g = (ang + slow) * petals + 0.5 * fi;
        float id = floor(g), f = abs(fract(g) - 0.5) * 2.0;
        // Wide in the middle, with a point at the end.
        float reach = clamp((r / full - 0.45) / 0.55, 0.0, 1.0);
        float d = (f - (1.0 - pow(reach, 1.7)) * 0.985) * r * 3.14159265 / petals * 0.8;
        d = max(d, r - full);
        float h = hash1(mod(id, petals) + fi * 51.0 + kind);
        vec3 gold = mix(mix(vec3(0.99, 0.72, 0.2), vec3(0.96, 0.52, 0.2), fi), vec3(1.0, 0.82, 0.42), h * 0.6);
        gold = dye(gold, 0.05 + 0.1 * fi + 0.06 * h);
        float rib = f * r * 3.14159265 / petals;
        if (uSunwindowCells > 0.001) {
          vec3 cell = mix(vec3(0.1, 0.26, 0.56), vec3(0.16, 0.42, 0.66), h);
          cell = dye(cell, 0.62 + 0.1 * h);
          float bars = lineAt(fract(r / R * 13.0) - 0.5, 0.09 + px * 14.0 / R);
          gold = mix(gold, mix(cell, vec3(0.78, 0.86, 0.9), bars * 0.75), uSunwindowCells);
        }
        lay(d, gold, 1100.0 + mod(id, petals) + fi * 50.0, rib + (f < 0.5 && r > full * 0.93 ? 1.0 : 0.0), 0.12 + 0.12 * h);
      }
      float heart = R * 0.5;
      if (r < heart) {
        float m = max(floor(petals * 0.8 + 0.5), 5.0);
        float u = log(r / heart) * m / TAU;
        float g1 = ang * m + u, g2 = ang * m - u;
        float c1 = floor(g1), c2 = floor(g2);
        float e = min(min(fract(g1), 1.0 - fract(g1)), min(fract(g2), 1.0 - fract(g2))) * r * TAU / m * 0.7;
        float h = hash1(mod(c1, m) * 3.1 + mod(c2, m) * 7.7 + kind);
        float in1 = r / heart;
        lay(r - heart, dye(mix(mix(vec3(0.6, 0.3, 0.12), vec3(0.93, 0.6, 0.2), h), vec3(0.45, 0.55, 0.2), 0.4 * (1.0 - in1)), 0.02 + 0.12 * h), 1300.0 + h * 90.0, mix(1.0, e, smoothstep(0.14, 0.2, in1)), 0.05);
        lay(r - heart * 0.17, dye(vec3(0.98, 0.84, 0.46), 0.1), 1299.0, 1.0, 0.0);
      } else lead = min(lead, r - heart);

      if (uSunwindowFrame > 0.001) {
        vec2 far1 = (0.5 - abs(vUv - 0.5)) * vec2(uAspect, 1.0) / max(uZoom, 0.1);
        float band = 0.025 + 0.065 * uSunwindowFrame;
        float d = min(far1.x, far1.y) - band;
        if (d < 0.0) {
          vec2 all = vec2(uAspect, 1.0) / max(uZoom, 0.1);
          bool upright = far1.x < far1.y;
          float len = upright ? all.y : all.x;
          float count = max(floor(len / band * 0.8), 4.0);
          float g = (upright ? vUv.y : vUv.x) * count;
          float id = floor(g), f = fract(g);
          float h = hash1(id * 1.7 + (upright ? 40.0 : 0.0) + kind);
          float corner = step(far1.x, band) * step(far1.y, band);
          lay(d, dye(corner > 0.5 ? vec3(0.9, 0.52, 0.3) : mod(id, 2.0) < 0.5 ? mix(vec3(0.1, 0.36, 0.4), vec3(0.16, 0.5, 0.42), h) : mix(vec3(0.86, 0.68, 0.3), vec3(0.6, 0.7, 0.3), h), 0.4 + 0.3 * h),
            2000.0 + id + (upright ? 300.0 : 0.0), corner > 0.5 ? max(band - far1.x, 0.0) + max(band - far1.y, 0.0) : min(f, 1.0 - f) * len / count, 0.9);
        }
        lead = min(lead, abs(d));
      }

      // Daylight wanders behind the window, and every piece of glass lets it through a little differently.
      float h1 = hash1(pane * 1.37 + 0.5), h2 = hash1(pane * 2.11 + 7.0);
      vec2 sunAt = mid + vec2(0.42 * wide * 1.6 * sin(uSunwindowRun * 0.55 + 0.35), 0.17 * sin(uSunwindowRun * 0.34 + 1.0));
      vec2 toSun = p - sunAt;
      float beam = exp(-dot(toSun, toSun) * 3.4);
      float ripple = noise(vec2(p.x * 21.0 + h1 * 40.0, p.y * 58.0 + 3.0 * noise(p * 12.0 + h2 * 9.0)));
      float light = 0.4 + 0.18 * h1 + uDaylight * (0.62 * beam + 0.08) + 0.16 * (ripple - 0.5);
      if (uSunwindowShimmer > 0.001) light += uSunwindowShimmer * 0.42 * pow(0.5 + 0.5 * sin(T * (0.25 + 0.35 * h2) + h1 * TAU), 5.0);

      // Clicks: a ring of light that runs out from pane to pane.
      for (int k = 0; k < uTapCount; k++) {
        vec4 tap = uTaps[k];
        float far1 = length(p - (tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05));
        float ring = far1 - tap.z * 0.26 + 0.07 * h1;
        light += 0.6 * exp(-ring * ring * 130.0) * tap.w * sqrt(uTapSize) * smoothstep(4.5, 1.0, tap.z) * smoothstep(0.0, 0.3, tap.z);
      }

      // Life cycle: glass is set pane by pane, first the sunflower. In the end the light goes out of it.
      float set1 = lifePart(order, 0.25 + 0.75 * h2);
      light *= 1.0 - 0.25 * uLifeTired;
      vec3 raw = (vec3(0.07, 0.09, 0.11) + ink * 0.17) * (0.6 + 0.8 * ripple) * (0.75 + 0.9 * beam);
      vec3 col = mix(raw, ink * light, set1);
      // Old glass is darker along the lead, and has a soft gleam.
      col *= 0.72 + 0.28 * smoothstep(0.0, 0.018, lead - uLead);
      col += (0.5 + 0.5 * ink) * pow(ripple, 5.0) * 0.16 * uSurfShine * set1;

      float bar = smoothstep(uLead + px, uLead - px, lead);
      vec3 metal = vec3(0.028, 0.034, 0.04) + vec3(0.09, 0.095, 0.1) * smoothstep(0.75, 0.0, lead / max(uLead, 1e-4)) * (0.5 + beam) * uSurfShine;
      col = mix(col, metal, bar * smoothstep(0.0, 0.0015, uLead));
      col += dye(vec3(1.0, 0.78, 0.42), 0.1) * (beam * beam * 0.13 + exp(-length(q) * 4.0) * 0.07) * uGlow * uDaylight;

      col += col * uBloom * 0.16;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(keepColor(col), 1.0);
    }
  `,
};
