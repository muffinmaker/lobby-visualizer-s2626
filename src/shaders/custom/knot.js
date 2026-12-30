import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { THING_TURNS, turnGlsl } from '../../turning.js';

// Spiro Flow's loops as one glossy cord in 3D: a torus knot that turns slowly.
export default {
  id: 'knot',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Spiro Knot',
  uniforms: {
    ...THING_TURNS,
    uKnotPulse: {
      ...pct(0, 0, 1), label: 'Running light',
      help: 'Bright sparks of light travel along the cord. 0 = no light.',
    },
    uKnotRope: {
      ...pct(0, 0, 1), label: 'Rope',
      help: 'Twists grooves into the cord, so it looks like rope or a candy cane. 0 = smooth.',
    },
    uKnotOil: {
      ...pct(0, 0, 1), label: 'Oil colors',
      help: 'Rainbow colors slide over the surface, like oil on water or a soap bubble. 0 = off.',
    },
    uKnotBeads: {
      ...pct(0, 0, 1), label: 'Beads',
      help: 'The cord swells and narrows, until it looks like a string of beads. 0 = even thickness.',
    },
    uKnotCage: {
      ...pct(0, 0, 1), label: 'Second cord',
      help: 'Winds a thin second cord the other way around the first one. Higher = thicker. 0 = none.',
    },
    uKnotDust: {
      ...pct(0, 0, 1), label: 'Stardust',
      help: 'Small stars drift in the dark behind the knot. Higher = more and bigger. 0 = empty background.',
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
    uniform float uLoops;
    uniform float uWinds;
    uniform float uCord;
    uniform float uPetalDepth;
    uniform float uGloss;
    uniform float uGlow;
    uniform float uSpin;
    uniform float uWarp;
    uniform float uKnotPulse;
    uniform float uKnotRope;
    uniform float uKnotOil;
    uniform float uKnotBeads;
    uniform float uKnotCage;
    uniform float uKnotDust;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    ${turnGlsl('uTurnX', 'uTurnY')}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float gLoops;
    float gWinds;
    float gMinor;
    float gT;
    float gOrder[12]; // life cycle: which piece of the cord comes when
    float gPieces;
    float gDrawn, gUndone;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Offset from the middle of the nearest strand (xy), and that strand's angle around the ring (z).
    // The cord runs at a slant, so the part along the coil is shortened to keep the cord round.
    vec3 strand(vec2 q, float ang, float loops, float winds, float minor, float ring) {
      float turn = ang * winds / loops;
      float sector = TAU / loops;
      float a = atan(q.y, q.x) - turn;
      float mid = floor(a / sector + 0.5) * sector + turn;
      float slant = minor * winds / loops / max(ring, 0.12);
      float alongCoil = minor * (a + turn - mid) / sqrt(1.0 + slant * slant);
      return vec3(length(q) - minor, alongCoil, mid);
    }

    // x: distance, y: which cord (0 or 1).
    vec2 mapKnot(vec3 p) {
      float ang = atan(p.z, p.x);
      float major = 1.0 + uPetalDepth * 0.32 * cos(ang * gLoops + gT * 0.35);
      float ring = length(p.xz);
      vec2 q = vec2(ring - major, p.y);
      vec3 s = strand(q, ang, gLoops, gWinds, gMinor, ring);
      float thick = uCord;
      if (uKnotBeads > 0.001) thick *= 1.0 + uKnotBeads * 0.5 * sin(ang * 16.0 + s.z * 2.0 - gT);
      if (uLifeOn > 0.5) {
        // Life cycle: the cord is laid down along its own length, and taken up again from where it began.
        float piece = floor((s.z - ang * gWinds / gLoops) / (TAU / gLoops) + 0.5);
        float along = (gOrder[int(mod(piece, gLoops))] + 0.5 + ang / TAU) / gPieces;
        float tip = 0.6 / gPieces * 0.25;
        thick = mix(-0.06, thick, smoothstep(0.0, tip, gDrawn - along) * smoothstep(0.0, tip, along - gUndone));
      }
      float d = length(s.xy) - thick;
      if (uKnotRope > 0.001) {
        float round3 = atan(s.y, s.x) * 3.0 + ang * 26.0 + s.z * 3.0;
        d += uKnotRope * uCord * 0.16 * (0.5 + 0.5 * cos(round3));
      }
      float which = 0.0;
      if (uKnotCage > 0.001) {
        vec3 s2 = strand(q, -ang, gLoops, gWinds + 1.0, gMinor + uCord + 0.05, ring);
        float d2 = length(s2.xy) - 0.012 - 0.05 * uKnotCage;
        d2 += 0.12 * (1.0 - lifePart(0.9, 0.0));
        if (d2 < d) { d = d2; which = 1.0; }
      }
      return vec2(d, which);
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.0025, -0.0025);
      return normalize(
        e.xyy * mapKnot(p + e.xyy).x + e.yyx * mapKnot(p + e.yyx).x +
        e.yxy * mapKnot(p + e.yxy).x + e.xxx * mapKnot(p + e.xxx).x);
    }

    // A made-up photo studio that the cord mirrors: two long lamps and a soft floor.
    float studio(vec3 d) {
      float lamps = smoothstep(0.22, 0.05, abs(d.y - 0.62)) * smoothstep(-0.7, 0.3, d.x);
      lamps += 0.7 * smoothstep(0.16, 0.03, abs(d.x + 0.72)) * smoothstep(-0.6, 0.4, d.y);
      return lamps + 0.12 * smoothstep(-0.2, -1.0, d.y);
    }

    void main() {
      surfStart();
      float t = uTime * 3.0;
      gT = t;
      gLoops = floor(clamp(uLoops, 1.0, 12.0) + 0.5);
      gWinds = floor(clamp(uWinds, 1.0, 12.0) + 0.5);
      gMinor = 0.42 * (1.0 + uWarp * 0.35 * sin(t * 0.4));

      if (uLifeOn > 0.5) {
        for (int j = 0; j < 12; j++) gOrder[j] = -1.0;
        gPieces = 1.0;
        for (int j = 0; j < 12; j++) {
          if (float(j) >= gLoops || gOrder[j] >= 0.0) continue;
          float next = float(j);
          for (int k = 0; k < 12; k++) {
            if (gOrder[int(next)] >= 0.0) break;
            gOrder[int(next)] = float(k);
            gPieces = max(gPieces, float(k) + 1.0);
            next = mod(next + gWinds, gLoops);
          }
        }
        gDrawn = uLifeGrow * 1.2;
        gUndone = uLifeOld * 1.3 - 0.2;
      }

      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.25) - vec2(uPanX, uPanY) * 0.05;
      uv /= clamp(uAspect * 1.1, 0.5, 1.0); // phones held upright: fit the width
      vec3 ro = vec3(0.0, 0.0, -5.0);
      vec3 rd = normalize(vec3(uv * 0.62, 1.0));
      ro = turnedView(ro);
      rd = turnedView(rd);
      mat2 tilt = rot(0.95 + 0.35 * sin(t * 0.13));
      mat2 turn = rot(t * uSpin * 0.35);
      ro.yz = tilt * ro.yz; rd.yz = tilt * rd.yz;
      ro.xz = turn * ro.xz; rd.xz = turn * rd.xz;

      vec3 col = vec3(0.008, 0.009, 0.016);
      if (uKnotDust > 0.001) {
        vec2 sp = uv * 26.0 + vec2(t * 0.12, 0.0);
        vec2 cell = floor(sp);
        vec2 rnd = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
        float star = smoothstep(0.10 + 0.07 * uKnotDust, 0.0, length(fract(sp) - 0.2 - rnd * 0.6)) * step(rnd.x * rnd.y, 0.05 + 0.4 * uKnotDust);
        col += mix(namedPalette(rnd.x, uPalette), vec3(1.0), 0.5) * star * (0.5 + 0.7 * uKnotDust) * (0.6 + 0.4 * sin(t * 0.8 + rnd.y * TAU));
      }

      // Only march inside the ball that holds the knot.
      float ball = 1.36 + uPetalDepth * 0.32 + gMinor + uCord * 1.6 + uKnotCage * 0.1 + 0.05;
      float b = dot(ro, rd);
      float disc = b * b - dot(ro, ro) + ball * ball;
      float nearest = 1e3;
      float solid = 0.0; // where there is a cord, for use as a layer
      if (disc > 0.0) {
        float root = sqrt(disc);
        float dist = max(-b - root, 0.0);
        float far = -b + root;
        float at = dist;
        float hit = 0.0;
        for (int i = 0; i < 110; i++) {
          float d = mapKnot(ro + rd * dist).x;
          if (d < nearest) { nearest = d; at = dist; }
          if (d < 0.0015) { hit = 1.0; break; }
          vec3 q3 = ro + rd * dist;
          // Shorter steps near the middle, where the coil is bent the most.
          dist += d * (0.68 - 0.25 * uKnotBeads) * min(1.0, 0.3 + length(q3.xz));
          if (dist > far) break;
        }
        // Rays that just miss still color the pixel a little: smooth edges for free.
        float pixel = fwidth(uv.y) * 3.1;
        float cover = hit > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, pixel, nearest);
        if (cover > 0.001) {
          vec3 p = ro + rd * at;
          vec3 n = normalAt(p);
          if (uSurfTexture > 0.5) n = surfBump3(n, p * 9.0, surfPx * 5.6 * at / max(uZoom, 0.25));
          float ang = atan(p.z, p.x);
          float major = 1.0 + uPetalDepth * 0.32 * cos(ang * gLoops + gT * 0.35);
          vec2 q = vec2(length(p.xz) - major, p.y);
          float which = mapKnot(p).y;
          float mid = strand(q, ang, gLoops, gWinds, gMinor, length(p.xz)).z;
          // Whole numbers of waves around the ring, so the colors meet without a seam.
          float hue = 0.30 * sin(ang + t * 0.2) + 0.24 * sin(mid + ang - t * 0.13) + t * 0.02;
          hue = colorLook(0.5 + 0.5 * sin(mid), p.xy, t * 0.1, hue) + which * 0.4;
          vec3 ink = namedPalette(hue, uPalette);

          // Back to the camera's own directions, so the lamps stand still while the knot turns.
          vec3 nv = n; vec3 rv = reflect(rd, n);
          nv.xz = nv.xz * turn; nv.yz = nv.yz * tilt;
          rv.xz = rv.xz * turn; rv.yz = rv.yz * tilt;
          nv = fromTurned(nv); rv = fromTurned(rv);
          float facing = clamp(dot(n, -rd), 0.0, 1.0);
          float light = clamp(dot(nv, normalize(vec3(0.45, 0.75, -0.6))), 0.0, 1.0);
          light = mix(0.12 + 0.68 * light, light, surfShine); // matte: light spreads over the shape
          float inner = smoothstep(0.1, 1.0, length(q) / (gMinor + uCord)); // darker inside the coil
          float depth = mix(0.45, 1.0, smoothstep(6.4, 4.0, at));
          vec3 body = ink * (0.10 + 0.95 * light) * mix(0.35, 1.0, inner);
          float fres = pow(1.0 - facing, 3.0);
          body += ink * fres * 0.55 * (0.1 + 0.9 * surfShine);
          if (uKnotOil > 0.001) {
            vec3 oil = 0.5 + 0.5 * cos(TAU * (facing * 1.3 + p.y * 0.5 + vec3(0.0, 0.33, 0.67)) + t * 0.3);
            body = mix(body, body * 0.35 + oil * (0.25 + 0.75 * light), uKnotOil * 0.85);
          }
          body += (vec3(0.7) + ink * 0.3) * studio(rv) * uGloss * surfShine * (0.35 + 0.65 * fres + 0.25 * light);
          body = surfPaint(body);
          if (uKnotPulse > 0.001) {
            float run = pow(0.5 + 0.5 * sin(ang * 3.0 + mid * 2.0 - t * 1.6), 24.0);
            body += mix(ink, vec3(1.0), 0.6) * run * uKnotPulse * 2.2;
          }
          col = mix(col, body * depth, cover);
        }
        solid = cover;
        // A soft shine of light around the cord.
        vec3 haze = namedPalette(0.3 * sin(t * 0.1) + t * 0.02, uPalette);
        col += haze * exp(-max(nearest, 0.0) * 7.0) * (1.0 - cover) * smoothstep(0.0, 1.2, disc) * (uGlow * 0.34 + uBloom * 0.05);
      }

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, solid);
    }
  `,
};
