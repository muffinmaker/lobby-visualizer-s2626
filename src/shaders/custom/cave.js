import { SURFACE_GLSL } from '../../surface.js';
import { LOOK_AHEAD_GLSL } from '../../lookAhead.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { PLACE_TURNS } from '../../turning.js';

/** Crystal Cave: a dark cave with a still lake, hanging stone and glowing crystals that light the rock. */
export default {
  id: 'cave',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  label: 'Crystal Cave',
  uniforms: {
    ...PLACE_TURNS,
    uCaveVeins: {
      ...pct(0, 0, 1), label: 'Glowing veins',
      help: 'Thin glowing cracks run through the rock. 0 = plain rock.',
    },
    uCaveShafts: {
      ...pct(0, 0, 1), label: 'Light from above',
      help: 'Beams of light fall through holes in the roof onto the lake. 0 = no beams.',
    },
    uCaveFireflies: {
      ...pct(0, 0, 1), label: 'Fireflies',
      help: 'Small lights float around in the air. 0 = none.',
    },
    uCaveMist: {
      ...pct(0, 0, 1), label: 'Mist on the lake',
      help: 'A thin layer of glowing mist lies over the water. 0 = clear air.',
    },
    uCaveDrips: {
      ...pct(0, 0, 1), label: 'Drips',
      help: 'Drops fall from the roof and send rings over the lake. 0 = none.',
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
    uniform float uCrystals;
    uniform float uCrystalSize;
    uniform float uStone;
    uniform float uRipple;
    uniform float uShimmer;
    uniform float uSpin;
    uniform float uGlow;
    uniform float uFog;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uCaveVeins;
    uniform float uCaveShafts;
    uniform float uCaveFireflies;
    uniform float uCaveMist;
    uniform float uCaveDrips;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float LAKE = -0.5;
    const float FAR = 11.0;
    #define AHEAD_FAR FAR
    ${LOOK_AHEAD_GLSL}

    float gId;        // the crystal the last march() ended on, 0 = none
    vec3 gHome;       // where that group stands
    float gTall;      // how far up that crystal the point is
    float gSize;
    float gRough;
    float gRippleZ;   // where the view is, so drips land in front of it

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    vec3 hash3(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      q += dot(q, q.yxz + 33.33);
      return fract((q.xxy + q.yzz) * q.zyx);
    }

    float smin(float a, float b, float k) {
      float h = max(k - abs(a - b), 0.0) / k;
      return min(a, b) - h * h * k * 0.25;
    }

    float rock(vec3 p) {
      float wide = 1.45 + 0.3 * sin(p.z * 0.7);
      float d = wide - length(vec2((p.x + 0.3 * sin(p.z * 0.45)) * 0.6, p.y * 1.15));
      vec3 q = p * 2.1;
      d += dot(sin(q), cos(q.yzx * 1.13)) * 0.13;
      // The small bumps only matter up close; further away a safe guess keeps the steps right.
      if (d < 0.35) {
        q = p * 6.3 + 1.7;
        d += dot(sin(q), cos(q.zxy * 0.93)) * 0.035 * gRough;
      } else d -= 0.05 * gRough;
      float lowest = 1.15 - uStone;
      if (p.y < lowest - 0.12) d = min(d, lowest - p.y);
      else if (uStone > 0.001) {
        vec2 cell = floor(p.xz / 0.62);
        vec3 r = hash3(cell + 11.0 + uLifeKind);
        vec2 c = p.xz - (cell + 0.3 + 0.4 * r.xy) * 0.62;
        float tip = 1.15 - (0.25 + 0.75 * r.z * r.z) * uStone;
        float up = p.y - tip;
        float cone = up > 0.0 ? (length(c) - up * 0.17) * 0.97 : length(vec3(c, up));
        d = smin(d, cone, 0.12);
        // The next patch has its own stone: never step far past the border.
        vec2 rim = 0.31 - abs(p.xz - (cell + 0.5) * 0.62);
        d = min(d, min(rim.x, rim.y) + 0.1);
      }
      return d * 0.74;
    }

    // The four stones of the group in one patch: worked out when a line of sight comes near it, and
    // kept for its next steps.
    vec2 gKept = vec2(1e5);
    vec4 gStone[4]; // which way it points (xyz), how tall it is (w)
    vec2 gTurn[4];
    vec3 gInk = vec3(0.0); // the color of their light
    float gGrown = 1.0; // life cycle: how far this group has grown
    float grownAt(vec3 r) { return mix(0.12, 1.0, lifePart(fract(r.x * 7.3 + r.y), fract(r.y * 5.1 + r.x))); }
    void keepStones(vec2 cell, vec3 r) {
      gKept = cell;
      gGrown = grownAt(r);
      for (int i = 0; i < 4; i++) {
        float k = float(i);
        float a = k * 1.9 + r.x * 6.283;
        float c = cos(a), s = sin(a);
        gTurn[i] = vec2(c, s);
        gStone[i] = vec4(
          i == 0 ? normalize(vec3(0.12 * c, 1.0, 0.12 * s)) : normalize(vec3(c * 0.55, 1.0, s * 0.55)),
          (i == 0 ? 0.72 : 0.3 + 0.2 * fract(r.y * 7.0 + k * 0.37)) * (0.6 + 0.7 * r.y) * gSize * gGrown);
      }
    }

    // Distance to the stones of the kept group, and how far up its nearest stone p is.
    float stones(vec3 p) {
      float d = 4.0;
      gTall = 0.0;
      for (int i = 0; i < 4; i++) {
        vec3 axis = gStone[i].xyz;
        float tall = gStone[i].w;
        float along = dot(p, axis);
        vec3 s = p - axis * along;
        vec2 h = abs(vec2(gTurn[i].x * s.x + gTurn[i].y * s.z, gTurn[i].x * s.z - gTurn[i].y * s.x));
        float hexa = max(h.x * 0.866 + h.y * 0.5, h.y);
        float thick = (i == 0 ? 0.085 : 0.05) * gSize * sqrt(gGrown);
        // Straight sides, then a pointed tip.
        float e = max(hexa - thick, (hexa + (along - tall) * 0.5) * 0.85);
        if (e < d) { d = e; gTall = along / tall; }
      }
      return d * 0.8;
    }

    vec3 crystalInk(float id, vec3 p) {
      float hue = colorLook(p.z * 0.15, p.xz * 0.6, uTime * 0.6, id * 0.55 + uTime * 0.3);
      return namedPalette(hue, uPalette);
    }

    vec3 lakeNormal(vec2 p, float t) {
      float now = uTime * 22.0;
      float a = uRipple * 0.06 / (1.0 + t * 0.35);
      vec2 g = vec2(sin(p.x * 9.0 + p.y * 5.0 + now) + 0.7 * sin(p.x * 17.0 - p.y * 11.0 - now * 1.3),
                    cos(p.y * 8.0 - p.x * 4.0 + now * 0.9) + 0.7 * sin(p.y * 19.0 + p.x * 7.0 + now * 1.2)) * a;
      if (uCaveDrips > 0.001) {
        for (int i = 0; i < 4; i++) {
          float beat = uTime * 5.0 + float(i) * 0.27;
          vec3 r = hash3(vec2(floor(beat), float(i) + 3.0));
          vec2 c = vec2((r.x - 0.5) * 1.5, gRippleZ + 0.9 + r.y * 2.6 + float(i) * 0.3);
          vec2 q = p - c;
          float l = length(q) + 1e-4;
          float age = fract(beat);
          float ring = sin((l - age * 1.3) * 34.0) * exp(-abs(l - age * 1.3) * 9.0) * (1.0 - age);
          g += q / l * ring * uCaveDrips * 0.5;
        }
      }
      return normalize(vec3(g.x, 1.0, g.y));
    }

    // Walk along the line of sight to the rock. t is where to start: everything before it is air.
    float toRock(vec3 ro, vec3 rd, float t, float most, int steps) {
      float before = 0.0;
      float went = 0.0;
      for (int i = 0; i < 84; i++) {
        if (i >= steps || t > most) break;
        float d = rock(ro + rd * t);
        if (abs(d) < 0.0012 + 0.0009 * t) break;
        // Close by, the last step tells how fast the wall comes nearer: aim for where it should be.
        float faster = before < 0.15 && before > d ? clamp(went / (before - d), 1.0, 3.0) : 1.0;
        went = d < 0.0 ? d : max(d * faster, 0.006);
        before = d;
        t += went;
      }
      return min(t, most);
    }

    // The same for the crystals, from one group to the next. halo gathers the light around those it
    // passes. The answer is most when it meets none.
    float toCrystal(vec3 ro, vec3 rd, float most, inout vec3 halo, float weight) {
      gId = 0.0;
      if (uCrystals < 0.001) return most;
      float t = 0.02;
      float ball = 0.62 * gSize + 0.3; // a group and all of its light fit in here
      vec2 on = step(0.0, rd.xz);
      vec2 slope = 1.0 / (rd.xz + (on - 0.5) * 1e-5);
      for (int i = 0; i < 90; i++) {
        if (t >= most) break;
        vec3 p = ro + rd * t;
        vec2 cell = floor(p.xz / 1.1);
        vec3 r = hash3(cell + uLifeKind);
        vec2 home = (cell + 0.35 + 0.3 * r.xy) * 1.1;
        // To the next patch, and a hair into it.
        vec2 room = ((on + cell) * 1.1 - p.xz) * slope;
        float next = max(min(room.x, room.y), 0.0) + 0.002;
        // Keep the middle of the lake free, that's where the view goes.
        if (r.z <= uCrystals && abs(home.x) >= 0.42) {
          vec3 q = p - vec3(home.x, LAKE - 0.12, home.y);
          vec3 oc = q - vec3(0.0, 0.42 * gSize, 0.0);
          float b = dot(oc, rd);
          float c = dot(oc, oc) - ball * ball;
          float into = b * b - c;
          if (c <= 0.0) {
            if (cell != gKept) {
              keepStones(cell, r);
              gInk = crystalInk(r.x + r.y, p) * gGrown;
            }
            float d = stones(q);
            float go = min(max(d, 0.006), next);
            if (d < 0.24) {
              float close = 1.0 - max(d, 0.0) / 0.24;
              halo += gInk * close * close * close * min(go, 0.12) * weight * exp(-t * 0.2);
            }
            if (d < 0.0012 + 0.0009 * t) { gId = r.x + r.y; gHome = p - q; return t; }
            next = go;
          } else if (b < 0.0 && into > 0.0) next = min(next, 0.002 - b - sqrt(into));
        }
        t += next;
      }
      return most;
    }

    // Both. most when there is nothing.
    float march(vec3 ro, vec3 rd, float clear, float most, int steps, inout vec3 halo, float weight) {
      return toCrystal(ro, rd, toRock(ro, rd, max(clear, 0.02), most, steps), halo, weight);
    }

    // Light on the rock from the crystals around it, also from the patches next door.
    vec3 crystalLight(vec3 p, vec3 n) {
      vec3 sum = vec3(0.0);
      if (uCrystals < 0.001) return sum;
      vec2 mine = floor(p.xz / 1.1);
      for (int i = 0; i < 9; i++) {
        vec2 cell = mine + vec2(float(i - (i / 3) * 3) - 1.0, float(i / 3) - 1.0);
        vec3 r = hash3(cell + uLifeKind);
        vec2 home = (cell + 0.35 + 0.3 * r.xy) * 1.1;
        if (r.z > uCrystals || abs(home.x) < 0.42) continue;
        vec3 l = vec3(home.x, LAKE + 0.3 * gSize, home.y) - p;
        float dist = length(l);
        float reach = max(1.0 - dist / 1.4, 0.0);
        if (reach > 0.0) sum += grownAt(r) * crystalInk(r.x + r.y, p) * reach * reach * (0.45 + 0.75 * clamp(dot(n, l / dist), 0.0, 1.0));
      }
      return sum;
    }

    vec3 shade(vec3 p, vec3 rd, float far) {
      float e = 0.0025 + 0.0012 * far;
      float id = gId;
      vec2 h = vec2(e, 0.0);
      vec3 n;
      if (id > 0.0) {
        vec3 q = p - gHome;
        n = vec3(stones(q + h.xyy), stones(q + h.yxy), stones(q + h.yyx)) - stones(q);
      } else n = vec3(rock(p + h.xyy), rock(p + h.yxy), rock(p + h.yyx)) - rock(p);
      n = normalize(n);
      float tall = gTall;
      if (uSurfTexture > 0.5) n = surfBump3(n, p * 6.0, surfPx * 7.2 * far / max(uZoom, 0.3));
      float facing = clamp(dot(n, -rd), 0.0, 1.0);
      vec3 ink = crystalInk(id, p);
      vec3 col;
      if (id > 0.0) {
        float pulse = 0.85 + 0.15 * sin(uTime * 14.0 + id * 9.0);
        float shine = pow(clamp(dot(reflect(rd, n), normalize(vec3(0.3, 0.8, -0.5))), 0.0, 1.0), 12.0);
        col = ink * (0.22 + 0.55 * facing + 0.5 * clamp(tall, 0.0, 1.0)) * pulse * (0.55 + 0.75 * uGlow);
        col += mix(ink, vec3(1.0), 0.6) * (pow(1.0 - facing, 3.0) * 0.5 + shine * 0.8) * surfShine;
        col = surfPaint(col);
      } else {
        // Rock: lit by the nearest crystals, a little light on top edges, and a wet shine.
        vec3 stone = mix(namedPalette(0.62 + p.y * 0.12 + uTime * 0.2, uPalette), vec3(0.6), 0.3);
        float rim = pow(1.0 - facing, 2.5);
        col = stone * (0.05 + 0.13 * facing + 0.16 * rim * (0.5 + 0.5 * uBloom));
        col += stone * 0.1 * clamp(-n.y, 0.0, 1.0) * exp(-(p.y - LAKE) * 1.2);
        col += crystalLight(p, n) * (0.25 + 0.85 * uGlow);
        col += vec3(0.8, 0.9, 1.0) * pow(clamp(dot(reflect(rd, n), normalize(vec3(-0.3, 0.6, -0.7))), 0.0, 1.0), 24.0) * 0.22 * surfShine;
        col = surfPaint(col);
        if (uShimmer > 0.001) {
          // Light thrown up from the moving water.
          vec2 c = p.xz * 3.2 + p.y * 1.4;
          float now = uTime * 12.0;
          c += vec2(sin(c.y * 1.3 + now), cos(c.x * 1.2 - now));
          float web = abs(sin(c.x) + sin(c.y));
          col += namedPalette(0.3 + uTime * 0.3, uPalette) * exp(-web * 6.0) * uShimmer * 0.55 * clamp(0.35 - n.y, 0.0, 1.0);
        }
        if (uCaveVeins > 0.001) {
          vec3 q = p * 3.4;
          float vein = abs(dot(sin(q + sin(q.zxy * 1.7)), cos(q.yzx)));
          float flow = 0.55 + 0.45 * sin(p.z * 3.0 - uTime * 20.0);
          col += namedPalette(0.15 + p.z * 0.06 + uTime * 0.3, uPalette) * (exp(-vein * 26.0) * 1.1 + exp(-vein * 6.0) * 0.12) * flow * uCaveVeins * 1.5;
        }
      }
      return col;
    }

    // Where the eye is and which way this pixel looks.
    void view(vec2 uv, out vec3 ro, out vec3 rd) {
      uv = (uv - 0.5) * vec2(uAspect, 1.0);
      rd = normalize(vec3(uv * (1.2 / max(uZoom, 0.3)), 1.0));
      rd.yz = rot(clamp(uPanY + 0.04, -1.3, 1.3)) * rd.yz;
      rd.xz = rot(uPanX + uSpin * 0.35 * sin(uTime * 1.6)) * rd.xz;
      gSize = clamp(uCrystalSize * pow(max(uScale, 0.05) / 1.0678, 0.35), 0.3, 2.2);
      gRough = uComplexity;
      ro = vec3(0.12 * sin(uTime * 1.9), -0.08 + 0.05 * sin(uTime * 3.0), 10.0 * uSpin * sin(uTime * 0.45));
    }

    #ifdef AHEAD
    // How far a whole block of pixels sees before the first rock (src/lookAhead.js): straight ahead,
    // and in the mirror of the lake.
    void main() {
      vec3 ro, rd;
      view(aheadUv(), ro, rd);
      float spread = AHEAD_SPREAD / uAheadSize.y * 1.2 / max(uZoom, 0.3);
      float t = 0.02;
      for (int i = 0; i < 90; i++) {
        float free = rock(ro + rd * t) - spread * t;
        if (free < 0.008 || t > FAR) break;
        t += free;
      }
      float s = 0.0;
      if (rd.y < spread && uCaveDrips < 0.001) {
        // As if looking from below the lake, through its surface. The waves bend every line a little.
        float from = (LAKE - ro.y) / min(rd.y - spread, -1e-4);
        float waves = uRipple * 0.3 / (1.0 + from * 0.35);
        s = from;
        for (int i = 0; i < 60; i++) {
          if (s > FAR) break;
          vec3 p = ro + rd * s;
          p.y = LAKE + abs(p.y - LAKE);
          float free = rock(p) - spread * s - waves * (s - from) - 0.006;
          if (free < 0.01) break;
          s += free / (1.0 + waves);
        }
      }
      gl_FragColor = aheadPack(t, s);
    }
    #else
    void main() {
      surfStart();
      vec3 ro, rd;
      view(vUv, ro, rd);
      gRippleZ = ro.z;

      vec3 dark = namedPalette(0.62 + uTime * 0.2, uPalette);
      vec3 air = dark * (0.03 + 0.05 * uFog);
      float thick = 0.06 + uFog * 0.38;
      vec3 halo = vec3(0.0);

      float toLake = rd.y < -1e-4 ? (LAKE - ro.y) / rd.y : 1e4;
      float most = min(FAR, toLake);
      float t = march(ro, rd, aheadStart(), most, 80, halo, 1.0);
      vec3 col;
      if (toLake < FAR && t >= toLake - 0.001) {
        // The lake: a mirror that gets clearer the flatter you look across it.
        vec3 p = ro + rd * toLake;
        vec3 n = lakeNormal(p.xz, toLake);
        vec3 rr = reflect(rd, n);
        rr.y = abs(rr.y) + 0.002;
        vec3 halo2 = vec3(0.0);
        float t2 = march(p + vec3(0.0, 0.004, 0.0), rr, aheadStart2() - toLake, 7.0, 34, halo2, 0.8);
        vec3 refl = t2 < 7.0 ? shade(p + rr * t2, rr, toLake + t2) : air;
        refl = mix(air, refl, exp(-t2 * thick)) + halo2 * (uGlow * 1.5 + uBloom * 0.4);
        float fres = 0.35 + 0.65 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 3.0);
        col = dark * 0.025 + refl * fres * (0.25 + 0.75 * surfShine);
      } else {
        col = t < FAR ? shade(ro + rd * t, rd, t) : air;
      }
      col = mix(air, col, exp(-t * thick) * smoothstep(FAR, FAR - 3.0, t));
      col += halo * (uGlow * 1.5 + uBloom * 0.4);

      if (uCaveMist > 0.001) {
        // How much of the ray runs through the layer just above the water.
        float x = 6.0 * rd.y * t;
        float amount = exp(-(ro.y - LAKE) * 6.0) * t * (abs(x) < 0.01 ? 1.0 : (1.0 - exp(-x)) / x);
        vec3 p = ro + rd * min(t, 5.0);
        float puff = 0.65 + 0.35 * sin(p.x * 2.0 + sin(p.z * 1.4 + uTime * 5.0) * 1.5 + uTime * 4.0);
        col += mix(dark, vec3(1.0), 0.3) * (1.0 - exp(-amount * 1.6)) * puff * uCaveMist * 1.1;
      }
      if (uCaveShafts > 0.001) {
        float dd = max(dot(rd.xz, rd.xz), 1e-4);
        float first = floor(ro.z / 2.4);
        float beams = 0.0;
        for (int k = -1; k < 5; k++) {
          float cell = first + float(k);
          vec3 r = hash3(vec2(cell, 41.0));
          vec2 c = vec2((r.x - 0.5) * 1.5, (cell + 0.3 + 0.4 * r.y) * 2.4);
          float tc = clamp(dot(c - ro.xz, rd.xz) / dd, 0.0, t);
          vec2 q = ro.xz + rd.xz * tc - c;
          float y = ro.y + rd.y * tc;
          float w = 0.1 + 0.07 * (1.2 - y);
          beams += exp(-dot(q, q) / (w * w)) * smoothstep(LAKE - 0.6, 1.0, y) * exp(-tc * 0.22) * (0.8 + 0.2 * sin(uTime * 9.0 + r.z * 6.0));
        }
        col += mix(namedPalette(0.3 + uTime * 0.2, uPalette), vec3(1.0), 0.55) * beams * uCaveShafts * 1.1;
      }
      if (uCaveFireflies > 0.001) {
        for (int k = 0; k < 18; k++) {
          vec3 r = hash3(vec2(float(k), 77.0));
          vec3 r2 = hash3(vec2(float(k), 91.0));
          float now = uTime * (4.0 + 4.0 * r2.x) + r2.y * 6.283;
          vec3 c = vec3((r.x - 0.5) * 1.7 + 0.2 * sin(now), -0.38 + r.y * 0.85 + 0.1 * sin(now * 1.3), 0.0);
          c.z = ro.z + 0.5 + mod(r.z * 6.0 - ro.z + 0.2 * cos(now), 6.0);
          vec3 oc = c - ro;
          float tc = dot(oc, rd);
          if (tc < 0.0 || tc > t) continue;
          float miss = length(oc - rd * tc);
          if (miss > 0.2) continue;
          float near = smoothstep(0.0, 0.8, tc) * smoothstep(6.4, 5.0, c.z - ro.z);
          vec3 ink = mix(namedPalette(r.x + uTime * 0.3, uPalette), vec3(1.0, 0.95, 0.7), 0.4);
          col += ink * (smoothstep(0.016, 0.005, miss) + exp(-miss * 26.0) * 0.5 * (1.0 - miss * 5.0)) * near * (0.6 + 0.4 * sin(now * 2.0)) * uCaveFireflies * 1.3;
        }
      }

      col = col / (1.0 + 0.15 * max(col.r, max(col.g, col.b)));
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
    #endif
  `,
};
