// What the three solarpunk visuals (Sky Gardens, Sun Window, Garden Town) have in common.

/**
 * Needs PALETTE_FN and uNatural. Set T (the clock) and gP (the place in the picture) first.
 * dye(): a color of nature, or the color of the palette that is as light: Natural colors goes from one to the other.
 */
export const SOLARPUNK_GLSL = /* glsl */ `
    const float TAU = 6.2831853;
    float T;
    vec2 gP;
    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash2(i).x, hash2(i + vec2(1.0, 0.0)).x, f.x),
                 mix(hash2(i + vec2(0.0, 1.0)).x, hash2(i + vec2(1.0, 1.0)).x, f.x), f.y);
    }
    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    float lineAt(float d, float w) { return smoothstep(w, w * 0.4, abs(d)); }
    vec3 dye(vec3 natural, float along) {
      vec3 ink = namedPalette(colorLook(along, gP, T * 0.02, along), uPalette);
      float light = dot(natural, vec3(0.299, 0.587, 0.114));
      ink *= light / max(dot(ink, vec3(0.299, 0.587, 0.114)), 0.22);
      return mix(min(ink, vec3(1.0)), natural, uNatural);
    }
`;
