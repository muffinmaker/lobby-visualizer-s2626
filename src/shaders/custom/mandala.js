import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { choice, pct } from '../../uniformSpecs.js';
import { FALLING_GLSL, LIFE_GLSL } from '../../lifeCycle.js';

// Layered, mirrored rings of petals that turn in alternating directions.
export default {
  id: 'mandala',
  label: 'Mandala',
  uniforms: {
    uMandalaShape: {
      ...choice(0, 'Petal shape', ['Arch', 'Slim', 'Diamond', 'Wavy', 'Flame']),
      help: 'The outline of every petal. Arch is the normal look.',
    },
    uMandalaFlower: {
      ...pct(0, 0, 1), label: 'Inner flower',
      help: 'Grows a flower in the middle of the mandala. 0 = no flower.',
    },
    uMandalaDots: {
      ...pct(0, 0, 1), label: 'Dots',
      help: 'Strings of beads along the edges between rings. Higher = bigger, brighter dots. 0 = none.',
    },
    uMandalaCycle: {
      ...pct(0, 0, 1), label: 'Color cycling',
      help: 'Gives each ring its own color and makes the colors roll outward. 0 = normal colors.',
    },
    uMandalaRays: {
      ...pct(0, 0, 1), label: 'Light rays',
      help: 'Soft beams of light that shine out from behind the mandala. 0 = off.',
    },
    uMandalaLace: {
      ...pct(0, 0, 1), label: 'Lace edge',
      help: 'A scalloped lace border around the outside. 0 = no border.',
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
    uniform float uPetals;
    uniform float uRings;
    uniform float uSpin;
    uniform float uDetail;
    uniform float uGlow;
    uniform float uWarp;
    uniform float uLineWidth;
    uniform float uAspect;
    uniform float uMandalaShape;
    uniform float uMandalaFlower;
    uniform float uMandalaDots;
    uniform float uMandalaCycle;
    uniform float uMandalaRays;
    uniform float uMandalaLace;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${FALLING_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    // Fold the angle into one mirrored wedge of n segments.
    float foldAngle(float a, float n) {
      float w = TAU / n;
      a = mod(a + w * 0.5, w) - w * 0.5;
      return abs(a);
    }

    void main() {
      float zoom = max(uZoom, 0.25);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - vec2(uPanX, uPanY) * 0.05;
      float r = length(p);
      float a = atan(p.y, p.x);
      float t = uTime;
      float petals = floor(clamp(uPetals, 3.0, 32.0));
      float rings = floor(clamp(uRings, 1.0, 10.0));
      float lw = 0.004 + uLineWidth * 0.02;

      // Gentle breathing of the whole figure.
      float breathe = 1.0 + uWarp * 0.08 * sin(t * 0.9 + r * 6.0);
      float rr = r * breathe;
      // Life cycle: a bud that opens ring by ring, and draws in again when it is old.
      float open = mix(0.2, 1.0, uLifeGrow) * (1.0 - 0.3 * uLifeOld);
      float edgeHere = lifePart(0.95, 0.0);
      rr /= open;

      vec3 col = vec3(0.0);
      float ringW = 0.48 / rings;
      float pShape = floor(uMandalaShape + 0.5);

      // Light rays sit behind everything else.
      if (uMandalaRays > 0.001) {
        float beams = pow(0.5 + 0.5 * cos(a * petals + t * 0.15), 6.0);
        beams += 0.5 * pow(0.5 + 0.5 * cos(a * petals * 2.0 - t * 0.1 + 1.0), 12.0);
        float fall = exp(-rr * 1.6) * smoothstep(0.0, 0.08, rr);
        col += namedPalette(0.6 + t * 0.02, uPalette) * beams * fall * uMandalaRays * 0.9;
      }

      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        if (fi >= rings) break;
        float r0 = 0.04 + fi * ringW;
        float r1 = r0 + ringW;
        float inRing = smoothstep(r0 - 0.01, r0, rr) * (1.0 - smoothstep(r1, r1 + 0.01, rr));
        if (inRing <= 0.0) continue;
        float ringPart = lifePart(fi / rings, 1.0 - fi / rings);
        if (ringPart <= 0.0) continue;

        // Alternate directions and petal counts per ring.
        float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        float nSeg = petals * (1.0 + floor(fi * 0.5) * (uDetail > 0.5 ? 1.0 : 0.0));
        float ang = a + dir * t * uSpin * (0.25 + 0.12 * fi);
        float fa = foldAngle(ang, nSeg);
        float seg = TAU / nSeg;
        float u = fa / (seg * 0.5);            // 0 at petal centre, 1 at the edge
        float v = (rr - r0) / ringW;           // 0 inner, 1 outer

        // Petal outline: a pointed arch from the inner to the outer radius.
        float shapeK = 0.55 + 0.4 * sin(fi * 1.7 + t * 0.3 * uWarp);
        float edge = pow(sin(clamp(v, 0.0, 1.0) * 3.14159), shapeK);
        if (pShape > 0.5) {
          float cv = clamp(v, 0.0, 1.0);
          if (pShape < 1.5) edge = pow(sin(cv * 3.14159), 1.6) * 0.55;
          else if (pShape < 2.5) edge = 1.0 - abs(2.0 * cv - 1.0);
          else if (pShape < 3.5) edge *= 0.75 + 0.25 * sin(cv * 12.0 + t * 0.5);
          else edge = pow(sin(sqrt(cv) * 3.14159), 0.8) * (1.0 - cv * 0.35) * (0.85 + 0.15 * sin(cv * 9.0 - t));
        }
        if (uLifeOn > 0.5) {
          // Petals open one after another, and fall one by one.
          float id = floor(ang / seg + 0.5);
          float own = fract(sin((mod(id, nSeg) + fi * 31.0 + uLifeSeed * 17.0) * 12.9898) * 43758.5453);
          float now = lifePart(fi / rings * 0.8 + 0.2 * own, (1.0 - fi / rings) * 0.55 + 0.45 * own);
          float reach = max(now, 0.001);
          edge = v < reach ? edge * mix(0.35, 1.0, now) * pow(max(sin(v / reach * 3.14159), 0.0), 1.0 - 0.7 * now) : -0.5;
          inRing *= smoothstep(0.0, 0.12, now) * mix(1.0, 0.55, uLifeOld * own);
        }
        float petalD = u - edge;
        float petal = 1.0 - smoothstep(-0.02, 0.02, petalD);
        float outline = exp(-abs(petalD) * (90.0 / (1.0 + uLineWidth * 4.0)));

        // Inner veins and dots give detail.
        float vein = exp(-abs(u - 0.0) * 40.0) * step(0.1, v) * (1.0 - v) * uDetail;
        float dots = smoothstep(0.08, 0.0, length(vec2(u * 0.5, v - 0.5))) * uDetail;
        float band = exp(-abs(rr - r0) / lw);

        float hue = colorLook(fi / rings, p, t * 0.06, fi * 0.13 + v * 0.15 + uTime * 0.015);
        if (uMandalaCycle > 0.001) hue += uMandalaCycle * (fi * 0.21 - t * 0.12);
        vec3 ink = namedPalette(hue, uPalette);
        vec3 ink2 = namedPalette(hue + 0.33, uPalette);
        vec3 c = ink * petal * (0.18 + 0.35 * (1.0 - v));
        c += ink * outline * (0.9 + uGlow * 0.6);
        c += ink2 * (vein * 0.6 + dots * 0.9) * petal;
        c += ink2 * band * 0.8 * ringPart;
        col += c * inRing;
      }

      float outerR = 0.04 + rings * ringW;

      if (uMandalaDots > 0.001) {
        float k = clamp(floor((rr - 0.04) / ringW + 0.5), 0.0, rings);
        float rb = 0.04 + k * ringW;
        float w = TAU / (petals * 2.0);
        float la = mod(a + t * uSpin * 0.1 + w * 0.5, w) - w * 0.5;
        float dd = length(vec2(rr - rb, rb * la));
        float dr = 0.009 + 0.014 * uMandalaDots;
        float bead = smoothstep(dr, dr * 0.4, dd);
        vec3 beadInk = mix(namedPalette(k * 0.19 + 0.6 + t * 0.03, uPalette), vec3(1.0), 0.35);
        col = mix(col, beadInk * (1.0 + uGlow * 0.5), bead * clamp(uMandalaDots * 2.0, 0.0, 1.0) * lifePart(k / rings, 1.0 - k / rings));
      }

      if (uMandalaLace > 0.001) {
        // Scalloped lace along the outside of every ring.
        float kb = clamp(floor((rr - 0.04) / ringW + 0.5), 1.0, rings);
        float rb = 0.04 + kb * ringW;
        float sc = ringW * 0.28;
        float scal = rb - sc + sc * abs(cos(a * petals));
        float lace = exp(-abs(rr - scal) * 170.0);
        float w2 = TAU / (petals * 2.0);
        float la2 = mod(a + w2 * 0.5, w2) - w2 * 0.5;
        float holeR = rb - sc * 0.55;
        float hole = exp(-abs(length(vec2(rr - holeR, holeR * la2)) - sc * 0.22) * 260.0);
        float picot = smoothstep(0.007, 0.003, length(vec2(rr - (rb + 0.012), (rb + 0.012) * la2)));
        vec3 laceInk = namedPalette(t * 0.02 + 0.25, uPalette);
        col += laceInk * (lace + hole * 0.8 + picot) * uMandalaLace * (1.0 + uGlow * 0.4) * edgeHere;
      }

      if (uMandalaFlower > 0.001) {
        float fr = 0.07 + 0.1 * uMandalaFlower;
        float fa = a - t * uSpin * 0.2;
        float rose = fr * (0.3 + 0.7 * abs(cos(fa * petals * 0.5)));
        float fill = smoothstep(rose + 0.004, rose - 0.004, rr);
        float rim = exp(-abs(rr - rose) * 220.0);
        float vein = exp(-abs(rr * sin(fa * petals * 0.5)) * 300.0) * step(rr, rose);
        vec3 fInk = namedPalette(t * 0.05 + 0.15, uPalette);
        vec3 fInk2 = namedPalette(t * 0.05 + 0.5, uPalette);
        vec3 flower = fInk * (0.35 + 0.65 * (1.0 - rr / fr)) + fInk2 * vein * 0.6;
        float amt = clamp(uMandalaFlower * 3.0, 0.0, 1.0);
        col = mix(col, flower, fill * amt) + fInk2 * rim * amt * (0.9 + uGlow * 0.5);
      }

      // Centre jewel and outer halo.
      float core = smoothstep(0.06, 0.0, rr);
      vec3 coreInk = namedPalette(t * 0.04, uPalette);
      col += coreInk * core * (0.8 + uGlow);
      float outer = 0.04 + rings * ringW;
      col += namedPalette(t * 0.02 + 0.5, uPalette) * exp(-abs(rr - outer) * 50.0) * uGlow * 0.6 * edgeHere;
      if (uLifeOld > 0.001) {
        vec2 loose = lifeFalling(p, outerR * open, 0.05);
        col = mix(col, namedPalette(loose.y + t * 0.02, uPalette) * 0.55, loose.x);
      }
      // The seed: a small light that is there before anything else, and stays last.
      if (uLifeOn > 0.5) col += mix(coreInk, vec3(1.0), 0.4) * exp(-r * 42.0) * (1.0 - uLifeGrow * (1.0 - uLifeOld)) * 1.2;
      col += col * uBloom * 0.25;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
