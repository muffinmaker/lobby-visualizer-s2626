import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, choice, count, pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

export default {
  id: 'orb',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Orb',
  uniforms: {
    uOrbRings: {
      ...pct(0, 0, 1), label: 'Planet rings',
      help: 'A ring around the orb like Saturn. 0 = no ring.',
    },
    uOrbMoons: {
      ...count(0, 0, 4), label: 'Moons',
      help: 'Small moons that circle the orb. 0 = none.',
    },
    uOrbPattern: {
      ...choice(0, 'Surface pattern', ['Plain', 'Stripes', 'Spots', 'Checks', 'Lava']),
      help: 'Paints a pattern on the orb that turns with it. Plain is the normal look.',
    },
    uOrbHalo: {
      ...pct(0, 0, 1), label: 'Halo',
      help: 'A soft glow in the air around the orb. 0 = no halo.',
    },
    uOrbSparkles: {
      ...pct(0, 0, 1), label: 'Sparkles',
      help: 'Twinkling stars in the space around the orb. 0 = empty background.',
    },
    uOrbPulse: {
      ...pct(0, 0, 1), label: 'Pulse',
      help: 'Makes the orb swell and glow like a heartbeat. 0 = steady size.',
    },
    // Dragging with the mouse moves the two Turn sliders; a one-finger swipe moves the two
    // Keep turning sliders (see src/turning.js).
    uOrbTurnX: {
      ...center(50, -3.1416, 3.1416), label: 'Turn left / right',
      help: 'Turns the orb around, like a globe. Drag the picture with the mouse to do the same. 50 is the front.',
    },
    uOrbTurnY: {
      ...center(50, -3.1416, 3.1416), label: 'Turn up / down',
      help: 'Rolls the orb toward you or away. Drag the picture with the mouse to do the same. 50 is the front.',
    },
    uOrbSpinX: {
      ...center(50, -2, 2), label: 'Keep turning sideways',
      help: 'Keeps the orb turning left or right. 50 is still, further from 50 is faster. On a phone, swipe sideways with one finger.',
    },
    uOrbSpinY: {
      ...center(50, -2, 2), label: 'Keep turning up / down',
      help: 'Keeps the orb rolling up or down. 50 is still, further from 50 is faster. On a phone, swipe up or down with one finger.',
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
    uniform float uSpeed;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uSpin;
    uniform float uDetail;
    uniform float uGlow;
    uniform float uWarp;
    uniform float uNoise;
    uniform float uPalette;
    uniform vec2 uResolution;
    uniform float uAspect;
    uniform float uOrbRings;
    uniform float uOrbMoons;
    uniform float uOrbPattern;
    uniform float uOrbHalo;
    uniform float uOrbSparkles;
    uniform float uOrbPulse;
    // "highp" keeps these two out of the compiled-out defaults (canFix in src/Visualizer.js):
    // they also hold how far the orb has turned by itself, so they move while the slider is at 50.
    uniform highp float uOrbTurnX;
    uniform highp float uOrbTurnY;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    const float TAU = 6.2831853;

    // The room as the turned orb sees it. Turning the eye once is much cheaper than turning
    // the orb at every step of the ray.
    vec3 turnedView(vec3 v) {
      float c = cos(uOrbTurnY), s = sin(uOrbTurnY);
      v = vec3(v.x, c * v.y + s * v.z, c * v.z - s * v.y);
      c = cos(uOrbTurnX);
      s = sin(uOrbTurnX);
      return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x);
    }

    // World point -> point on the turning orb.
    vec3 orbSpace(vec3 p) {
      p.xz = rot(uTime * (0.25 + uSpin) ) * p.xz;
      p.xy = rot(uTime * 0.17 * uSpin) * p.xy;
      return p;
    }

    // And back: a direction on the turning orb -> the room.
    vec3 fromOrbSpace(vec3 v) {
      v.xy = rot(-uTime * 0.17 * uSpin) * v.xy;
      v.xz = rot(-uTime * (0.25 + uSpin)) * v.xz;
      return v;
    }

    float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    float orbBeat() {
      return 0.5 + 0.5 * sin(uTime * 3.2);
    }

    float mapScene(vec3 p) {
      p = orbSpace(p);
      float grown = mix(0.14, 1.0, lifePart(0.0, 0.85)); // life cycle
      float radius = 0.72 * grown;
      if (uOrbPulse > 0.001) radius += uOrbPulse * (0.04 + 0.08 * orbBeat());
      float freq = 3.0 + uWarp * 6.0;
      float wobble = sin(p.x * freq + uTime + uLifeKind * 1.7) * sin(p.y * freq + uLifeKind * 2.9) * sin(p.z * freq + uLifeKind * 0.8);
      wobble += sin(p.x * 13.0 + p.z * 9.0) * uNoise * 0.35;
      return length(p) - radius - wobble * (0.04 + uDetail * 0.16) * grown;
    }

    vec3 normalAt(vec3 p) {
      float e = 0.0025;
      vec2 h = vec2(e, 0.0);
      return normalize(vec3(
        mapScene(p + h.xyy) - mapScene(p - h.xyy),
        mapScene(p + h.yxy) - mapScene(p - h.yxy),
        mapScene(p + h.yyx) - mapScene(p - h.yyx)
      ));
    }

    void main() {
      surfStart();
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      uv -= vec2(uPanX, uPanY) * 0.35;
      float zoom = max(uZoom * clamp(uAspect * 1.1, 0.5, 1.0), 0.18); // phones held upright: fit the width
      vec3 ro = vec3(0.0, 0.05, -2.4 / zoom);
      vec3 rd = normalize(vec3(uv, 1.15));
      vec3 lamp = normalize(vec3(0.4, 0.7, 0.5));
      ro = turnedView(ro);
      rd = turnedView(rd);
      lamp = turnedView(lamp);
      float t = 0.0;
      float hit = 0.0;
      for (int i = 0; i < 48; i++) {
        vec3 p = ro + rd * t;
        float d = mapScene(p);
        if (d < 0.002) { hit = 1.0; break; }
        t += d * 0.85;
        if (t > 8.0) break;
      }
      vec3 col = vec3(0.01, 0.012, 0.02);
      if (hit > 0.5) {
        vec3 p = ro + rd * t;
        vec3 n = normalAt(p);
        vec3 smoothN = n;
        if (uSurfTexture > 0.5) n = fromOrbSpace(surfBump3(orbSpace(n), orbSpace(p) * 9.0, surfPx * 7.8 * t));
        float light = clamp(dot(n, lamp), 0.0, 1.0);
        light = mix(0.12 + 0.68 * light, light, surfShine); // matte: light spreads over the shape
        // The light along the outline follows the shape, not every bump.
        float rim = pow(1.0 - clamp(dot(smoothN, -rd), 0.0, 1.0), 2.2);
        float hue = colorLook(smoothN.y, p.xy, uTime * 0.1, 0.15 + smoothN.y * 0.35 + uTime * 0.05);
        vec3 ink = namedPalette(hue, uPalette);
        col = ink * (0.18 + light * 0.9) + ink * rim * (0.25 + uGlow) * (0.12 + 0.88 * surfShine);
        col += namedPalette(hue + 0.2, uPalette) * uBloom * rim * (0.2 + uGlow * 0.45) * surfShine;

        float pat = floor(uOrbPattern + 0.5);
        if (pat > 0.5) {
          vec3 q = normalize(orbSpace(p));
          float m;
          if (pat < 1.5) m = smoothstep(-0.2, 0.2, sin(q.y * 22.0));
          else if (pat < 2.5) m = 1.0 - smoothstep(0.25, 0.45, length(fract(vec2(atan(q.z, q.x) / TAU * 10.0, q.y * 5.0)) - 0.5));
          else if (pat < 3.5) m = step(0.0, sin(atan(q.z, q.x) * 8.0) * sin(asin(clamp(q.y, -1.0, 1.0)) * 8.0));
          else m = pow(0.5 + 0.5 * sin(q.x * 9.0 + sin(q.y * 7.0 + uTime) * 2.0 + sin(q.z * 5.0 - uTime * 0.7)), 4.0);
          vec3 patInk = namedPalette(hue + 0.45, uPalette);
          if (pat > 3.5) col = col * 0.35 + patInk * m * 1.6 + vec3(1.0, 0.6, 0.2) * m * m * 0.4;
          else col = mix(col * 0.35, col * 1.1 + patInk * 0.35, m);
        }
        // Life cycle: a young world still glows from within, an old one goes dark in patches.
        if (uLifeOn > 0.5) {
          vec3 q = normalize(orbSpace(p));
          float hot = 1.0 - lifeBorn(0.25);
          float crack = pow(1.0 - abs(sin(q.x * 6.0 + sin(q.y * 5.0) * 1.7) * cos(q.z * 5.0 + sin(q.x * 4.0))), 5.0);
          col = mix(col, vec3(1.0, 0.45, 0.12) * (0.25 + 1.3 * crack), hot * 0.85);
          float patch1 = 0.5 + 0.5 * sin(q.x * 4.0 + sin(q.y * 6.0)) * cos(q.z * 5.0 + q.y * 3.0);
          col *= 1.0 - 0.75 * smoothstep(patch1, patch1 + 0.25, uLifeOld * 1.25);
        }
        col = surfPaint(col);
        if (uOrbPulse > 0.001) col *= 1.0 + uOrbPulse * orbBeat() * 0.6;
      }

      float solid = hit; // where there is an orb, ring or moon, for use as a layer
      // Things around the orb: halo, sparkles, ring and moons.
      if (uOrbHalo > 0.001 && hit < 0.5) {
        float tc = max(-dot(ro, rd), 0.0);
        float dm = length(ro + rd * tc);
        float halo = exp(-max(dm - 0.7 * mix(0.14, 1.0, lifePart(0.0, 0.85)), 0.0) * 4.5);
        col += namedPalette(uTime * 0.04 + 0.1, uPalette) * halo * uOrbHalo * 1.1;
      }
      if (uOrbSparkles > 0.001 && hit < 0.5) {
        vec2 g = uv * 24.0;
        vec2 cell = floor(g);
        float h = hash2(cell);
        if (h > 0.82) {
          vec2 off = vec2(hash2(cell + 7.1), hash2(cell + 3.7)) * 0.6 + 0.2;
          vec2 f = fract(g) - off;
          float d = length(f);
          float tw = 0.5 + 0.5 * sin(uTime * (2.0 + h * 4.0) + h * 40.0);
          float star = smoothstep(0.12, 0.0, d) + smoothstep(0.03, 0.0, min(abs(f.x), abs(f.y))) * smoothstep(0.4, 0.0, d) * 0.9;
          col += mix(namedPalette(h * 3.0, uPalette), vec3(1.0), 0.5) * star * tw * uOrbSparkles * 1.6;
        }
      }
      if (uOrbRings > 0.001) {
        vec3 N = normalize(vec3(0.0, 1.0, -0.38));
        float dn = dot(rd, N);
        if (abs(dn) > 0.0001) {
          float tr = -dot(ro, N) / dn;
          if (tr > 0.0 && (hit < 0.5 || tr < t)) {
            vec3 pr = ro + rd * tr;
            float rad = length(pr);
            float band = smoothstep(0.98, 1.01, rad) * smoothstep(1.6, 1.57, rad);
            float grooves = 0.55 + 0.45 * sin(rad * 55.0) * sin(rad * 13.0 + 1.0);
            vec3 ringInk = namedPalette(rad * 0.6 + uTime * 0.03, uPalette);
            // Life cycle: the ring gathers all the way round, and breaks up again.
            band *= smoothstep(0.0, 0.08, lifePart(0.65, 0.05) * 1.1 - fract(atan(pr.z, pr.x) / TAU + rad * 2.0));
            float a = band * (0.35 + 0.55 * grooves) * uOrbRings;
            col = mix(col, ringInk * (0.5 + grooves * 0.8), clamp(a, 0.0, 1.0));
            solid = max(solid, clamp(a, 0.0, 1.0));
          }
        }
      }
      if (uOrbMoons > 0.5) {
        float tBest = (hit > 0.5) ? t : 1e5;
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          if (fi >= uOrbMoons) break;
          float ang = uTime * (0.5 - fi * 0.08) + fi * TAU / max(uOrbMoons, 1.0);
          float orbitR = 1.15 + fi * 0.18;
          vec3 c = vec3(cos(ang) * orbitR, sin(ang * 0.7 + fi) * 0.25, sin(ang) * orbitR);
          float mr = (0.085 + 0.02 * mod(fi, 2.0)) * lifePart(0.45 + fi * 0.16, 0.5 - fi * 0.12);
          vec3 oc = ro - c;
          float bq = dot(oc, rd);
          float disc = bq * bq - (dot(oc, oc) - mr * mr);
          if (disc > 0.0) {
            float tm = -bq - sqrt(disc);
            if (tm > 0.0 && tm < tBest) {
              tBest = tm;
              solid = 1.0;
              vec3 mn = normalize(ro + rd * tm - c);
              float ml = clamp(dot(mn, lamp), 0.0, 1.0);
              vec3 moonInk = namedPalette(fi * 0.23 + 0.55, uPalette);
              col = moonInk * (0.15 + ml * 0.95) + moonInk * pow(1.0 - clamp(dot(mn, -rd), 0.0, 1.0), 2.0) * 0.5;
            }
          }
        }
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, solid);
    }
  `,
};
