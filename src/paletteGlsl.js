/** Declared in each shader that samples the shared palette, including Custom. */
export const PALETTE_UNIFORMS = /* glsl */ `
uniform float uPal0R;
uniform float uPal0G;
uniform float uPal0B;
uniform float uPal1R;
uniform float uPal1G;
uniform float uPal1B;
uniform float uPal2R;
uniform float uPal2G;
uniform float uPal2B;
uniform float uWhiteness;
uniform float uBlackness;
uniform float uColorMode;
uniform float uColorPhase;
uniform vec3 uPalOffset; // the palette, see paletteCurve()
uniform vec4 uPalCurve;
uniform vec2 uPalBend;
uniform vec3 uPalFromOffset; // the palette before this one, while Smooth changes fades between them
uniform vec4 uPalFromCurve;
uniform vec2 uPalFromBend;
uniform float uPalMix; // how much of it is left; 0 = no fade going on
`;

export const KEEP_COLOR = /* glsl */ `
// Too bright a color gets dimmer as a whole, so it stays gold or pink instead of turning white.
vec3 keepColor(vec3 col) {
  float peak = max(max(col.r, col.g), col.b);
  if (peak <= 0.8) return col;
  float light = 0.8 + 0.2 * (1.0 - exp(-(peak - 0.8) / 0.2));
  // Only the very hottest spots still glow white.
  return mix(col * light / peak, vec3(light), 0.7 * smoothstep(1.8, 5.0, peak));
}
`;

export const PALETTE_FN = /* glsl */ `
${KEEP_COLOR}
vec3 customPalette(float hue) {
  vec3 a = vec3(uPal0R, uPal0G, uPal0B);
  vec3 b = vec3(uPal1R, uPal1G, uPal1B);
  vec3 c = vec3(uPal2R, uPal2G, uPal2B);
  float x = fract(hue) * 3.0;
  float i = floor(x);
  float f = smoothstep(0.0, 1.0, fract(x));
  vec3 fromColor = a;
  vec3 toColor = b;
  if (i > 0.5 && i < 1.5) {
    fromColor = b;
    toColor = c;
  } else if (i > 1.5) {
    fromColor = c;
    toColor = a;
  }
  return mix(fromColor, toColor, f);
}

vec3 spiroNeon(float hue, float chroma, vec3 offset, float gain) {
  // pow(0.5 + 0.5 * cos(6.28318 * x), 0.82), to within 0.00001, for a fraction of the work: every
  // visual asks for colors several times for every pixel.
  vec3 s = abs(1.0 - 2.0 * fract(offset + hue * chroma));
  vec3 q = sqrt(s);
  return s * q * (0.77384 + q * (4.12085 + q * (-8.93432 + q * (14.26522 + q * (-14.08078 + q * 4.85521))))) * gain;
}

vec3 tonePalette(vec3 ink) {
  ink = mix(ink, vec3(1.0), clamp(uWhiteness, 0.0, 1.0));
  ink = mix(ink, vec3(0.0), clamp(uBlackness, 0.0, 1.0));
  return ink;
}

float colorLook(float along, vec2 p, float motion, float fallback) {
  float m = floor(uColorMode + 0.5);
  if (m < 0.5) return fallback;
  float ang = atan(p.y, p.x) * 0.1591549;
  float n = sin(dot(p, vec2(5.2, 3.7)) + along * 4.0);
  if (m < 1.5) return motion + uColorPhase;
  if (m < 2.5) return ang * 2.0 + along * 0.25 + uColorPhase;
  if (m < 3.5) return n + uColorPhase;
  if (m < 4.5) return floor((along + ang) * 6.0) / 6.0 + uColorPhase;
  if (m < 5.5) return uColorPhase * 4.0 + along * 1.6;
  if (m < 6.5) return length(p) * 0.9 - motion * 0.5 + uColorPhase;
  // Folded, so the two ends of the circle meet without a seam.
  if (m < 7.5) return abs(fract(ang + length(p) * 0.6 - motion * 0.25) - 0.5) * 2.0 + uColorPhase;
  if (m < 8.5) return p.x * 0.5 + motion * 0.5 + uColorPhase;
  if (m < 9.5) return p.y * 0.5 + motion * 0.5 + uColorPhase;
  if (m < 10.5) return mod(floor(p.x * 3.0) + floor(p.y * 3.0), 2.0) * 0.4 + along * 0.15 + uColorPhase;
  vec2 q = p * 2.2 + vec2(sin(p.y * 2.7 + motion), cos(p.x * 2.3 - motion));
  return 0.35 * sin(q.x + sin(q.y * 1.6)) + 0.15 * along + uColorPhase;
}

vec3 onePalette(float hue, vec3 offset, vec4 curve, vec2 bend) {
  // Custom, and the ready-made three-color palettes (Visualizer.js fills in their stops).
  if (curve.w > 0.5 && curve.w < 1.5) return tonePalette(customPalette(hue));
  float h = hue * curve.z;
  if (bend.y > 0.0) h += sin(h * bend.x) * bend.y;
  vec3 ink = spiroNeon(h, curve.x, offset, curve.y);
  if (curve.w > 1.5) return mix(vec3(0.5), vec3(dot(ink, vec3(0.299, 0.587, 0.114))), 0.85); // Mono
  return tonePalette(ink);
}

// The numbers of the palette come ready from paletteCurve() below. Looking them up here, for every
// line of every pixel, was a good part of the work on slower graphics cards.
vec3 namedPalette(float hue, float paletteId) {
  vec3 ink = onePalette(hue, uPalOffset, uPalCurve, uPalBend);
  if (uPalMix > 0.0) ink = mix(ink, onePalette(hue, uPalFromOffset, uPalFromCurve, uPalFromBend), uPalMix);
  return ink;
}
`;

/** Palettes by number: where red, green and blue start, how fast the colors go round, brightness, and what is special. */
const CURVES = [
  { }, // Classic
  { offset: [0.05, 0.12, 0.22], chroma: 1.15 },
  { offset: [0.52, 0.62, 0.72], chroma: 1.35 },
  { chroma: 2.1 },
  { offset: [0.12, 0.28, 0.42], chroma: 0.95, gain: 1.12 },
  { offset: [0, 0.18, 0.38], chroma: 1.25 },
  { offset: [0.42, 0.54, 0.66], chroma: 1.4 },
  { kind: 2 }, // Mono
  { chroma: 2.45, stretch: 1.35 },
  { offset: [0.35, 0.55, 0.75], chroma: 1.9, bend: [2.2, 0.1] },
  { offset: [0, 0.08, 0.18], chroma: 1.55 },
  { chroma: 2.25, bend: [1.7, 0.14] },
  { offset: [0.85, 0.05, 0.55], chroma: 0.55, gain: 1.15 },
  { offset: [0.28, 0.85, 0.22], chroma: 0.45, gain: 1.12 },
  { offset: [0.12, 0.42, 0.95], chroma: 0.35, gain: 1.2 },
  { offset: [0.55, 0.72, 0.95], chroma: 0.4, gain: 1.15 },
  { offset: [0.95, 0.25, 0.55], chroma: 1.1, gain: 1.2 },
  { offset: [0.18, 0.55, 0.22], chroma: 0.5, gain: 1.05 },
  { offset: [0.08, 0.38, 0.72], chroma: 0.42, gain: 1.1 },
  { offset: [0.62, 0.22, 0.92], chroma: 0.55, gain: 1.15 },
  { offset: [0.95, 0.15, 0.55], chroma: 0.12, gain: 1.55 },
  { offset: [0.55, 0.05, 0.95], chroma: 0.1, gain: 1.5 },
  { offset: [0.25, 0.95, 0.15], chroma: 0.1, gain: 1.5 },
  { offset: [0.02, 0.42, 0.95], chroma: 0.12, gain: 1.5 },
  { offset: [0.72, 0.95, 0.15], chroma: 0.12, gain: 1.5 },
].map(({ offset = [0, 0.33, 0.67], chroma = 1.65, gain = 1.35, stretch = 1, kind = 0, bend = [0, 0] }) => ({
  offset, curve: [chroma, gain, stretch, kind], bend,
}));
const STOPS = { offset: [0, 0, 0], curve: [1, 1, 1, 1], bend: [0, 0] };

/** What the shader needs to know about a palette. Past the list are Custom and the three-color ones. */
export function paletteCurve(id) {
  return CURVES[Math.max(0, Math.floor(id + 0.5))] ?? STOPS;
}
