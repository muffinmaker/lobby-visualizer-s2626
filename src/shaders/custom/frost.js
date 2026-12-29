import { SURFACE_GLSL } from '../../surface.js';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';

// Crystal 2D: ice that really freezes, cell by cell, on a small grid (FrostSim in
// src/crystalSims.js). This pass only lights and colors what has grown.
export default {
  id: 'frost',
  surface: true, // draws Surface & Texture itself, see src/surface.js
  ownAlpha: true,
  label: 'Crystal 2D',
  simulation: 'frost',
  fed: ['uIceNow', 'uIceShown'],
  uniforms: {
    uFrostRings: {
      ...pct(0, 0, 1), label: 'Growth rings',
      help: 'Draws a line for every moment of growth, like the rings in a tree. 0 = off.',
    },
    uFrostClear: {
      ...pct(0, 0, 1), label: 'Clear ice',
      help: 'Makes the ice see-through, so it bends the light behind it. 0 = colored ice.',
    },
    uFrostTips: {
      ...pct(0, 0, 1), label: 'Glowing tips',
      help: 'Lights up the ice that has just frozen, so you see where the crystal is growing. 0 = off.',
    },
    uFrostHeat: {
      ...pct(0, 0, 1), label: 'Heat map',
      help: 'Shows the heat that flows out of the freezing water as colored bands. 0 = off.',
    },
    uFrostSparkle: {
      ...pct(0, 0, 1), label: 'Sparkle',
      help: 'Small glints twinkle on the ice, like snow in the sun. 0 = none.',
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
    precision highp sampler2D;
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uIceRelief;
    uniform float uGlow;
    uniform float uFrostRings;
    uniform float uFrostClear;
    uniform float uFrostTips;
    uniform float uFrostHeat;
    uniform float uFrostSparkle;
    uniform sampler2D uState; // R ice, G heat, B crystal number, A when it froze
    uniform vec2 uStateTexel;
    uniform float uIceNow;   // the clock of the growing crystal
    uniform float uIceShown; // while melting: only ice older than this is left
    ${SURFACE_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    // Smooth (cubic) reading of the grid in four looks, so its cells never show on a big screen.
    vec4 soft(vec2 uv) {
      vec2 at = uv / uStateTexel - 0.5;
      vec2 i = floor(at), f = at - i;
      vec2 f2 = f * f, f3 = f2 * f;
      vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
      vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
      vec2 w3 = f3 / 6.0;
      vec2 g0 = w0 + w1, g1 = 1.0 - g0;
      vec2 a = (i - 0.5 + w1 / g0) * uStateTexel;
      vec2 b = (i + 1.5 + w3 / g1) * uStateTexel;
      return g0.y * (g0.x * texture2D(uState, a) + g1.x * texture2D(uState, vec2(b.x, a.y)))
        + g1.y * (g0.x * texture2D(uState, vec2(a.x, b.y)) + g1.x * texture2D(uState, b));
    }

    // A color number for the crystal at this spot, blended between cells where two crystals meet.
    float crystalHue(vec2 uv) {
      ivec2 size = textureSize(uState, 0);
      vec2 at = uv * vec2(size) - 0.5;
      ivec2 i = ivec2(floor(at));
      vec2 f = smoothstep(0.0, 1.0, fract(at));
      vec4 h;
      for (int k = 0; k < 4; k++) {
        ivec2 q = i + ivec2(k & 1, k >> 1);
        q = (q % size + size) % size;
        h[k] = fract(texelFetch(uState, q, 0).b * 64.0 * 0.381966);
      }
      return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
    }

    vec3 backdrop(vec2 p) {
      float t = uTime * 0.6;
      float low = smoothstep(0.9, -0.3, length(p - vec2(0.25 * sin(t * 0.3), -0.1)));
      vec3 far = namedPalette(0.55 + 0.1 * sin(t * 0.2) + p.x * 0.12, uPalette);
      return far * (0.02 + 0.07 * low) + vec3(0.004, 0.006, 0.014);
    }

    // Lights behind and above the ice that its slopes catch.
    vec3 room(vec3 n, vec2 p) {
      float t = uTime * 0.5;
      float sky = smoothstep(-0.5, 0.9, n.y + 0.4 * n.x);
      float lamp = pow(max(dot(n, normalize(vec3(-0.5, 0.65, 0.57))), 0.0), 10.0);
      float low = pow(max(dot(n, normalize(vec3(0.7 * cos(t), -0.6, 0.45))), 0.0), 5.0);
      return namedPalette(0.15 + sky * 0.35 + p.y * 0.1, uPalette) * (0.12 + 0.55 * sky)
        + (vec3(1.0) * lamp * 0.9 + namedPalette(0.72, uPalette) * low * 0.6) * surfShine;
    }

    void main() {
      surfStart();
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      vec2 uv = p / vec2(uAspect, 1.0) + 0.5;
      vec4 s = soft(uv);
      vec2 e = uStateTexel * 1.3;
      vec4 sx = soft(uv + vec2(e.x, 0.0));
      vec4 sy = soft(uv + vec2(0.0, e.y));

      // Melting takes the youngest ice first: a second edge that runs back along the arms.
      float now = min(uIceNow, uIceShown);
      float left = uIceShown > 1.5 ? 1.0 : smoothstep(-0.004, 0.004, uIceShown - s.a);
      float edge = 0.5 * clamp(fwidth(s.r), 0.02, 0.5) + 0.04;
      float ice = smoothstep(0.42 - edge, 0.42 + edge, s.r) * left;
      float age = clamp(now - s.a, 0.0, 1.0);

      // Ice froze along the middle of each arm first and thickened sideways, so the moment it
      // froze works like a height map: ridges in the middle, slopes to both sides.
      vec2 later = vec2(sx.a - s.a, sy.a - s.a) * 900.0;
      vec2 rim = vec2(sx.r - s.r, sy.r - s.r) * 2.2;
      float steep = length(later);
      vec2 slope = later / (0.9 + steep) - rim;
      vec2 bump = vec2(0.0);
      if (uSurfTexture > 0.5) {
        vec4 look = surfLook(p * 14.0, surfPx * 14.0 / max(uZoom, 0.1));
        bump = look.xy * 0.4;
      }
      vec3 n = normalize(vec3(slope * uIceRelief - bump, 0.75));

      vec3 back = backdrop(p);
      float hue = crystalHue(uv);
      float along = s.a * 1.6;
      float tone = colorLook(along, p, uTime * 0.05, hue * 0.8 + along * 0.55 + uTime * 0.02);
      vec3 ink = namedPalette(tone, uPalette);
      ink = ink / (1.0 + 0.45 * ink);

      vec3 col = back;
      // The heat of freezing hangs around the ice like a halo.
      float warm = clamp(s.g, 0.0, 1.3);
      float open = 1.0 - ice;
      float fade = uIceShown > 1.5 ? 1.0 : max(left, smoothstep(0.6, 1.0, uIceShown / max(uIceNow, 0.001)));
      vec3 mist = namedPalette(0.15 + 0.1 * sin(p.x * 2.0 + uTime * 0.3) + warm * 0.2, uPalette);
      col += mist * warm * warm * uGlow * 0.24 * open * fade;
      if (uFrostHeat > 0.001) {
        float band = warm * 9.0 - uTime * 0.5;
        float wide = max(fwidth(band), 0.001);
        float line = 1.0 - smoothstep(0.06, 0.06 + wide * 1.5, abs(fract(band) - 0.5));
        vec3 hot = namedPalette(0.1 + warm * 0.9, uPalette);
        col += hot * (0.35 * warm + line * 0.45 * smoothstep(0.02, 0.15, warm)) * uFrostHeat * open * fade;
      }

      vec3 light = room(n, p);
      vec3 body = ink * (0.16 + 0.34 * n.z) + light * (0.10 + 0.55 * ink) * (0.2 + 0.8 * min(uIceRelief, 1.0));
      if (uFrostClear > 0.001) {
        // Clear ice shows the lights behind it, bent by its slopes.
        vec3 bent = backdrop(p + n.xy * 0.5) * 2.6;
        float tilt = 1.0 - n.z;
        vec3 glass = bent + light * (0.10 + 1.5 * tilt) + ink * 0.07;
        body = mix(body, glass, uFrostClear);
      }
      if (uFrostRings > 0.001) {
        float ringAt = s.a * 90.0;
        float wide = fwidth(ringAt);
        float line = smoothstep(0.32 - wide, 0.5, abs(fract(ringAt) - 0.5)) * (1.0 - smoothstep(0.35, 0.9, wide));
        body = mix(body, body * 0.45 + (ink * 0.6 + 0.5) * line, uFrostRings * 0.85);
      }
      float border = smoothstep(0.05, 0.45, length(rim)) * ice;
      body += (ink * 0.7 + 0.2) * border * (0.12 + 0.35 * uGlow) * (0.3 + 0.7 * surfShine);
      if (uSurfTexture > 0.5) body = surfPaint(body) * surfRelief(bump * 2.5);
      if (uFrostTips > 0.001) {
        body += (ink * 1.1 + 0.25) * exp(-age * 45.0) * uFrostTips;
        col += mist * smoothstep(0.35, 1.0, warm) * 0.25 * uFrostTips * open * fade;
      }
      if (uFrostSparkle > 0.001) {
        vec2 g = uv * vec2(uAspect, 1.0) * 70.0;
        vec2 cell = floor(g);
        vec2 rnd = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
        vec2 off = fract(g) - 0.25 - rnd * 0.5;
        float star = exp(-dot(off, off) * 60.0) + 0.5 * exp(-abs(off.x * off.y) * 900.0 - dot(off, off) * 14.0);
        float blink = pow(0.5 + 0.5 * sin(uTime * 7.0 + rnd.x * 40.0), 6.0);
        body += vec3(1.0) * star * blink * step(1.0 - 0.6 * uFrostSparkle, rnd.y) * 1.6;
      }
      col = mix(col, body, ice);

      col += col * uBloom * 0.2;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(max(col, 0.0), ice);
    }
  `,
};
