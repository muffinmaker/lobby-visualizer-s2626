import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';

/**
 * Mirror Room: hanging lights in a room whose walls, floor and ceiling are all mirrors.
 * The reflections are not traced: a mirrored room is the same as an endless grid of rooms with every
 * other one flipped, so the view ray just walks straight through that grid, room by room.
 */
export default {
  id: 'mirrors',
  label: 'Mirror Room',
  uniforms: {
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
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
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

    const int ROOMS = 26;
    const int LAMPS = 9;
    const vec3 ROOM = vec3(1.3, 0.95, 1.3); // half the room

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      vec3 rd = normalize(vec3(uv * (1.2 / max(uZoom, 0.3)), 1.0));
      rd.yz = rot(clamp(uPanY, -1.4, 1.4)) * rd.yz;
      rd.xz = rot(uPanX + 0.5 + uSpin * 1.6 * sin(uTime * 0.55)) * rd.xz;
      vec3 pos = vec3(0.3 * sin(uTime * 0.9), 0.1 * sin(uTime * 1.3), 0.3 * cos(uTime * 0.7)) * min(uSpin * 2.0, 1.0);

      float shape = floor(uLampShape + 0.5);
      float radius = clamp(uLampSize * pow(max(uScale, 0.05) / 1.0678, 0.35), 0.02, 0.42);
      // Lights hang around the middle, where the camera is, on a sunflower pattern.
      vec4 lamps[LAMPS];
      vec3 inks[LAMPS];
      for (int j = 0; j < LAMPS; j++) {
        if (float(j) >= uLampCount) break;
        float k = float(j);
        float a = k * 2.39996 + 0.6;
        float r = 0.8 + 0.3 * fract(k * 0.618);
        vec3 c = vec3(cos(a) * r, 0.62 * sin(k * 2.1 + 0.4), sin(a) * r);
        c += uSwing * vec3(0.16 * sin(uTime * 7.0 + k * 1.7), 0.1 * sin(uTime * 5.0 + k * 2.3), 0.16 * cos(uTime * 6.0 + k));
        float on = 1.0 - uMirrorsTwinkle * (0.5 + 0.5 * sin(uTime * 14.0 + k * 2.4)) * 0.95;
        lamps[j] = vec4(clamp(c, -ROOM + radius, ROOM - radius), on);
        float hue = colorLook(k * 0.21, c.xz, uTime * 0.6, k * 0.137 + uTime * 0.35);
        inks[j] = namedPalette(hue, uPalette);
      }
      vec3 average = vec3(0.0);
      for (int j = 0; j < LAMPS; j++) if (float(j) < uLampCount) average += inks[j] * lamps[j].w / uLampCount;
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

        for (int j = 0; j < LAMPS; j++) {
          if (float(j) >= uLampCount) break;
          vec3 oc = lo - lamps[j].xyz;
          float on = lamps[j].w;
          vec3 ink = inks[j];
          if (uMirrorsRainbow > 0.001 && i > 0) {
            ink = mix(ink, namedPalette(float(j) * 0.137 + uTime * 0.35 + float(i) * 0.09, uPalette), uMirrorsRainbow);
          }
          float tc = clamp(-dot(oc, ld), 0.0, tOut);
          vec3 q = oc + ld * tc;
          float miss = max(length(q) - radius, 0.0);

          if (uMirrorsStrings > 0.001) {
            // Nearest point to the upright line above the light.
            float dd = max(dot(ld.xz, ld.xz), 1e-4);
            float ts = clamp(-dot(oc.xz, ld.xz) / dd, 0.0, tOut);
            vec3 qs = oc + ld * ts;
            float w = 0.0025 + 0.0016 * (ts + float(i) * 1.6);
            haze += mix(ink, vec3(1.0), 0.3) * uMirrorsStrings * step(0.0, qs.y) * smoothstep(w * 2.0, w * 0.4, length(qs.xz)) * 0.45 / (1.0 + float(i) * 0.35);
          }

          if (miss > 0.5) continue; // nowhere near this light
          float soft = 1.0 - miss * 2.0;
          float close = 1.0 / (1.0 + miss * tight);
          haze += ink * (on * halo * soft * soft * (0.1 + 0.35 * close * close));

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
      if (gone < 0.5) col += average * fade * (0.12 + 0.3 * uGlow);

      col = col / (1.0 + 0.18 * max(col.r, max(col.g, col.b)));
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
