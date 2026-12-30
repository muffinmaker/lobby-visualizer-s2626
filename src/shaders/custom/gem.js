import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { MAX_GEMS, MAX_SLABS } from '../../crystalSims.js';
import { THING_TURNS } from '../../turning.js';

// Crystal 3D: a cluster of growing minerals. GemSim (src/crystalSims.js) works out how far every
// face has grown; this pass follows light through the stones. A crystal is a set of flat planes,
// so where a ray enters and leaves is worked out exactly, without marching.
export default {
  id: 'gem',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Crystal 3D',
  simulation: 'gem',
  fed: ['uXCenter', 'uXTurn', 'uXNormal', 'uXReach', 'uXCount', 'uXRoot', 'uXOrder'],
  uniforms: {
    ...THING_TURNS,
    uGemLayers: {
      ...pct(0, 0, 1), label: 'Ghost layers',
      help: 'Shows older, smaller versions of the crystal inside it, like real phantom quartz. 0 = none.',
    },
    uGemLines: {
      ...pct(0, 0, 1), label: 'Growth lines',
      help: 'Fine steps across the faces, left there layer by layer as the crystal grew. 0 = smooth faces.',
    },
    uGemFire: {
      ...pct(0, 0, 1), label: 'Rainbow fire',
      help: 'Splits the light into rainbow colors inside the stones, like a cut diamond. 0 = off.',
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
    uniform float uClear;
    uniform float uGlow;
    uniform float uGemLayers;
    uniform float uGemLines;
    uniform float uGemFire;
    uniform vec4 uXCenter[${MAX_GEMS}];           // middle, and the ball that holds the crystal
    uniform vec3 uXTurn[${MAX_GEMS * 2}];         // the crystal's own x and y directions
    uniform vec3 uXNormal[${MAX_SLABS}];          // where each pair of opposite faces looks
    uniform vec4 uXReach[${MAX_GEMS * Math.ceil(MAX_SLABS / 2)}]; // how far each face has grown
    uniform vec3 uXRoot; // where the cluster started
    uniform int uXOrder[${MAX_GEMS}]; // the crystals from front to back
    uniform int uXCount;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    const float FAR = 1e5;
    // Every walk along the faces takes two at a time, as they lie in uXReach, and always all of them: a graphics
    // card is quicker that way. A mineral with fewer faces has the others FAR away (GemSim.build in src/crystalSims.js).
    const int PAIRS = ${Math.ceil(MAX_SLABS / 2)};

    mat3 frameOf(int gem) {
      vec3 x = uXTurn[gem * 2], y = uXTurn[gem * 2 + 1];
      return mat3(x, y, cross(x, y));
    }

    vec4 gReach[PAIRS]; // the faces of the crystal this pixel shows

    // Where a ray from the eye enters and leaves one crystal (in the crystal's own directions). It only wants
    // to know about crystals nearer than limit: most are given up after a face or two. slabs: which face it comes in by and which it leaves by.
    bool sees(int gem, vec3 o, vec3 d, float limit, out float tIn, out float tOut, out ivec2 slabs) {
      tIn = -FAR; tOut = FAR; slabs = ivec2(0);
      for (int k = 0; k < PAIRS; k++) {
        vec4 r = uXReach[gem * PAIRS + k];
        vec3 n0 = uXNormal[k * 2], n1 = uXNormal[k * 2 + 1];
        vec2 nd = vec2(dot(n0, d), dot(n1, d));
        nd = mix(nd, vec2(1e-5), vec2(lessThan(abs(nd), vec2(1e-5))));
        vec2 no = vec2(dot(n0, o), dot(n1, o));
        vec2 a = (r.xz - no) / nd;
        vec2 b = (-r.yw - no) / nd;
        vec2 near = min(a, b), far = max(a, b);
        if (near.x > tIn) { tIn = near.x; slabs.x = k * 2; }
        if (near.y > tIn) { tIn = near.y; slabs.x = k * 2 + 1; }
        if (far.x < tOut) { tOut = far.x; slabs.y = k * 2; }
        if (far.y < tOut) { tOut = far.y; slabs.y = k * 2 + 1; }
        if (tIn >= tOut || tIn >= limit) return false;
      }
      return tOut > 0.0;
    }

    // The nearest crystal a ray from the eye meets, leaving out one. -1: none.
    int nearest(vec3 ro, vec3 rd, int except, out float tA, out float outA, out ivec2 slabs) {
      int hit = -1;
      tA = FAR; outA = 0.0; slabs = ivec2(0);
      for (int k = 0; k < ${MAX_GEMS}; k++) {
        if (k >= uXCount) break;
        int i = uXOrder[k];
        if (i == except) continue;
        vec3 c = uXCenter[i].xyz - ro;
        float mid = dot(c, rd);
        float ball = uXCenter[i].w;
        float deep = ball * ball - (dot(c, c) - mid * mid);
        if (deep < 0.0 || mid - sqrt(deep) > tA) continue; // past it, or behind what is already found
        mat3 f = frameOf(i);
        float tIn, tOut; ivec2 at;
        if (!sees(i, -c * f, rd * f, tA, tIn, tOut, at)) continue;
        hit = i; tA = tIn; outA = tOut; slabs = at;
      }
      return hit;
    }

    // The way out of face slab for a ray that goes along d.
    vec3 outOf(int slab, vec3 d) {
      vec3 n = uXNormal[slab];
      return dot(n, d) < 0.0 ? -n : n;
    }

    // From inside: how far to the face where the ray gets out.
    float leave(int gem, vec3 o, vec3 d, out vec3 nOut) {
      float tOut = FAR;
      vec3 best = vec3(0.0);
      float way = 1.0;
      for (int k = 0; k < PAIRS; k++) {
        vec4 r = gReach[k];
        vec3 n0 = uXNormal[k * 2], n1 = uXNormal[k * 2 + 1];
        vec2 nd = vec2(dot(n0, d), dot(n1, d));
        vec2 no = vec2(dot(n0, o), dot(n1, o));
        vec2 at = mix(-r.yw, r.xz, step(0.0, nd));
        vec2 far = (at - no) / nd;
        far = mix(far, vec2(FAR), vec2(lessThan(abs(nd), vec2(1e-5))));
        if (far.x < tOut) { tOut = far.x; best = n0; way = nd.x; }
        if (far.y < tOut) { tOut = far.y; best = n1; way = nd.y; }
      }
      nOut = best * sign(way);
      return max(tOut, 0.0);
    }

    // How far a spot on one face is from the nearest edge with another face.
    float toEdge(int gem, vec3 p, vec3 n) {
      float best = FAR;
      for (int k = 0; k < PAIRS; k++) {
        vec4 r = gReach[k];
        vec3 m0 = uXNormal[k * 2], m1 = uXNormal[k * 2 + 1];
        vec2 c = vec2(dot(m0, n), dot(m1, n));
        vec2 slant2 = 1.0 - c * c;
        vec2 at = vec2(dot(m0, p), dot(m1, p));
        vec2 far = min(r.xz - at, r.yw + at) * inversesqrt(max(slant2, 1e-6));
        far = mix(vec2(FAR), far, step(1e-4, slant2)); // not the face itself
        best = min(best, min(far.x, far.y));
      }
      return best;
    }

    // The same as leave(), and with it the ghost layers: how much is seen of three older outlines of the crystal,
    // with the same faces, less far grown. One walk for all four, because only how far each face is from the
    // middle differs.
    float leaveGhosts(int gem, vec3 o, vec3 d, out vec3 nOut, out float veil) {
      const vec4 SIZES = vec4(1.0, 0.8, 0.6, 0.4);
      vec4 tIn = vec4(-FAR), tOut = vec4(FAR);
      vec3 n0 = vec3(0.0), n1 = vec3(0.0), n2 = vec3(0.0); // the faces where the ray enters the older ones
      nOut = vec3(0.0);
      veil = 0.0;
      float nd, no, way;
      vec4 a, b, near, far;
      for (int k = 0; k < PAIRS; k++) {
        vec4 r = gReach[k];
        vec3 nA = uXNormal[k * 2], nB = uXNormal[k * 2 + 1];
        nd = dot(nA, d);
        way = nd;
        nd = abs(nd) < 1e-5 ? 1e-5 : nd;
        no = dot(nA, o);
        a = (r.x * SIZES - no) / nd;
        b = (-r.y * SIZES - no) / nd;
        near = min(a, b);
        far = max(a, b);
        if (far.x < tOut.x) nOut = nA * sign(way);
        if (near.y > tIn.y) n0 = nA;
        if (near.z > tIn.z) n1 = nA;
        if (near.w > tIn.w) n2 = nA;
        tIn = max(tIn, near);
        tOut = min(tOut, far);
        nd = dot(nB, d);
        way = nd;
        nd = abs(nd) < 1e-5 ? 1e-5 : nd;
        no = dot(nB, o);
        a = (r.z * SIZES - no) / nd;
        b = (-r.w * SIZES - no) / nd;
        near = min(a, b);
        far = max(a, b);
        if (far.x < tOut.x) nOut = nB * sign(way);
        if (near.y > tIn.y) n0 = nB;
        if (near.z > tIn.z) n1 = nB;
        if (near.w > tIn.w) n2 = nB;
        tIn = max(tIn, near);
        tOut = min(tOut, far);
      }
      float t = max(tOut.x, 0.0);
      vec3 there = vec3(greaterThan(tOut.yzw, max(tIn.yzw, 0.0)));
      if (there.x < 0.5) return t; // they lie inside each other: past the largest one there is nothing to see
      // How far the three spots are from the nearest edge, as in toEdge().
      vec3 p0 = (o + d * tIn.y) / SIZES.y, p1 = (o + d * tIn.z) / SIZES.z, p2 = (o + d * tIn.w) / SIZES.w;
      vec3 edge = vec3(FAR);
      vec3 c, slant2, at, away;
      for (int k = 0; k < PAIRS; k++) {
        vec4 r = gReach[k];
        vec3 nA = uXNormal[k * 2], nB = uXNormal[k * 2 + 1];
        c = vec3(dot(nA, n0), dot(nA, n1), dot(nA, n2));
        slant2 = 1.0 - c * c;
        at = vec3(dot(nA, p0), dot(nA, p1), dot(nA, p2));
        away = min(r.x - at, r.y + at) * inversesqrt(max(slant2, 1e-6));
        edge = min(edge, mix(vec3(FAR), away, step(1e-4, slant2)));
        c = vec3(dot(nB, n0), dot(nB, n1), dot(nB, n2));
        slant2 = 1.0 - c * c;
        at = vec3(dot(nB, p0), dot(nB, p1), dot(nB, p2));
        away = min(r.z - at, r.w + at) * inversesqrt(max(slant2, 1e-6));
        edge = min(edge, mix(vec3(FAR), away, step(1e-4, slant2)));
      }
      vec3 flatness = 1.0 - abs(vec3(dot(n0, d), dot(n1, d), dot(n2, d)));
      veil = dot(there, 0.12 + 0.5 * flatness * flatness + 0.25 * smoothstep(0.05, 0.0, edge));
      return t;
    }

    // The dark studio around the stones: a big window, a strip of light and a glow from below.
    vec3 studio(vec3 d) {
      float window = smoothstep(0.42, 0.34, abs(d.x + 0.45)) * smoothstep(0.38, 0.30, abs(d.y - 0.55));
      window *= 0.72 + 0.28 * smoothstep(0.02, 0.035, abs(d.x + 0.45));
      float strip = smoothstep(0.10, 0.05, abs(d.x - 0.72 + d.y * 0.2)) * smoothstep(0.85, 0.5, abs(d.y));
      float behind = smoothstep(-0.2, 1.0, d.z);
      vec3 a = namedPalette(0.12 + d.y * 0.18 + uTime * 0.02, uPalette);
      vec3 b = namedPalette(0.58 + d.x * 0.15 + uTime * 0.02, uPalette);
      // A row of small lamps gives cut stones their glints.
      float lamps = smoothstep(0.70, 0.95, sin(d.x * 24.0 + 1.0) * sin(d.y * 24.0 + 0.6)) * smoothstep(-0.35, 0.1, d.y);
      return vec3(1.0) * (window * 1.3 + lamps * 0.55) + mix(vec3(1.0), a, 0.4) * strip * 1.2
        + b * 0.32 * smoothstep(0.1, -0.9, d.y) + a * 0.20 * smoothstep(0.0, 1.0, d.y)
        + b * 0.16 * behind;
    }

    // The palette with another hue for red, green and blue.
    vec3 splitPalette(vec3 hue) {
      if (uPalMix > 0.0 || uPalCurve.w > 0.5) {
        return vec3(namedPalette(hue.r, uPalette).r, namedPalette(hue.g, uPalette).g, namedPalette(hue.b, uPalette).b);
      }
      vec3 h = hue * uPalCurve.z;
      if (uPalBend.y > 0.0) h += sin(h * uPalBend.x) * uPalBend.y;
      // As in spiroNeon().
      vec3 s = abs(1.0 - 2.0 * fract(uPalOffset + h * uPalCurve.x));
      vec3 q = sqrt(s);
      return tonePalette(s * q * (0.77384 + q * (4.12085 + q * (-8.93432 + q * (14.26522 + q * (-14.08078 + q * 4.85521))))) * uPalCurve.y);
    }

    // studio() for light that is split in colors: red comes from one direction, green and blue from two others.
    // x holds the x of all three directions, and so on. Keep it the same as studio().
    vec3 splitStudio(vec3 x, vec3 y, vec3 z) {
      vec3 window = smoothstep(0.42, 0.34, abs(x + 0.45)) * smoothstep(0.38, 0.30, abs(y - 0.55));
      window *= 0.72 + 0.28 * smoothstep(0.02, 0.035, abs(x + 0.45));
      vec3 strip = smoothstep(0.10, 0.05, abs(x - 0.72 + y * 0.2)) * smoothstep(0.85, 0.5, abs(y));
      vec3 behind = smoothstep(-0.2, 1.0, z);
      vec3 a = splitPalette(0.12 + y * 0.18 + uTime * 0.02);
      vec3 b = splitPalette(0.58 + x * 0.15 + uTime * 0.02);
      vec3 lamps = smoothstep(0.70, 0.95, sin(x * 24.0 + 1.0) * sin(y * 24.0 + 0.6)) * smoothstep(-0.35, 0.1, y);
      return window * 1.3 + lamps * 0.55 + mix(vec3(1.0), a, 0.4) * strip * 1.2
        + b * 0.32 * smoothstep(0.1, -0.9, y) + a * 0.20 * smoothstep(0.0, 1.0, y)
        + b * 0.16 * behind;
    }

    vec3 inkOf(int gem, vec3 p, vec2 screen) {
      float own = fract(float(gem) * 0.381966);
      vec3 ink = namedPalette(colorLook(own, screen, uTime * 0.05, own * 0.55 + p.z * 0.12 + uTime * 0.02), uPalette);
      return ink / (1.0 + 0.3 * ink);
    }

    vec3 plainStone(vec3 ink, vec3 nw, vec3 mirrored) {
      float light = clamp(dot(nw, normalize(vec3(-0.5, 0.75, -0.55))), 0.0, 1.0);
      return ink * (0.10 + 0.75 * light) + mirrored * 0.10 * surfShine;
    }

    void main() {
      surfStart();
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float pixel = fwidth(p.y);
      vec3 ro = vec3(0.0, 0.0, -4.0);
      vec3 rd = normalize(vec3(p * 0.60, 1.0));

      vec3 halo = namedPalette(0.55 + uTime * 0.02, uPalette);
      float r2 = dot(p, p);
      vec3 back = halo * (0.05 * exp(-r2 * 1.6) + 0.11 * uGlow * exp(-r2 * 3.5)) + vec3(0.006, 0.007, 0.012);

      float tA, outA;
      ivec2 slabs;
      int hit = nearest(ro, rd, -1, tA, outA, slabs);

      vec3 col = back;
      float solidity = 0.0; // where there is a stone, for use as a layer
      if (hit >= 0) {
        for (int k = 0; k < PAIRS; k++) gReach[k] = uXReach[hit * PAIRS + k];
        mat3 f = frameOf(hit);
        vec3 d = rd * f;
        vec3 q = (ro + rd * tA - uXCenter[hit].xyz) * f;
        float px = pixel * 0.60 * tA;
        vec3 nA = -outOf(slabs.x, d), nLeave = outOf(slabs.y, d);
        // Exactly how much of this pixel the crystal covers, from how fast it gets thinner here.
        vec3 g = nA / dot(nA, d) - nLeave / dot(nLeave, d);
        g -= d * dot(g, d);
        float cover = clamp((outA - tA) / max(length(g) * px, 1e-6), 0.0, 1.0);
        if (cover < 1.0) {
          // A soft edge: the crystal behind it shows through, so only here does anyone need to look for it.
          float tB, outB;
          ivec2 slabsB;
          int next = nearest(ro, rd, hit, tB, outB, slabsB);
          if (next >= 0) {
            mat3 fB = frameOf(next);
            vec3 qB = (ro + rd * tB - uXCenter[next].xyz) * fB;
            vec3 nB = fB * -outOf(slabsB.x, rd * fB);
            col = plainStone(inkOf(next, qB, p), nB, studio(reflect(rd, nB)));
            solidity = 1.0;
          }
        }

        vec3 n = nA;
        float facing = clamp(-dot(n, d), 0.0, 1.0);
        if (uGemLines > 0.001) {
          // Steps run around the crystal, denser in some places than in others.
          float at = q.z * 26.0 + 2.2 * sin(q.z * 7.0 + float(hit));
          float wide = fwidth(at);
          n = normalize(n + vec3(0.0, 0.0, 1.0) * uGemLines * 0.22 * sin(at * 6.2831853) * (1.0 - smoothstep(0.2, 0.5, wide)) * (1.0 - abs(nA.z)));
        }
        if (uSurfTexture > 0.5) n = surfBump3(n, q * 11.0 + float(hit) * 3.7, px * 11.0);
        vec3 nw = f * n;
        vec3 ink = inkOf(hit, q, p);
        float fres = 0.05 + 0.95 * pow(1.0 - clamp(-dot(n, d), 0.0, 1.0), 5.0);

        // Solid look.
        vec3 mirrored = studio(reflect(rd, nw));
        vec3 solid = plainStone(ink, nw, mirrored) * 1.15;

        // Clear look: bend into the stone, bounce around inside, and collect what comes in.
        vec3 inside = vec3(0.0);
        if (uClear > 0.001) {
          vec3 pos = q;
          vec3 dir = refract(d, n, 0.65);
          vec3 keep = vec3(1.0);
          vec3 soak = (1.05 - clamp(ink, 0.0, 1.0)) * mix(5.0, 1.5, uClear);
          vec3 root = (uXRoot - uXCenter[hit].xyz) * f;
          for (int b = 0; b < 4; b++) {
            vec3 m;
            float t, veil;
            bool ghosts = uGemLayers > 0.001 && b == 0;
            if (ghosts) t = leaveGhosts(hit, pos, dir, m, veil);
            else t = leave(hit, pos, dir, m);
            vec3 end = pos + dir * t;
            if (ghosts) {
              inside += keep * mix(ink, vec3(1.0), 0.5) * veil * uGemLayers * 0.42;
              keep *= 1.0 - 0.18 * min(veil, 1.0) * uGemLayers;
            }
            // Light from the root of the cluster, and a little haze inside.
            vec3 half1 = pos + dir * t * 0.5 - root;
            inside += keep * ink * min(t, 0.8) * (0.25 + uGlow * 1.5 * exp(-dot(half1, half1) * 5.0));
            keep *= exp(-soak * t);
            vec3 away = refract(dir, -m, 1.54);
            float mirror = 1.0;
            if (dot(away, away) > 0.01) {
              mirror = 0.06 + 0.94 * pow(1.0 - clamp(dot(dir, m), 0.0, 1.0), 4.0);
              vec3 outw = f * away;
              vec3 seen;
              if (uGemFire > 0.001) {
                vec3 split = f * m * 0.16 * uGemFire;
                vec3 red = normalize(outw - split), blue = normalize(outw + split);
                seen = splitStudio(vec3(red.x, outw.x, blue.x), vec3(red.y, outw.y, blue.y), vec3(red.z, outw.z, blue.z));
                float hue = dot(outw, vec3(3.1, 4.3, 2.0));
                seen += (0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)))) * uGemFire * 0.35 * smoothstep(0.2, 0.9, dot(dir, m));
              } else {
                seen = studio(outw);
              }
              inside += keep * seen * (1.0 - mirror);
            }
            keep *= mirror;
            if (max(keep.r, max(keep.g, keep.b)) < 0.03) break;
            pos = end;
            dir = reflect(dir, -m);
          }
        }
        // A matte stone lets less light through, like glass that was sanded.
        vec3 stone = mix(solid, inside, uClear * (0.45 + 0.55 * surfShine)) + mirrored * mix(0.12, 1.0, fres) * surfShine;
        stone = surfPaint(stone);

        // Edges catch the light.
        float edge = toEdge(hit, q, nA);
        float line = 1.0 - smoothstep(0.004, 0.004 + px * 1.6, edge);
        stone += (ink * 0.5 + 0.5) * line * (0.22 + 0.3 * uGlow) * (0.3 + 0.7 * surfShine) * min(1.0, 0.008 / px);
        stone *= mix(0.55, 1.0, smoothstep(5.1, 3.4, tA));
        col = mix(col, stone, cover);
        solidity = max(solidity, cover);
      }

      col = col / (1.0 + 0.3 * col); // the brightest glints keep some color
      col += col * uBloom * 0.2;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(max(col, 0.0), solidity);
    }
  `,
};
