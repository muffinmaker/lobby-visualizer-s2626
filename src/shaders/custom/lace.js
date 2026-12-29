import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Spiro Flow's loops drawn as hundreds of fine woven threads, like the rosettes on banknotes.
// Every loop is r = middle + height * sin(petals * angle + phase). The nearest thread is worked
// out directly from that formula, so a thousand threads cost the same as ten.
export default {
  id: 'lace',
  ownAlpha: true,
  label: 'Spiro Lace',
  uniforms: {
    uLaceShimmer: {
      ...pct(0, 0, 1), label: 'Shimmer',
      help: 'A band of light sweeps around over the threads, like tilting a silk cloth. 0 = off.',
    },
    uLaceBeads: {
      ...pct(0, 0, 1), label: 'Beads',
      help: 'Strings small pearls on the threads. They glide along. 0 = none.',
    },
    uLaceFlower: {
      ...pct(0, 0, 1), label: 'Flower shape',
      help: 'Pulls the round rings into a flower with five petals. 0 = round.',
    },
    uLaceWaves: {
      ...pct(0, 0, 1), label: 'Cloth waves',
      help: 'The lace ripples softly, like cloth in a breeze. 0 = flat.',
    },
    uLaceFill: {
      ...pct(0, 0, 1), label: 'Colored glass',
      help: 'Fills the holes between the threads with soft color, like stained glass. 0 = dark holes.',
    },
    uLaceGold: {
      ...pct(0, 0, 1), label: 'Gold thread',
      help: 'Turns half of the threads to gold. 0 = the chosen colors only.',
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
    uniform float uWeavePetals;
    uniform float uWeaveRings;
    uniform float uThreads;
    uniform float uThreadWidth;
    uniform float uSwirlTwist;
    uniform float uGlow;
    uniform float uSpin;
    uniform float uWarp;
    uniform float uLaceShimmer;
    uniform float uLaceBeads;
    uniform float uLaceFlower;
    uniform float uLaceWaves;
    uniform float uLaceFill;
    uniform float uLaceGold;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    void main() {
      float t = uTime * 3.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.25) - vec2(uPanX, uPanY) * 0.05;
      float px = fwidth(p.y);
      if (uLaceWaves > 0.001) {
        p += uLaceWaves * 0.035 * vec2(sin(p.y * 9.0 + t * 0.7), sin(p.x * 8.0 - t * 0.6));
      }
      float r = length(p);
      float a = atan(p.y, p.x);
      if (uLaceFlower > 0.001) r /= 1.0 + uLaceFlower * 0.32 * cos(a * 5.0 + t * 0.12);

      float petals = floor(clamp(uWeavePetals, 2.0, 24.0) + 0.5);
      float rings = floor(clamp(uWeaveRings, 1.0, 6.0) + 0.5);
      float threads = floor(clamp(uThreads, 1.0, 30.0) + 0.5);
      float gap = TAU / threads;
      float ringW = 0.84 / rings;
      float halfW = (0.0022 + 0.02 * uThreadWidth) * clamp(r * 3.0, 0.3, 1.25);
      halfW = max(halfW, px * 0.6);

      vec3 col = vec3(0.007, 0.008, 0.014);

      float solid = 0.0; // where there is a thread, for use as a layer
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        if (fi >= rings) break;
        float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        // Neighbor rings overlap a little, so their threads weave into each other.
        float middle = 0.1 + (fi + 0.5) * ringW;
        float height = min(ringW * 0.68, middle * 0.8) * (1.0 + uWarp * 0.28 * sin(t * 0.5 + fi * 1.3));
        float x = (r - middle) / height;
        float n = petals + fi * 2.0;
        if (uLifeOn > 0.5) {
          // Life cycle: a needle weaves each ring all the way round. In the end it is pulled out again the same way.
          float order = fi / rings;
          float at = fract(0.25 + fi * 0.382 - dir * a / TAU);
          float born = lifeBorn(order), gone = lifeGone(1.0 - order);
          float tip = gone > 0.0 ? gone : born;
          if (tip > 0.0 && tip < 1.0) {
            float ta = dir * (0.25 + fi * 0.382 - tip) * TAU;
            vec2 needle = (middle + height * 0.8 * sin(tip * TAU * n)) * vec2(cos(ta), sin(ta));
            float far = length(p - needle);
            col += (namedPalette(order * 0.45 + 0.2, uPalette) + 0.5) * (exp(-far * 95.0) * 1.6 + exp(-far * 22.0) * 0.35);
          }
          if (at >= born || at < gone) continue;
        }
        if (abs(x) > 1.15) continue;
        float ang = n * (a + dir * t * uSpin * 0.12) + uSwirlTwist * r * 9.0 * dir;
        float s = asin(clamp(x, -1.0, 1.0));

        float ringHue = fi / rings;
        for (int k = 0; k < 2; k++) {
          // Two families cross here: threads on their way out and threads on their way in.
          float family = float(k);
          float phase = (k == 0 ? s : 3.14159265 - s) - ang;
          float id = floor(phase / gap + 0.5);
          float w = ang + id * gap;
          float slope = height * cos(w) * n / max(r, 0.03);
          float across = (r - middle - height * sin(w)) / sqrt(1.0 + slope * slope);
          float d = abs(across);
          float lane = mod(id, threads);

          // Colors go around with the thread's own number, folded so the last meets the first.
          float fold = abs(lane / threads - 0.5) * 2.0;
          float hue = colorLook(fold, p, t * 0.08, ringHue * 0.45 + fold * 0.42 + t * 0.03);
          vec3 ink = namedPalette(hue, uPalette) * 0.8;
          if (uLaceGold > 0.001) {
            ink = mix(ink, vec3(1.0, 0.72, 0.26), uLaceGold * step(0.5, mod(lane, 2.0)));
          }

          // Over and under: which family lies on top alternates from crossing to crossing.
          float otherPhase = (k == 0 ? 3.14159265 - s : s) - ang;
          float otherId = floor(otherPhase / gap + 0.5);
          float over = mod(id + otherId + family, 2.0) < 0.5 ? 1.0 : 0.0;
          // Only dip under close to the crossing itself; in between a thread keeps its full light.
          over = max(over, smoothstep(0.1, 0.42, abs(otherPhase / gap - otherId)));

          float body = 1.0 - smoothstep(halfW - px, halfW + px, d);
          float bend = clamp(across / halfW, -1.0, 1.0);
          float shape = sqrt(max(1.0 - bend * bend, 0.0));
          float lit = 0.32 + 0.68 * shape;
          float silk = pow(shape, 6.0) * (0.35 + 0.65 * pow(0.5 + 0.5 * cos(a * 2.0 + s * 1.5 - t * 0.3), 3.0));
          if (uLaceShimmer > 0.001) {
            silk += uLaceShimmer * 1.4 * pow(0.5 + 0.5 * cos(a + r * 4.0 - t * 0.8), 14.0);
          }
          vec3 thread = ink * lit * (0.62 + 0.38 * over) + (vec3(0.6) + ink * 0.4) * silk * 0.4;

          // A thin shadow next to each thread lifts it off the ones below.
          float shade = 1.0 - 0.7 * (1.0 - smoothstep(halfW, halfW * 2.6 + px, d));
          col *= mix(1.0, shade, 0.35 + 0.65 * over);
          col = mix(col, thread, body * mix(0.55, 1.0, over));
          solid = max(solid, body);
          col += ink * exp(-d / (halfW * 2.5)) * (1.0 - body) * uGlow * 0.10;

          if (uLaceBeads > 0.001) {
            float step1 = 0.5;
            float along = s + (k == 0 ? 0.0 : 3.0) + t * 0.12 * (family * 2.0 - 1.0);
            float cell = (fract(along / step1) - 0.5) * step1 * height * cos(s) * sqrt(1.0 + 1.0 / max(slope * slope, 0.05));
            float size = halfW * (1.3 + 1.6 * uLaceBeads);
            float bd = length(vec2(across, cell));
            float pearl = 1.0 - smoothstep(size - px, size + px, bd);
            float glint = smoothstep(size * 0.7, 0.0, length(vec2(across - size * 0.3, cell - size * 0.3)));
            col = mix(col, mix(ink, vec3(1.0), 0.45) * (0.5 + 0.5 * smoothstep(size, 0.0, bd)) + glint * 0.6, pearl * min(uLaceBeads * 3.0, 1.0));
          }
        }
        if (uLaceFill > 0.001) {
          float edge = 1.0 - smoothstep(0.9, 1.0, abs(x));
          float glass = 0.5 + 0.5 * sin(s * 2.0 + t * 0.2) * cos(ang);
          col += namedPalette(ringHue * 0.45 + 0.25 + glass * 0.25 + t * 0.03, uPalette) * edge * uLaceFill * 0.26 * (0.35 + glass);
        }
      }

      col += col * uBloom * 0.25;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, solid);
    }
  `,
};
