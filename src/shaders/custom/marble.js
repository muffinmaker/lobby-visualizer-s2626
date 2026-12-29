import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { TAPS_GLSL } from '../../taps.js';
import { LIFE_GLSL, PLANTS_GLSL } from '../../lifeCycle.js';

// Spiro Flow's pens as sticks that stir wet paint: they run on spirograph loops through a
// full screen of glossy color and drag it into swirls, like marbled paper.
export default {
  id: 'marble',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  label: 'Spiro Marble',
  uniforms: {
    uMarbleGold: {
      ...pct(0, 0, 1), label: 'Gold lines',
      help: 'Thin gold lines run between the colors, like Japanese gold repair. 0 = none.',
    },
    uMarbleComb: {
      ...pct(0, 0, 1), label: 'Comb',
      help: 'Pulls a comb through the paint, which makes the feather pattern of old book covers. 0 = off.',
    },
    uMarbleBubbles: {
      ...pct(0, 0, 1), label: 'Bubbles',
      help: 'Clear drops float on the paint and bend what is under them. 0 = none.',
    },
    uMarblePearl: {
      ...pct(0, 0, 1), label: 'Pearl',
      help: 'Gives the paint a mother-of-pearl shine that changes color on the slopes. 0 = off.',
    },
    uMarbleNeon: {
      ...pct(0, 0, 1), label: 'Neon edges',
      help: 'Darkens the paint and lets the edges between the colors glow. 0 = off.',
    },
    uMarbleRough: {
      ...pct(0, 0, 1), label: 'Ragged edges',
      help: 'Makes the edges of the paint uneven, like real ink on water. 0 = smooth edges.',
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
    uniform float uPaint;
    uniform float uStirrers;
    uniform float uStir;
    uniform float uStirSize;
    uniform float uStripes;
    uniform float uGloss;
    uniform float uSpin;
    uniform float uMarbleGold;
    uniform float uMarbleComb;
    uniform float uMarbleBubbles;
    uniform float uMarblePearl;
    uniform float uMarbleNeon;
    uniform float uMarbleRough;
    ${TAPS_GLSL}
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${PLANTS_GLSL}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    vec2 pens[12];
    float gT;
    float gCount;
    float gOut; // how far out this spot was before the stirring

    float lifeStir = 1.0;

    // How far into the stripes of paint this spot lies, after all the stirring.
    float paintAt(vec2 p) {
      // Clicks: a drop of paint lands on top and pushes everything else aside, as on real marbling
      // water (a point outside the drop came from closer by). After a while it sinks away.
      for (int i = uTapCount - 1; i >= 0; i--) {
        vec4 tap = uTaps[i];
        float size = 0.17 * sqrt(uTapSize) * tap.w * (1.0 - exp(-tap.z * 4.0)) * (1.0 - smoothstep(3.0, 6.9, tap.z));
        vec2 mid = tap.xy / max(uZoom, 0.25) - vec2(uPanX, uPanY) * 0.05;
        vec2 d = p - mid;
        float far = dot(d, d);
        if (far < size * size) {
          return floor(fract(dot(tap.xy, vec2(7.13, 3.71))) * 40.0) + 2.999 * (1.0 - sqrt(far) / size);
        }
        p = mid + d * sqrt(1.0 - size * size / max(far, 1e-6));
      }
      // Life cycle: drops that clicks left behind stay until this picture sinks away.
      for (int i = uLifePlantCount - 1; uLifeOn > 0.5 && i >= 0; i--) {
        vec4 plant = uLifePlants[i];
        float size = (0.07 + 0.09 * plant.w) * plant.z;
        vec2 mid = plant.xy / max(uZoom, 0.25) - vec2(uPanX, uPanY) * 0.05;
        vec2 d = p - mid;
        float far = dot(d, d);
        if (far < size * size) return floor(plant.w * 40.0) + 2.999 * (1.0 - sqrt(far) / size);
        p = mid + d * sqrt(1.0 - size * size / max(far, 1e-6));
      }
      float reach = mix(0.12, 0.5, uStirSize);
      float stir = uStir * lifeStir;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        if (fi >= gCount) break;
        vec2 d = p - pens[i];
        float turn = stir * 5.0 * exp(-dot(d, d) / (reach * reach)) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
        float c = cos(turn), s = sin(turn);
        p = pens[i] + mat2(c, s, -s, c) * d;
      }
      gOut = length(p);
      if (uMarbleComb > 0.001) {
        float tooth = abs(fract(p.x * 3.5) - 0.5) * 2.0;
        p.y += uMarbleComb * 0.2 * (tooth * tooth * (3.0 - 2.0 * tooth) - 0.5);
      }
      if (uMarbleRough > 0.001) {
        p += uMarbleRough * 0.012 * vec2(sin(p.y * 47.0 + sin(p.x * 31.0)), sin(p.x * 53.0 + sin(p.y * 37.0)));
      }
      float kind = floor(uPaint + 0.5);
      float v;
      if (kind < 0.5) {
        v = length(p);
      } else if (kind < 1.5) {
        v = p.y * 0.9 + 0.06 * sin(p.x * 4.0);
      } else if (kind < 2.5) {
        v = length(p) * (1.0 + 0.28 * cos(atan(p.y, p.x) * 6.0));
      } else {
        v = 0.3 * sin(p.x * 6.5) * sin(p.y * 6.5) + 0.12 * sin(p.x * 3.0 + 1.0) + 0.1 * p.y;
      }
      return v * uStripes - gT * 0.12;
    }

    // Rounded top of one stripe of thick paint: 0 at its edges, 1 in the middle.
    float ridge(float x) {
      float f = fract(x);
      return pow(4.0 * f * (1.0 - f), 0.45);
    }

    vec3 paintInk(float id, vec2 p) {
      float step1 = fract(id * 0.381966);
      return namedPalette(colorLook(step1, p, gT * 0.08, step1 * 0.9 + gT * 0.015), uPalette)
        * (0.45 + 0.75 * fract(id * 0.618034 + 0.3));
    }

    void main() {
      surfStart();
      gT = uTime * 3.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.25) - vec2(uPanX, uPanY) * 0.05;
      float px = fwidth(p.y);
      gCount = floor(clamp(uStirrers, 1.0, 12.0) + 0.5);
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        // Each stick has its own spirograph loop: a big circle with a small one on top.
        float a = gT * uSpin * (0.22 + 0.025 * fi) + fi * 2.399963 + uLifeKind * (1.7 + 0.4 * fi);
        float big = 0.16 + 0.46 * fract(fi * 0.618034 + 0.25 + uLifeKind * 0.21);
        float k = 2.0 + mod(fi, 3.0);
        pens[i] = big * vec2(cos(a) * 1.35, sin(a)) + 0.13 * vec2(cos(k * a), -sin(k * a));
      }

      float lens = 0.0;
      vec2 lensN = vec2(0.0);
      if (uMarbleBubbles > 0.001) {
        vec2 g = p * 3.2 + vec2(0.0, -gT * 0.06);
        vec2 cell = floor(g);
        vec2 rnd = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
        float size = (0.10 + 0.24 * rnd.x) * step(rnd.y, 0.25 + 0.6 * uMarbleBubbles);
        vec2 off = fract(g) - (0.36 + 0.28 * rnd);
        float dist = length(off) / max(size, 0.001);
        lens = 1.0 - smoothstep(1.0 - px * 3.2 / max(size, 0.01), 1.0, dist);
        lensN = off / max(size, 0.001);
        p -= lens * off * 0.31 * (1.0 - dist * dist * 0.75) * 0.8;
      }

      if (uLifeOn > 0.5) lifeStir = smoothstep(0.25, 1.0, uLifeGrow);
      gOut = 0.0; // stays 0 inside a drop
      float x = paintAt(p);
      float out1 = gOut;
      float e = 0.0035;
      float hx = paintAt(p + vec2(e, 0.0));
      float hy = paintAt(p + vec2(0.0, e));
      vec2 grad = vec2(hx - x, hy - x) / e;
      float wide = max(length(grad) * px, 1e-4); // stripes per pixel, for smooth edges

      float id = floor(x);
      float f = fract(x);
      float toEdge = min(f, 1.0 - f);
      vec3 ink = paintInk(id, p);
      vec3 beside = paintInk(f < 0.5 ? id - 1.0 : id + 1.0, p);
      ink = mix(ink, beside, 0.5 * (1.0 - smoothstep(0.0, wide, toEdge)));
      float fine = smoothstep(0.7, 0.15, wide); // stripes thinner than a pixel lie flat

      // The slope of the thick paint, without the jump at the edges.
      float slope = clamp((ridge(f + 0.02) - ridge(f - 0.02)) / 0.04, -5.0, 5.0) * smoothstep(0.0, 0.08, toEdge);
      vec2 dir = grad / max(length(grad), 1e-4);
      vec2 tiltN = -dir * slope * 0.32 * fine * min(length(grad) / uStripes, 1.6);
      tiltN += lensN * lens * 1.1;
      float relief = 1.0;
      if (uSurfTexture > 0.5) {
        vec4 look = surfLook(p * 14.0, px * 14.0);
        tiltN -= look.xy * 0.5;
        // Without gloss the paint has no light of its own.
        relief = mix(surfRelief(look.xy), 1.0, 0.6 * uGloss);
      }
      vec3 n = normalize(vec3(tiltN, 1.0));

      float light = clamp(dot(n, normalize(vec3(-0.45, 0.6, 0.7))), 0.0, 1.0);
      vec3 col = ink * mix(1.0, 0.25 + 1.05 * light, uGloss);
      float steep = 1.0 - n.z;
      if (uMarblePearl > 0.001) {
        vec3 pearl = 0.5 + 0.5 * cos(TAU * (n.x * 0.8 + n.y * 0.6 + p.x * 0.4 + vec3(0.0, 0.33, 0.67)) + gT * 0.2);
        col = mix(col, col * 0.5 + pearl * (0.25 + 0.5 * light), uMarblePearl * 0.7 * (0.3 + 0.7 * surfShine));
      }
      // Reflections of a bright window and a long lamp in the wet surface.
      float room = smoothstep(0.55, 0.95, sin(n.y * 4.6 + n.x * 2.6 + p.x * 0.9 + 0.3 * sin(gT * 0.15)));
      float glint = pow(max(dot(n, normalize(vec3(-0.28, 0.42, 0.95))), 0.0), 70.0);
      col += (vec3(0.6) + ink * 0.4) * (room * steep * 1.5 + glint * 0.55 * smoothstep(0.01, 0.08, steep)) * uGloss * surfShine;
      col = surfPaint(col) * relief;

      float paint = 1.0;
      if (uLifeOn > 0.5) {
        // Life cycle: it starts as one drop on dark water that spreads out. Old colors sink one by one.
        float edge = uLifeGrow * uLifeGrow * 2.4 + 0.07;
        paint = smoothstep(edge, edge - px * 2.0 - 0.004, out1);
        paint *= 1.0 - lifeGone(fract(id * 0.754877 + uLifeSeed));
      }

      float seam = 1.0 - smoothstep(0.0, 0.05 + wide, toEdge);
      col *= 1.0 - seam * 0.45 * uGloss * fine;
      if (uMarbleGold > 0.001) {
        float line = 1.0 - smoothstep(0.05, 0.05 + wide * 1.5 + 0.03, toEdge);
        vec3 gold = vec3(1.0, 0.72, 0.28) * (0.55 + 0.7 * light + 0.35 * sin(p.x * 14.0 + p.y * 9.0 + gT * 0.4));
        col = mix(col, gold, line * uMarbleGold * fine);
      }
      if (uMarbleNeon > 0.001) {
        vec3 edgeInk = mix(ink, beside, 0.5) * 2.0;
        col = mix(col, ink * 0.07 + edgeInk * exp(-toEdge * 16.0), uMarbleNeon);
      }
      if (uMarbleBubbles > 0.001) {
        float rim = lens * smoothstep(0.7, 1.0, length(lensN));
        col += vec3(0.8) * rim * 0.22 * surfShine;
        col += surfShine * lens * smoothstep(0.22, 0.05, length(lensN - vec2(-0.38, 0.45)));
      }

      if (paint < 1.0) {
        vec3 water = vec3(0.006, 0.01, 0.018) + ink * 0.035 + vec3(0.03, 0.045, 0.06) * smoothstep(0.3, 1.0, sin(p.y * 5.0 + p.x * 2.0 + 0.6 * sin(p.x * 4.0 + gT * 0.2)));
        col = mix(water, col, paint);
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
