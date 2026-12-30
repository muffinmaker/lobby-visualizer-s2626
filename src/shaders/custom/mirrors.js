import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { PLACE_TURNS } from '../../turning.js';

const LAMPS = 9;
const ROOM = [1.3, 0.95, 1.3]; // half the room

/**
 * Mirror Room: hanging lights in a room whose walls, floor and ceiling are all mirrors.
 * The reflections are not traced: a mirrored room is the same as an endless grid of rooms with every
 * other one flipped, so the view ray just walks straight through that grid, room by room.
 */
export default {
  id: 'mirrors',
  label: 'Mirror Room',
  // Where the lights hang, worked out once a frame and not for every pixel.
  fed: ['uMirrorsLamps', 'uMirrorsSpots'],
  frame(u) {
    const lamps = (u.uMirrorsLamps.value ||= new Float32Array(LAMPS * 4));
    const spots = (u.uMirrorsSpots.value ||= new Float32Array(LAMPS * 2));
    const time = u.uTime.value;
    const swing = u.uSwing.value;
    const radius = Math.min(Math.max(u.uLampSize.value * (Math.max(u.uScale.value, 0.05) / 1.0678) ** 0.35, 0.02), 0.42);
    const kind = u.uLifeKind?.value ?? 0; // life cycle: every life hangs them elsewhere
    // Around the middle, where the camera is, on a sunflower pattern.
    for (let k = 0; k < LAMPS; k++) {
      const a = k * 2.39996 + 0.6 + kind * 1.1;
      const r = 0.8 + 0.3 * ((k * 0.618) % 1);
      const spot = [
        Math.cos(a) * r + swing * 0.16 * Math.sin(time * 7 + k * 1.7),
        0.62 * Math.sin(k * 2.1 + 0.4 + kind) + swing * 0.1 * Math.sin(time * 5 + k * 2.3),
        Math.sin(a) * r + swing * 0.16 * Math.cos(time * 6 + k),
      ];
      spots.set([spot[0], spot[2]], k * 2);
      const [x, y, z] = spot.map((at, axis) => Math.min(Math.max(at, radius - ROOM[axis]), ROOM[axis] - radius));
      // The last number is for the quick test in nearLamp().
      lamps.set([x, y, z, x * x + y * y + z * z - (radius + 0.5) ** 2], k * 4);
    }
  },
  uniforms: {
    ...PLACE_TURNS,
    uMirrorsWater: {
      ...pct(0, 0, 1), label: 'Water floor',
      help: 'Turns the mirror on the floor into still water with soft waves. 0 = a flat mirror.',
    },
    uMirrorsWavy: {
      ...pct(0, 0, 1), label: 'Wavy mirrors',
      help: 'Bends the mirrors like in a funhouse, more with every reflection. 0 = flat mirrors.',
    },
    uMirrorsStrings: {
      ...pct(0, 0, 1), label: 'Strings',
      help: 'Shows the thin glowing strings the lights hang from. 0 = the lights float.',
    },
    uMirrorsRainbow: {
      ...pct(0, 0, 1), label: 'Color per mirror',
      help: 'Every reflection moves a step along the palette, so the far lights have other colors. 0 = same colors everywhere.',
    },
    uMirrorsTwinkle: {
      ...pct(0, 0, 1), label: 'Take turns',
      help: 'The lights fade down and up again one after the other. 0 = all stay on.',
    },
  },
  vertex: /* glsl */ `
    uniform float uTime;
    uniform float uLampCount;
    uniform float uPalette;
    uniform float uMirrorsTwinkle;
    uniform vec2 uMirrorsSpots[${LAMPS}];
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}
    const int LAMPS = ${LAMPS};

    varying vec2 vUv;
    flat varying uvec4 vInks[(LAMPS + 1) / 2];
    // The colors are the same for every pixel, so they are worked out here, once.
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
      for (int i = 0; i < (LAMPS + 1) / 2; i++) vInks[i] = uvec4(0u);
      for (int j = 0; j < LAMPS; j++) {
        if (float(j) >= uLampCount) break;
        float k = float(j);
        float on = 1.0 - uMirrorsTwinkle * (0.5 + 0.5 * sin(uTime * 14.0 + k * 2.4)) * 0.95;
        on *= lifePart(k / uLampCount, 1.0 - k / uLampCount) * 0.96 + 0.04; // life cycle: lit one by one
        float hue = colorLook(k * 0.21, uMirrorsSpots[j], uTime * 0.6, k * 0.137 + uTime * 0.35);
        vec3 ink = namedPalette(hue, uPalette);
        uvec2 packed = uvec2(packHalf2x16(ink.rg), packHalf2x16(vec2(ink.b, on)));
        if (j % 2 == 0) vInks[j / 2].xy = packed; else vInks[j / 2].zw = packed;
      }
    }
  `,
  fragment: /* glsl */ `
    uniform float uTime;
    uniform float uScale;
    uniform float uComplexity;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uLampShape;
    uniform float uLampCount;
    uniform float uLampSize;
    uniform float uSwing;
    uniform float uSpin;
    uniform float uGlow;
    uniform float uFog;
    uniform float uFrames;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uMirrorsWater;
    uniform float uMirrorsWavy;
    uniform float uMirrorsStrings;
    uniform float uMirrorsRainbow;
    uniform float uMirrorsTwinkle;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    const int LAMPS = ${LAMPS};
    const vec3 ROOM = vec3(${ROOM.map((side) => side.toFixed(2)).join(', ')}); // half the room
    uniform vec4 uMirrorsLamps[LAMPS]; // where each light hangs (xyz), and a number for the quick test below (w)
    flat varying uvec4 vInks[(LAMPS + 1) / 2]; // their colors and how bright they are, two in each
    const int ROOMS = 26;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // The color of a light, and how bright it is.
    vec4 lampInk(int j) {
      uvec4 two = vInks[j / 2];
      uvec2 packed = j % 2 == 0 ? two.xy : two.zw;
      return vec4(unpackHalf2x16(packed.x), unpackHalf2x16(packed.y));
    }

    // Does the line of sight pass a light, or the string above it, near enough to see it?
    // Written so that it takes as few steps as possible: it runs for every light in every mirror.
    bool nearLamp(vec4 lamp, vec3 lo, vec3 ld, float along, float size, float dd) {
      float t = dot(lamp.xyz, ld) - along;
      if (size + lamp.w - 2.0 * dot(lamp.xyz, lo) < t * t + 1e-5) return true;
      if (uMirrorsStrings < 0.001) return false;
      vec2 oc = lo.xz - lamp.xz;
      float side = oc.x * ld.z - oc.y * ld.x;
      return side * side < 0.04 * dd;
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      vec3 rd = normalize(vec3(uv * (1.2 / max(uZoom, 0.3)), 1.0));
      rd.yz = rot(clamp(uPanY, -1.4, 1.4)) * rd.yz;
      rd.xz = rot(uPanX + 0.5 + uSpin * 1.6 * sin(uTime * 0.55)) * rd.xz;
      vec3 pos = vec3(0.3 * sin(uTime * 0.9), 0.1 * sin(uTime * 1.3), 0.3 * cos(uTime * 0.7)) * min(uSpin * 2.0, 1.0);

      float shape = floor(uLampShape + 0.5);
      float radius = clamp(uLampSize * pow(max(uScale, 0.05) / 1.0678, 0.35), 0.02, 0.42);
      int hanging = (1 << int(ceil(uLampCount))) - 1;
      vec3 frameInk = mix(namedPalette(uTime * 0.35 + 0.45, uPalette), vec3(1.0), 0.15);

      vec3 col = vec3(0.0);
      vec3 room = vec3(0.0);
      float fade = 1.0;
      float gone = 0.0;
      // How much light one mirror gives back, and how many rooms deep we look.
      float keep = mix(0.93, 0.55, uFog);
      float deep = clamp(4.0 + uComplexity * 7.0, 5.0, float(ROOMS));
      float halo = uGlow * 0.5 + uBloom * 0.18;
      float tight = 5.0 / radius;
      // How near a line must pass to see the glow of a light, and the light itself (both squared).
      float reach = (radius + 0.5) * (radius + 0.5);
      float body = radius * radius * (shape < 1.5 ? 1.0001 : 1.93);

      for (int i = 0; i < ROOMS; i++) {
        if (float(i) >= deep || fade < 0.012) break;
        vec3 flip = 1.0 - 2.0 * mod(room, 2.0);
        // The ray as seen from inside this (maybe flipped) room.
        vec3 lo = flip * (pos - room * 2.0 * ROOM);
        vec3 ld = flip * rd;
        vec3 wall = (sign(ld) * ROOM - lo) / (ld + sign(ld) * 1e-6 + 1e-9);
        float tOut = min(wall.x, min(wall.y, wall.z));
        float near = tOut;
        vec3 surface = vec3(0.0);
        float solid = 0.0;
        vec3 haze = vec3(0.0);

        float along = dot(lo, ld);
        float dd = max(dot(ld.xz, ld.xz), 1e-4);
        // Most lights are nowhere near the line of sight. These tests are written out one by one because
        // looking a light up by its number is slow.
        int close = 0;
        float size = dot(lo, lo);
        ${Array.from({ length: LAMPS }, (_, j) => `if (nearLamp(uMirrorsLamps[${j}], lo, ld, along, size, dd)) close |= ${1 << j};`).join('\n        ')}
        close &= hanging;
        while (close != 0) {
          int j = (floatBitsToInt(float(close & -close)) >> 23) - 127; // the first one in the list
          close &= close - 1; // and off the list
          vec3 lamp = uMirrorsLamps[j].xyz;
          vec3 oc = lo - lamp;
          float tc = clamp(dot(lamp, ld) - along, 0.0, tOut);
          vec3 q = oc + ld * tc;
          float qq = dot(q, q);

          // Nearest point to the upright line above the light.
          float string = 0.0;
          if (uMirrorsStrings > 0.001) {
            float ts = clamp(-dot(oc.xz, ld.xz) / dd, 0.0, tOut);
            vec3 qs = oc + ld * ts;
            float w = 0.0025 + 0.0016 * (ts + float(i) * 1.6);
            float off = dot(qs.xz, qs.xz);
            if (qs.y >= 0.0 && off < 4.0 * w * w) string = smoothstep(w * 2.0, w * 0.4, sqrt(off));
          }
          if (qq > reach && string <= 0.0) continue; // nowhere near this light

          vec4 own = lampInk(j);
          float on = own.a;
          vec3 ink = own.rgb;
          if (uMirrorsRainbow > 0.001 && i > 0) {
            ink = mix(ink, namedPalette(float(j) * 0.137 + uTime * 0.35 + float(i) * 0.09, uPalette), uMirrorsRainbow);
          }
          haze += mix(ink, vec3(1.0), 0.3) * uMirrorsStrings * string * 0.45 / (1.0 + float(i) * 0.35);
          if (qq > reach) continue;
          float miss = max(sqrt(qq) - radius, 0.0);
          float soft = 1.0 - miss * 2.0;
          float close = 1.0 / (1.0 + miss * tight);
          haze += ink * (on * halo * soft * soft * (0.1 + 0.35 * close * close));

          if (shape < 2.5 && qq > body) continue; // past it, only its glow
          if (shape < 1.5) {
            // Globe, or a paper lantern: a flatter ball with ribs.
            vec3 sq = shape < 0.5 ? vec3(1.0) : vec3(1.0, 1.25, 1.0);
            vec3 so = oc * sq;
            vec3 sd = ld * sq;
            float a = dot(sd, sd);
            float b = dot(so, sd);
            float disc = b * b - a * (dot(so, so) - radius * radius);
            if (disc > 0.0) {
              float th = (-b - sqrt(disc)) / a;
              if (th > 0.0 && th < near) {
                near = th;
                solid = 1.0;
                vec3 n = (so + sd * th) / radius;
                float facing = clamp(-dot(n, ld), 0.0, 1.0);
                surface = ink * (0.2 + 0.7 * facing) + vec3(1.0) * pow(facing, 5.0) * 0.25;
                if (shape > 0.5) surface *= 0.62 + 0.38 * smoothstep(0.1, 0.5, abs(fract(n.y * 4.0) - 0.5) * 2.0);
                surface *= 0.06 + 0.94 * on;
              }
            }
          } else if (shape < 2.5) {
            // Glowing cube with bright edges.
            mat2 turn = rot(float(j) * 1.3 + uTime * 2.0);
            vec3 bo = oc;
            vec3 bd = ld;
            bo.xz = turn * bo.xz;
            bd.xz = turn * bd.xz;
            float h = radius * 0.8;
            vec3 m = 1.0 / (bd + sign(bd) * 1e-6 + 1e-9);
            vec3 n0 = -m * bo - abs(m) * h;
            vec3 n1 = -m * bo + abs(m) * h;
            float tn = max(n0.x, max(n0.y, n0.z));
            float tf = min(n1.x, min(n1.y, n1.z));
            if (tn < tf && tn > 0.0 && tn < near) {
              near = tn;
              solid = 1.0;
              vec3 f = abs(bo + bd * tn) / h;
              float mid = f.x + f.y + f.z - max(f.x, max(f.y, f.z)) - min(f.x, min(f.y, f.z));
              float edge = smoothstep(0.8, 0.97, mid);
              surface = (ink * (0.22 + 0.25 * mid) + mix(ink, vec3(1.0), 0.55) * edge) * (0.06 + 0.94 * on);
            }
          } else {
            // Ring of light, slowly tumbling.
            float a = uTime * 3.0 + float(j) * 1.9;
            vec3 n = normalize(vec3(sin(a), 0.55 + 0.4 * sin(a * 0.7), cos(a)));
            float den = dot(ld, n);
            float th = -dot(oc, n) / (abs(den) < 1e-4 ? 1e-4 : den);
            if (th > 0.0 && th < tOut) {
              float off = abs(length(oc + ld * th) - radius * 1.25);
              float w = radius * 0.09 + 0.0015 * (th + float(i) * 1.6);
              haze += (mix(ink, vec3(1.0), 0.5) * smoothstep(w, w * 0.4, off) * 1.1 + ink * exp(-off * tight * 0.8) * 0.35 * (0.3 + halo)) * on;
            }
          }
        }

        col += haze * fade;
        if (solid > 0.5) {
          col += surface * fade;
          gone = 1.0;
          break;
        }

        // Reach the mirror: draw its frame, then carry on into the room behind it.
        vec3 at = lo + ld * tOut;
        vec3 rim = ROOM - abs(at);
        vec3 axis = wall.x <= tOut ? vec3(1.0, 0.0, 0.0) : (wall.y <= tOut ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
        vec3 other = rim + axis * 9.0;
        float edge = min(other.x, min(other.y, other.z));
        float w = 0.006 + 0.0022 * float(i);
        col += frameInk * fade * uFrames / (1.0 + float(i) * 0.3) * (smoothstep(w * 1.8, w * 0.5, edge) * 0.8 + exp(-edge * 16.0) * 0.16 * (0.4 + halo));

        pos += rd * tOut;
        room += axis * sign(rd);
        vec3 bend = vec3(0.0);
        float calmer = 1.0 / (1.0 + float(i) * 0.7); // far reflections would turn to noise
        if (uMirrorsWavy > 0.001) {
          bend += uMirrorsWavy * 0.14 * vec3(sin(at.y * 5.0 + uTime * 9.0), sin(at.z * 4.0 + at.x * 3.0 + uTime * 8.0), cos(at.y * 4.0 + at.x * 3.0));
        }
        if (uMirrorsWater > 0.001 && axis.y > 0.5 && at.y < 0.0) {
          vec2 wv = vec2(sin(at.x * 9.0 + at.z * 4.0 + uTime * 16.0) + 0.6 * sin(at.z * 17.0 - uTime * 21.0),
                         cos(at.z * 8.0 - at.x * 5.0 + uTime * 14.0) + 0.6 * sin(at.x * 19.0 + uTime * 19.0));
          bend.xz += uMirrorsWater * 0.055 * wv;
          col += frameInk * uMirrorsWater * fade * 0.05 * max(wv.x * wv.y, 0.0);
        }
        rd = normalize(rd + flip * bend * calmer * (1.0 - axis));
        fade *= keep * (1.0 - 0.9 * smoothstep(0.55, 1.0, float(i) / deep)); // the last rooms melt away
      }

      // Too far to tell the lights apart: a soft glow instead of a black hole.
      vec3 average = vec3(0.0);
      if (gone < 0.5) for (int j = 0; j < LAMPS; j++) if (float(j) < uLampCount) { vec4 own = lampInk(j); average += own.rgb * own.a / uLampCount; }
      if (gone < 0.5) col += average * fade * (0.12 + 0.3 * uGlow);

      col = col / (1.0 + 0.18 * max(col.r, max(col.g, col.b)));
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
