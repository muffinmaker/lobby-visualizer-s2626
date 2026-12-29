// "Surface & Texture": how shiny things are, and what they are made of (stone, leather, wood…).
//
// The materials are painted once by src/surfaceMaps.js. Here they are laid on the visuals. Tilting the
// surface by the slope of the material before the light falls on it is what makes the bumps ("bump
// mapping"); the shape itself stays as it was. Wear shows what is under the color, and dirt in the hollows.
//
// Two kinds of visuals:
//   - the ones with real surfaces (`surface: true`) put the material on their own shapes, lit by their own
//     lamps. Their shader includes SURFACE_GLSL.
//   - for all others the final pass (src/Visualizer.js) prints the finished picture on the material.
// Shine takes away the reflections in those visuals, and softens the brightest spots in the final pass.
// To let a visual do it itself: include SURFACE_GLSL, call surfStart() at the top of main(), bend the
// normal with surfBump3() (or use surfLook() on something flat), multiply every reflection by surfShine,
// send the color through surfPaint(), and set `surface: true`.
// The settings are SURFACE_UNIFORMS in src/uniformSpecs.js.

const MATERIAL_GLSL = /* glsl */ `
uniform float uSurfShine;
uniform float uSurfTexture;
uniform float uSurfBump;
uniform float uSurfSize;
uniform float uSurfWear;
uniform sampler2D uSurfMap;
uniform vec4 uSurfBare;

float surfPx = 0.001;  // one pixel, in screen heights
float surfShine = 1.0; // the Shine setting, less where the material is dull or worn
float surfTone = 1.0;  // how light or dark the material is here
float surfWorn = 0.0;  // 1 where the color has worn off
float surfDirt = 0.0;  // 1 where dirt has gathered

// Work out tone, wear, dirt and shine of a spot. big is a slow, large pattern, so that no two parts look alike.
void surfAge(float tone, float wear, float big) {
  float use = uSurfWear;
  float at = wear * 0.72 + big * 0.42;
  surfWorn = smoothstep(1.02 - 0.62 * use, 1.24 - 0.62 * use, at) * min(use * 3.0, 1.0);
  surfDirt = clamp(use * 1.5 * (0.95 - tone) * (0.35 + 1.1 * big), 0.0, 0.85);
  surfTone = mix(1.0, tone * (0.86 + 0.28 * big), min(0.45 + 0.5 * uSurfBump, 1.0));
  surfShine = uSurfShine * mix(1.0, (0.35 + 0.65 * uSurfBare.a) * (0.55 + 0.75 * (1.0 - big)) * (1.0 - 0.75 * surfDirt), 0.35 + 0.65 * use);
}

// The material at p: which way it slopes (xy), how light it is (z) and how soon it wears (w). At the
// normal size a brick is 1 high. px is how much of p one pixel covers.
vec4 surfRead(vec2 p, float px) {
  float k = exp2(-uSurfSize) / 16.0;
  float lod = log2(max(px * k * float(textureSize(uSurfMap, 0).x), 1e-4));
  vec4 look = textureLod(uSurfMap, p * k, max(lod, 0.0));
  look.xy *= uSurfBump;
  return look;
}
float surfBig(vec2 p) {
  return textureLod(uSurfMap, p * exp2(-uSurfSize) * 0.0137 + 0.31, 4.0).a;
}
vec4 surfLook(vec2 p, float px) {
  vec4 look = surfRead(p, px);
  surfAge(look.z, look.w, surfBig(p));
  return look;
}

// Bend the normal n of a solid shape at p. The material is laid on from three sides and blended.
vec3 surfBump3(vec3 n, vec3 p, float px) {
  vec3 w = n * n;
  w *= w;
  w *= w;
  w /= w.x + w.y + w.z;
  vec3 g = vec3(0.0);
  vec2 age = vec2(0.0);
  float all = 0.0;
  if (w.x > 0.02) { vec4 s = surfRead(p.zy, px); g.zy += s.xy * w.x; age += s.zw * w.x; all += w.x; }
  if (w.y > 0.02) { vec4 s = surfRead(p.xz + 11.3, px); g.xz += s.xy * w.y; age += s.zw * w.y; all += w.y; }
  if (w.z > 0.02) { vec4 s = surfRead(p.xy + 23.7, px); g.xy += s.xy * w.z; age += s.zw * w.z; all += w.z; }
  age /= all;
  surfAge(age.x, age.y, surfBig(p.xy + p.zz * vec2(0.7, 0.4)));
  return normalize(n - (g - n * dot(g, n)));
}

// The color with the age of the material on it.
vec3 surfPaint(vec3 color) {
  if (uSurfTexture < 0.5) return color;
  float lit = max(color.r, max(color.g, color.b));
  vec3 aged = mix(color, uSurfBare.rgb * lit * 1.05, surfWorn * 0.72);
  aged = mix(aged, vec3(dot(aged, vec3(0.3, 0.55, 0.15))) * vec3(0.62, 0.52, 0.42), surfDirt);
  return aged * surfTone;
}

// Light from the top left on a flat material, for things that have no lamps of their own.
float surfRelief(vec2 slope) {
  float light = dot(normalize(vec3(-slope * 0.72, 1.0)), vec3(-0.44, 0.58, 0.686)) / 0.686;
  return clamp(light, 0.12, 1.45);
}
`;

/** For a visual that draws its own surfaces. */
export const SURFACE_GLSL = /* glsl */ `${MATERIAL_GLSL}
void surfStart() {
  surfShine = uSurfShine;
  if (uSurfTexture > 0.5) surfPx = max(fwidth(vUv.y), 1e-5);
}
`;

/** For the final pass: the finished picture as matte paint on a flat piece of material. */
export const SURFACE_POST_GLSL = /* glsl */ `${MATERIAL_GLSL}
vec3 matte(vec3 color) {
  float peak = max(color.r, max(color.g, color.b));
  float white = min(color.r, min(color.g, color.b));
  // White-hot spots fall back to their own color, then the brightest parts come down.
  vec3 dull = color - white * 0.3 * smoothstep(0.45, 1.0, peak);
  peak = max(dull.r, max(dull.g, dull.b));
  dull *= (min(peak, 0.55) + 0.35 * (1.0 - exp(-max(peak - 0.55, 0.0) / 0.4))) / max(peak, 1e-3);
  return mix(dull, color, uSurfShine);
}

// q is the spot in the picture. How q changes from pixel to pixel says how the picture is turned,
// tilted or wrapped, so the light always comes from the top left of the screen.
vec3 onMaterial(vec3 color, vec2 q) {
  vec2 p = q * vec2(uAspect, 1.0) * 14.0;
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  float px = sqrt(0.5 * (dot(dx, dx) + dot(dy, dy)));
  vec4 look = surfLook(p, px);
  look.xy = vec2(dot(look.xy, dx), dot(look.xy, dy)) / max(px, 1e-6);
  float lit = max(color.r, max(color.g, color.b));
  // A little of the bare material shows in the dark parts too, and it glints where it is smooth.
  vec3 made = surfPaint(color + uSurfBare.rgb * 0.045 * (1.0 - min(lit, 1.0))) * surfRelief(look.xy);
  float glint = pow(max(dot(normalize(vec3(-look.xy, 1.0)), vec3(-0.25, 0.36, 0.899)), 0.0), 36.0);
  return made + mix(color, vec3(lit), 0.5) * glint * 0.32 * uSurfBare.a * surfShine;
}
`;
