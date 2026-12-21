import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { center, pct } from '../../uniformSpecs.js';

export default {
  id: 'chamber',
  label: 'Chamber',
  uniforms: {
    uChamberBeams: {
      ...pct(0, 0, 1), label: 'Light beams',
      help: 'Shafts of light falling from the ceiling through the hazy air. 0 = no beams.',
    },
    uChamberLamp: {
      ...pct(0, 0, 1), label: 'Floating lamp',
      help: 'Shows the glowing lamp that lights the room as it drifts. 0 = the lamp stays hidden.',
    },
    uChamberFloor: {
      ...pct(0, 0, 1), label: 'Floor shine',
      help: 'Makes the floor shiny like polished stone so the room reflects in it. 0 = dull floor.',
    },
    uChamberTiles: {
      ...pct(0, 0, 1), label: 'Tiles',
      help: 'Lays checkered tiles over the floor, walls and ceiling. 0 = smooth surfaces.',
    },
    uChamberNeon: {
      ...pct(0, 0, 1), label: 'Neon strips',
      help: 'Glowing light strips running along the walls and pillars. 0 = off.',
    },
    uChamberColumnGap: {
      ...center(50, 1.2, 3.6), label: 'Pillar spacing',
      help: 'How far apart the pillars stand. Middle is normal; lower packs them close, higher spreads them out.',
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
    uniform float uDetail;
    uniform float uSpin;
    uniform float uGlow;
    uniform float uFog;
    uniform float uWarp;
    uniform float uForm;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uChamberBeams;
    uniform float uChamberLamp;
    uniform float uChamberFloor;
    uniform float uChamberTiles;
    uniform float uChamberNeon;
    uniform float uChamberColumnGap;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }

    float sdCappedCylinder(vec3 p, float h, float r) {
      vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
      return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
    }

    float sdTorus(vec3 p, vec2 t) {
      vec2 q = vec2(length(p.xz) - t.x, p.y);
      return length(q) - t.y;
    }

    float sdOcta(vec3 p, float s) {
      p = abs(p);
      return (p.x + p.y + p.z - s) * 0.57735027;
    }

    float mapScene(vec3 p) {
      float form = floor(uForm + 0.5);
      p.y += sin(p.z * 2.0 + uTime * 0.3) * uWarp * 0.08;
      float shell;
      if (form < 0.5) {
        shell = -sdBox(p, vec3(1.6 + uWarp * 0.35, 1.15, 2.4));
      } else if (form < 1.5) {
        shell = -sdCappedCylinder(p.xzy, 2.6, 1.15 + uWarp * 0.25);
      } else if (form < 2.5) {
        shell = -sdBox(p, vec3(2.2, 1.6, 2.2));
        shell = max(shell, length(p - vec3(0.0, 0.35, 0.0)) - (1.55 + uWarp * 0.2));
      } else if (form < 3.5) {
        shell = -sdTorus(p, vec2(1.35 + uWarp * 0.2, 0.55 + uDetail * 0.15));
      } else if (form < 4.5) {
        shell = -sdOcta(p, 1.7 + uWarp * 0.25);
      } else {
        vec3 q = p;
        q.z = mod(q.z + 0.8, 1.6) - 0.8;
        float slab = sdBox(q, vec3(1.5, 0.08 + uDetail * 0.05, 0.55));
        shell = min(-sdBox(p, vec3(1.7, 1.4, 2.8)), slab);
      }
      vec3 column = p;
      column.x = abs(column.x) - 0.85;
      float gap = max(uChamberColumnGap, 0.5);
      column.z = mod(column.z + gap * 0.5, gap) - gap * 0.5;
      float pillars = length(column.xz) - (0.12 + uDetail * 0.08);
      float doorway = sdBox(p - vec3(0.0, -0.15, 2.2), vec3(0.42, 0.7, 0.08));
      if (form > 0.5 && form < 4.5) doorway = 4.0;
      return min(shell, min(pillars, doorway));
    }

    vec3 normalAt(vec3 p) {
      float e = 0.004;
      vec2 h = vec2(e, 0.0);
      return normalize(vec3(
        mapScene(p + h.xyy) - mapScene(p - h.xyy),
        mapScene(p + h.yxy) - mapScene(p - h.yxy),
        mapScene(p + h.yyx) - mapScene(p - h.yyx)
      ));
    }

    float tileLine(float x) {
      return smoothstep(0.05, 0.0, abs(fract(x + 0.5) - 0.5));
    }

    // Surface colour at a hit point (shared by the main view and the floor reflection).
    vec3 shadeHit(vec3 p, vec3 n, vec3 rd, float t, vec3 lamp) {
      float light = clamp(dot(n, normalize(lamp - p)), 0.0, 1.0);
      float fog = exp(-t * (0.1 + uFog * 0.32));
      float hue = colorLook(p.y, p.xz, uTime * 0.08, 0.1 + p.y * 0.2 + floor(p.x * 2.0) * 0.08);
      vec3 ink = namedPalette(hue, uPalette);
      vec3 col = ink * (0.08 + light * 0.95) * fog;
      col += ink * pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.0) * (uBloom + uGlow) * 0.28;
      if (uChamberTiles > 0.001) {
        vec3 an = abs(n);
        vec2 c = an.y > max(an.x, an.z) ? p.xz : (an.x > an.z ? p.zy : p.xy);
        c *= 2.5;
        float checker = mod(floor(c.x) + floor(c.y), 2.0);
        float grout = max(tileLine(c.x), tileLine(c.y));
        vec3 tiled = col * (0.55 + 0.9 * checker) * (1.0 - grout * 0.85);
        col = mix(col, tiled, uChamberTiles);
      }
      if (uChamberNeon > 0.001) {
        float dn = min(abs(p.y - 0.8), abs(p.y + 0.85));
        float strip = exp(-dn * 45.0) + exp(-dn * 9.0) * 0.25;
        vec3 neonInk = mix(namedPalette(hue + 0.5 + uTime * 0.03, uPalette), vec3(1.0), 0.25);
        col += neonInk * strip * uChamberNeon * 1.6 * (0.3 + 0.7 * fog);
      }
      return col;
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      float yaw = uPanX;
      float pitch = clamp(uPanY, -1.1, 1.1);
      vec3 rd = normalize(vec3(uv * (0.9 / max(uZoom, 0.45)), 1.0));
      rd.yz = rot(pitch) * rd.yz;
      rd.xz = rot(yaw) * rd.xz;
      vec3 ro = vec3(0.0, 0.05 * sin(uTime * 0.4), -0.4);
      ro.xz = rot(uTime * 0.05 * uSpin) * ro.xz;
      float t = 0.0;
      float hit = 0.0;
      for (int i = 0; i < 56; i++) {
        vec3 p = ro + rd * t;
        float d = mapScene(p);
        if (d < 0.004) { hit = 1.0; break; }
        t += max(d, 0.015);
        if (t > 12.0) break;
      }
      vec3 col = vec3(0.01, 0.012, 0.018);
      vec3 lamp = vec3(0.0, 0.7, 0.2 + sin(uTime * (0.3 + uSpeed * 0.2)));
      if (uChamberLamp > 0.001) {
        // A visible lamp floats in front of the camera and becomes the room's light.
        vec3 shown = vec3(0.45 * sin(uTime * 0.37), 0.3 + 0.12 * sin(uTime * 0.9), 1.1 + 0.5 * sin(uTime * (0.3 + uSpeed * 0.2)));
        lamp = mix(lamp, shown, min(uChamberLamp * 4.0, 1.0));
      }
      if (hit > 0.5) {
        vec3 p = ro + rd * t;
        vec3 n = normalAt(p);
        col = shadeHit(p, n, rd, t, lamp);
        if (uChamberLamp > 0.001) {
          float dl = length(lamp - p);
          col += namedPalette(uTime * 0.05 + 0.3, uPalette) * exp(-dl * 2.2) * uChamberLamp * 0.9;
        }

        // Polished floor: one extra short march along the mirrored ray, only when switched on.
        if (uChamberFloor > 0.001 && n.y > 0.7) {
          vec3 rr = reflect(rd, n);
          vec3 ro2 = p + n * 0.02;
          float t2 = 0.0;
          float hit2 = 0.0;
          for (int i = 0; i < 32; i++) {
            float d2 = mapScene(ro2 + rr * t2);
            if (d2 < 0.006) { hit2 = 1.0; break; }
            t2 += max(d2, 0.02);
            if (t2 > 8.0) break;
          }
          vec3 refl = vec3(0.01, 0.012, 0.018);
          if (hit2 > 0.5) {
            vec3 p2 = ro2 + rr * t2;
            refl = shadeHit(p2, normalAt(p2), rr, t + t2, lamp);
          }
          float fres = 0.65 + 0.35 * pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
          col = mix(col, refl * 1.25, uChamberFloor * fres);
        }
      }

      if (uChamberLamp > 0.001) {
        float tc = dot(lamp - ro, rd);
        if (tc > 0.0 && (hit < 0.5 || tc < t)) {
          float dl = length(ro + rd * tc - lamp);
          vec3 lampInk = mix(namedPalette(uTime * 0.05 + 0.3, uPalette), vec3(1.0), 0.5);
          col += lampInk * (smoothstep(0.07, 0.03, dl) * 1.5 + exp(-dl * 9.0) * 0.8) * uChamberLamp;
        }
      }

      if (uChamberBeams > 0.001) {
        // Vertical shafts of light midway between the pillar pairs, worked out in closed form.
        float gap = max(uChamberColumnGap, 0.5);
        float tEnd = hit > 0.5 ? t : 12.0;
        vec2 dxz = rd.xz;
        float dd = max(dot(dxz, dxz), 1e-4);
        vec3 beamInk = mix(namedPalette(uTime * 0.03 + 0.15, uPalette), vec3(1.0), 0.4);
        float shafts = 0.0;
        for (int k = -2; k < 3; k++) {
          vec2 c = vec2(0.0, (float(k) + 0.5) * gap);
          float tc = clamp(dot(c - ro.xz, dxz) / dd, 0.0, tEnd);
          vec2 q = ro.xz + dxz * tc - c;
          float y = ro.y + rd.y * tc;
          float wid = 0.16 + 0.08 * (1.15 - y);
          float beam = exp(-dot(q, q) / (wid * wid)) * smoothstep(-1.3, 1.1, y);
          shafts += beam * (0.75 + 0.25 * sin(uTime * 0.7 + float(k) * 1.7)) * exp(-tc * 0.15);
        }
        col += beamInk * shafts * uChamberBeams * 0.9;
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
