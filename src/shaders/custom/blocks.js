import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { LIFE_GLSL } from '../../lifeCycle.js';
import { PLACE_TURNS } from '../../turning.js';

/**
 * Block Hall: a long hall whose floor, walls and ceiling are built of square blocks that slide in
 * and out. Each wall is a grid of heights, so the ray steps from block to block (exact and quick)
 * instead of feeling its way forward in small steps.
 */
export default {
  id: 'blocks',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  label: 'Block Hall',
  uniforms: {
    ...PLACE_TURNS,
    uBlocksGloss: {
      ...pct(0, 0, 1), label: 'Polished blocks',
      help: 'Makes the blocks shiny like polished stone, so they reflect the other side of the hall. 0 = matte.',
    },
    uBlocksEdges: {
      ...pct(0, 0, 1), label: 'Neon edges',
      help: 'Draws a glowing line around every block. 0 = off.',
    },
    uBlocksLit: {
      ...pct(0, 0, 1), label: 'Lit blocks',
      help: 'Some blocks become lamps that slowly fade on and off. Higher lights more of them. 0 = none.',
    },
    uBlocksChase: {
      ...pct(0, 0, 1), label: 'Running light',
      help: 'Bands of light travel down the hall over the blocks. 0 = off.',
    },
    uBlocksUneven: {
      ...pct(0, 0, 1), label: 'Mixed colors',
      help: 'Gives every block its own color from the palette. 0 = colors follow the movement.',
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
    uniform float uBlockMove;
    uniform float uBlockSize;
    uniform float uBlockPush;
    uniform float uHallWidth;
    uniform float uSpin;
    uniform float uGlow;
    uniform float uFog;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uBlocksGloss;
    uniform float uBlocksEdges;
    uniform float uBlocksLit;
    uniform float uBlocksChase;
    uniform float uBlocksUneven;
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    const float FAR = 26.0;
    const float HIGH = 1.15; // half the height of the hall

    struct Hit {
      float t;
      float face;  // 0 right, 1 left, 2 ceiling, 3 floor
      float side;  // 0 = front of a block, 1 or 2 = one of its sides
      vec2 id;
      float h;     // how far this block sticks out
      float over;  // how far the hit point is above the wall
      vec2 at;     // where on the wall
    };

    float gSize;
    float gPush;

    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    float hash(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    // 0 = flush with the wall, 1 = pushed all the way out.
    float liftFull(vec2 id, float face) {
      vec2 p = id * gSize;
      float f = 0.6 + uComplexity * 0.75;
      float now = uTime * 13.0 + uLifeKind * 5.0;
      float mode = floor(uBlockMove + 0.5);
      if (mode < 0.5) {
        // Swell: two soft waves crossing
        return 0.5 + 0.25 * sin(p.y * 1.7 * f + p.x * 1.1 * f - now + face) + 0.25 * sin(p.x * 2.6 * f - p.y * 0.8 * f + now * 0.7 + face * 2.0);
      }
      float r = hash(vec3(id, face + 7.0));
      if (mode < 1.5) return 0.5 + 0.5 * sin(now * (0.5 + r * 0.7) + r * 40.0);               // Pistons
      if (mode < 2.5) {                                                                        // Rings
        vec2 q = vec2(p.x, mod(p.y + 4.0, 8.0) - 4.0);
        return 0.5 + 0.5 * sin(length(q) * 3.2 * f - now * 1.3);
      }
      if (mode < 3.5) {                                                                        // Stairs
        return fract((id.x * sign(face - 1.5) + id.y) / max(3.0, floor(10.0 / f)) + now * 0.03) * (0.8 + 0.2 * sin(now * 0.6 + face));
      }
      // City: tall and low towers that slowly swap
      float next = hash(vec3(id, face + 19.0));
      float k = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(now * 0.35 + r * 6.283));
      return mix(r * r, next * next, k);
    }

    float lift(vec2 id, float face) {
      float part = 1.0;
      if (uLifeOn > 0.5) {
        // Life cycle: the blocks wake up one by one, and sink back into the wall.
        float own = hash(vec3(id, face + 31.0));
        part = lifePart(own, fract(own * 7.7));
        if (part <= 0.0) return 0.0;
      }
      return part * liftFull(id, face);
    }

    // o and d are turned so that x points straight at this wall, y runs across it, z along the hall.
    void traceWall(vec3 o, vec3 d, float wall, float face, inout Hit hit) {
      if (d.x < 1e-4) return;
      float t = max((wall - gPush - 0.002 - o.x) / d.x, 0.0);
      float base = (wall - o.x) / d.x;
      if (t >= hit.t) return;
      vec2 dir = d.yz + vec2(lessThan(abs(d.yz), vec2(1e-5))) * 1e-5;
      vec2 id = floor((o.yz + dir * t) / gSize);
      vec2 stp = sign(dir);
      vec2 gap = gSize / abs(dir);
      vec2 next = ((id + max(stp, 0.0)) * gSize - o.yz) / dir;
      float side = 0.0;
      for (int i = 0; i < 44; i++) {
        float h = (0.02 + 0.98 * clamp(lift(id, face), 0.0, 1.0)) * gPush + 0.002;
        float top = (wall - h - o.x) / d.x;
        float leave = min(next.x, next.y);
        if (t >= top && side > 0.5) {
          if (t < hit.t) hit = Hit(t, face, side, id, h, wall - o.x - d.x * t, o.yz + d.yz * t);
          return;
        }
        top = max(top, t);
        if (top <= leave) {
          if (top < hit.t) hit = Hit(top, face, 0.0, id, h, h, o.yz + d.yz * top);
          return;
        }
        t = leave;
        if (t >= hit.t || t >= base) return;
        if (next.x < next.y) { next.x += gap.x; id.x += stp.x; side = 1.0; }
        else { next.y += gap.y; id.y += stp.y; side = 2.0; }
      }
    }

    Hit trace(vec3 ro, vec3 rd) {
      Hit hit = Hit(FAR, -1.0, 0.0, vec2(0.0), 0.0, 0.0, vec2(0.0));
      // The side walls sit half a block further along, so no two blocks share the same edge (that flickers).
      vec3 shifted = vec3(0.0, 0.0, gSize * 0.5);
      if (rd.x > 0.0) traceWall(ro + shifted, rd, uHallWidth, 0.0, hit);
      else traceWall(vec3(-ro.x, ro.yz) + shifted, vec3(-rd.x, rd.yz), uHallWidth, 1.0, hit);
      if (rd.y > 0.0) traceWall(ro.yxz, rd.yxz, HIGH, 2.0, hit);
      else traceWall(vec3(-ro.y, ro.xz), vec3(-rd.y, rd.xz), HIGH, 3.0, hit);
      return hit;
    }

    vec3 normalOf(Hit h, vec3 rd) {
      if (h.side > 1.5) return vec3(0.0, 0.0, -sign(rd.z));
      bool walls = h.face < 1.5;
      if (h.side > 0.5) return walls ? vec3(0.0, -sign(rd.y), 0.0) : vec3(-sign(rd.x), 0.0, 0.0);
      float s = (h.face < 0.5 || (h.face > 1.5 && h.face < 2.5)) ? -1.0 : 1.0;
      return walls ? vec3(s, 0.0, 0.0) : vec3(0.0, s, 0.0);
    }

    // Which way the surface of a block faces, with the bumps of its material. Each block has its own piece
    // of it, that moves in and out with the block.
    vec3 bumped(Hit h, vec3 p, vec3 rd, vec3 n, float gone) {
      Hit front = h;
      front.side = 0.0;
      vec3 q = p - normalOf(front, rd) * h.h;
      float own = hash(vec3(h.id, h.face + 5.0));
      return surfBump3(n, q * 8.0 + own * 40.0, surfPx * 9.6 * (h.t + gone) / max(uZoom, 0.3));
    }

    vec3 farLight(vec3 rd) {
      vec3 ink = namedPalette(0.55 + uTime * 0.3, uPalette);
      return ink * (0.1 + 0.25 * uGlow) * smoothstep(0.75, 1.0, abs(rd.z));
    }

    vec3 shade(Hit h, vec3 ro, vec3 rd, vec3 n, float gone) {
      vec3 p = ro + rd * h.t;
      if (uSurfTexture > 0.5) n = bumped(h, p, rd, n, gone);
      float fog = exp(-(h.t + gone) * (0.03 + uFog * 0.3));
      float own = hash(vec3(h.id, h.face + 3.0));
      float out01 = h.h / max(gPush, 0.001);
      vec2 mid = (h.id + 0.5) * gSize;
      float hue = colorLook(mid.y * 0.12, mid, uTime * 0.6, 0.12 + out01 * 0.38 + h.face * 0.06 + uTime * 0.25);
      hue = mix(hue, own * 1.2 + uTime * 0.25, uBlocksUneven);
      vec3 ink = namedPalette(hue, uPalette);
      if (uLifeOn > 0.5) {
        float mine = hash(vec3(h.id, h.face + 31.0));
        ink *= mix(0.22, 1.0, lifePart(mine, fract(mine * 7.7)));
      }
      vec3 seamInk = namedPalette(hue + 0.42, uPalette);

      // Every block leans a hair its own way, so the light catches each one differently.
      vec3 lean = normalize(n + 0.22 * (vec3(own, fract(own * 7.3), fract(own * 13.7)) - 0.5));
      vec3 lamp = vec3(0.35 * sin(uTime * 5.0), 0.25 * cos(uTime * 4.0), ro.z + 3.5 + 2.2 * sin(uTime * 3.1));
      vec3 l = lamp - p;
      float ld = length(l);
      l /= ld;
      float lit = clamp(dot(lean, l), 0.0, 1.0) / (0.6 + 0.16 * ld * ld);
      float spec = pow(clamp(dot(reflect(rd, lean), l), 0.0, 1.0), 26.0) / (0.5 + 0.12 * ld);

      vec3 col = ink * (0.07 + 0.75 * lit + 0.16 * out01) + mix(ink, vec3(1.0), 0.5) * spec * (0.5 + 0.8 * uBlocksGloss) * surfShine;
      col = surfPaint(col);
      // Light leaks out from between the blocks, strongest deep down by the wall.
      float deep = exp(-h.over * 7.0);
      col += seamInk * deep * (uGlow * 0.75 + uBloom * 0.12) * (h.side > 0.5 ? 1.0 : 0.55);
      col *= h.side > 0.5 ? 0.8 : 1.0;

      vec2 f = abs(fract(h.at / gSize) - 0.5);
      float px = 0.0016 * (h.t + gone) / gSize;
      float edge = 0.5 - max(f.x, f.y);
      if (h.side > 0.5) edge = min((h.h - h.over) / gSize, 0.5 - (h.side > 1.5 ? f.x : f.y));
      col *= 0.45 + 0.55 * smoothstep(0.0, 0.03 + px, edge);
      if (uBlocksLit > 0.001 && h.side < 0.5) {
        float turn = 0.5 + 0.5 * sin(uTime * 7.0 + own * 60.0);
        float on = smoothstep(1.0 - uBlocksLit * 0.6, 1.02 - uBlocksLit * 0.5, fract(own * 31.7)) * turn;
        col += mix(ink, vec3(1.0), 0.35) * on * (0.5 + 0.6 * smoothstep(0.02, 0.3, edge));
      }
      if (uBlocksEdges > 0.001) {
        float line = smoothstep(0.035 + px * 1.5, 0.01, edge) / (1.0 + px * 10.0);
        col += mix(seamInk, vec3(1.0), 0.25) * uBlocksEdges * (line * 1.2 + exp(-edge * 14.0) * 0.18);
      }
      if (uBlocksChase > 0.001) {
        float band = 0.5 + 0.5 * cos((mid.y - uTime * 26.0) * 0.9);
        col += seamInk * pow(band, 6.0) * uBlocksChase * 1.3;
      }
      return mix(farLight(rd), col, fog);
    }

    void main() {
      surfStart();
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
      vec3 rd = normalize(vec3(uv * (1.2 / max(uZoom, 0.3)), 1.0));
      rd.yz = rot(clamp(uPanY, -1.3, 1.3)) * rd.yz;
      rd.xz = rot(uPanX + uSpin * 0.25 * sin(uTime * 1.7)) * rd.xz;
      rd.xy = rot(uSpin * 0.18 * sin(uTime * 1.1)) * rd.xy;
      gSize = clamp(uBlockSize * pow(max(uScale, 0.05) / 1.0678, 0.35), 0.13, 1.3);
      gPush = uBlockPush * min(uHallWidth, HIGH);
      vec3 ro = vec3(0.12 * sin(uTime * 2.0), 0.08 * sin(uTime * 2.6), 14.0 * uSpin * sin(uTime * 0.5));

      Hit hit = trace(ro, rd);
      vec3 col = farLight(rd);
      if (hit.face > -0.5) {
        vec3 n = normalOf(hit, rd);
        col = shade(hit, ro, rd, n, 0.0);
        if (uBlocksGloss * surfShine > 0.001) {
          float own = hash(vec3(hit.id, hit.face + 3.0));
          vec3 face = n;
          if (uSurfTexture > 0.5) face = bumped(hit, ro + rd * hit.t, rd, n, 0.0);
          vec3 lean = normalize(face + 0.05 * (vec3(own, fract(own * 7.3), fract(own * 13.7)) - 0.5));
          vec3 rr = reflect(rd, lean);
          vec3 p = ro + rd * hit.t + n * 0.003;
          Hit second = trace(p, rr);
          vec3 refl = second.face > -0.5 ? shade(second, p, rr, normalOf(second, rr), hit.t) : farLight(rr);
          float fres = 0.3 + 0.7 * pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
          col = mix(col, col * 0.45 + refl, uBlocksGloss * surfShine * fres * exp(-hit.t * 0.05));
        }
      }
      col = col / (1.0 + 0.15 * max(col.r, max(col.g, col.b)));
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
