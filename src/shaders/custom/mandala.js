import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';

// Layered, mirrored rings of petals that turn in alternating directions.
export default {
  id: 'mandala',
  label: 'Mandala',
  uniforms: {},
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
    uniform float uPetals;
    uniform float uRings;
    uniform float uSpin;
    uniform float uDetail;
    uniform float uGlow;
    uniform float uWarp;
    uniform float uLineWidth;
    uniform float uAspect;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    const float TAU = 6.2831853;

    // Fold the angle into one mirrored wedge of n segments.
    float foldAngle(float a, float n) {
      float w = TAU / n;
      a = mod(a + w * 0.5, w) - w * 0.5;
      return abs(a);
    }

    void main() {
      float zoom = max(uZoom, 0.25);
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / zoom - vec2(uPanX, uPanY) * 0.05;
      float r = length(p);
      float a = atan(p.y, p.x);
      float t = uTime;
      float petals = floor(clamp(uPetals, 3.0, 32.0));
      float rings = floor(clamp(uRings, 1.0, 10.0));
      float lw = 0.004 + uLineWidth * 0.02;

      // Gentle breathing of the whole figure.
      float breathe = 1.0 + uWarp * 0.08 * sin(t * 0.9 + r * 6.0);
      float rr = r * breathe;

      vec3 col = vec3(0.0);
      float ringW = 0.48 / rings;

      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        if (fi >= rings) break;
        float r0 = 0.04 + fi * ringW;
        float r1 = r0 + ringW;
        float inRing = smoothstep(r0 - 0.01, r0, rr) * (1.0 - smoothstep(r1, r1 + 0.01, rr));
        if (inRing <= 0.0) continue;

        // Alternate directions and petal counts per ring.
        float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        float nSeg = petals * (1.0 + floor(fi * 0.5) * (uDetail > 0.5 ? 1.0 : 0.0));
        float ang = a + dir * t * uSpin * (0.25 + 0.12 * fi);
        float fa = foldAngle(ang, nSeg);
        float seg = TAU / nSeg;
        float u = fa / (seg * 0.5);            // 0 at petal centre, 1 at the edge
        float v = (rr - r0) / ringW;           // 0 inner, 1 outer

        // Petal outline: a pointed arch from the inner to the outer radius.
        float shapeK = 0.55 + 0.4 * sin(fi * 1.7 + t * 0.3 * uWarp);
        float edge = pow(sin(clamp(v, 0.0, 1.0) * 3.14159), shapeK);
        float petalD = u - edge;
        float petal = 1.0 - smoothstep(-0.02, 0.02, petalD);
        float outline = exp(-abs(petalD) * (90.0 / (1.0 + uLineWidth * 4.0)));

        // Inner veins and dots give detail.
        float vein = exp(-abs(u - 0.0) * 40.0) * step(0.1, v) * (1.0 - v) * uDetail;
        float dots = smoothstep(0.08, 0.0, length(vec2(u * 0.5, v - 0.5))) * uDetail;
        float band = exp(-abs(rr - r0) / lw);

        float hue = colorLook(fi / rings, p, t * 0.06, fi * 0.13 + v * 0.15 + uTime * 0.015);
        vec3 ink = namedPalette(hue, uPalette);
        vec3 ink2 = namedPalette(hue + 0.33, uPalette);
        vec3 c = ink * petal * (0.18 + 0.35 * (1.0 - v));
        c += ink * outline * (0.9 + uGlow * 0.6);
        c += ink2 * (vein * 0.6 + dots * 0.9) * petal;
        c += ink2 * band * 0.8;
        col += c * inRing;
      }

      // Centre jewel and outer halo.
      float core = smoothstep(0.06, 0.0, rr);
      vec3 coreInk = namedPalette(t * 0.04, uPalette);
      col += coreInk * core * (0.8 + uGlow);
      float outer = 0.04 + rings * ringW;
      col += namedPalette(t * 0.02 + 0.5, uPalette) * exp(-abs(rr - outer) * 50.0) * uGlow * 0.6;
      col += col * uBloom * 0.25;

      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation);
      col *= uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
