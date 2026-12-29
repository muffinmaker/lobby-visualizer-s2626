// "Surface & Texture": how shiny things are, and what they are made of (stone, leather, wood…).
//
// A texture here is a height map worked out in the shader: no picture files. surfLook() gives the height
// of the material at a spot and which way it slopes there. Tilting the surface by that slope before the
// light falls on it is what makes the bumps ("bump mapping"); the shape itself stays as it was.
//
// Two kinds of visuals:
//   - the ones with real surfaces (`surface: true`) put the bumps on their own shapes, lit by their own lamps.
//     Their shader includes SURFACE_GLSL.
//   - for all others the final pass (src/Visualizer.js) prints the finished picture on the material.
// Shine takes away the reflections in those visuals, and softens the brightest spots in the final pass.
// To let a visual do it itself: include SURFACE_GLSL, call surfStart() at the top of main(), bend the
// normal with surfBump3() (or use surfLook() on something flat), multiply the color by surfTint and
// every reflection by uSurfShine, and set `surface: true`.
// The settings are SURFACE_UNIFORMS in src/uniformSpecs.js.

const MATERIAL_GLSL = /* glsl */ `
uniform float uSurfShine;
uniform float uSurfTexture;
uniform float uSurfBump;
uniform float uSurfSize;

float surfPx = 0.001;  // one pixel, in screen heights
float surfTint = 1.0;  // multiply the color by this: hollows are darker

vec2 surfHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

float surfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfHash(i).x, surfHash(i + vec2(1.0, 0.0)).x, f.x),
    mix(surfHash(i + vec2(0.0, 1.0)).x, surfHash(i + 1.0).x, f.x), f.y);
}

// Distance to the nearest and the second nearest of the scattered points.
vec2 surfCells(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 best = vec2(9.0);
  for (int k = 0; k < 9; k++) {
    vec2 c = vec2(float(k - (k / 3) * 3), float(k / 3)) - 1.0;
    vec2 d = c + 0.1 + 0.8 * surfHash(i + c) - f;
    float far = dot(d, d);
    if (far < best.x) best = vec2(far, best.x);
    else best.y = min(best.y, far);
  }
  return sqrt(best);
}

// Height of the material, 0 (deep) to 1 (high). Same order as SURFACE_TEXTURES in src/uniformSpecs.js.
float surfHeight(vec2 p) {
  if (uSurfTexture < 1.5) {
    float grain = 0.5 * surfNoise(p * 1.3) + 0.3 * surfNoise(p * 3.1 + 7.0) + 0.2 * surfNoise(p * 7.3 + 3.0);
    return clamp(1.35 * grain + 0.1 - 0.35 * smoothstep(0.62, 0.85, surfNoise(p * 2.3 + 19.0)), 0.0, 1.0);
  }
  if (uSurfTexture < 2.5) {
    float d = surfCells(p * 0.8).x;
    return min(d * d * 1.7, 1.0);
  }
  if (uSurfTexture < 3.5) return 0.6 * surfNoise(vec2(p.x * 0.35, p.y * 9.0)) + 0.4 * surfNoise(vec2(p.x * 0.8 + 5.0, p.y * 21.0));
  if (uSurfTexture < 4.5) {
    vec2 c = surfCells(p * 1.5);
    return 0.85 * smoothstep(0.0, 0.42, c.y - c.x) + 0.15 * surfNoise(p * 9.0);
  }
  if (uSurfTexture < 5.5) {
    float bend = surfNoise(vec2(p.x * 0.22, p.y * 0.9)) * 5.0;
    float ring = 0.5 + 0.5 * sin((p.y * 0.9 + bend) * 6.2831853);
    return 0.62 * ring * ring + 0.38 * surfNoise(vec2(p.x * 0.7, p.y * 11.0));
  }
  if (uSurfTexture < 6.5) {
    // Threads that go over and under each other.
    vec2 q = p * 2.2;
    vec2 f = fract(q) - 0.5;
    float over = mod(floor(q.x) + floor(q.y), 2.0) < 0.5 ? 1.0 : -1.0;
    float a = (1.0 - 4.0 * f.y * f.y) * (0.6 + 0.4 * over * cos(f.x * 3.1415927));
    float b = (1.0 - 4.0 * f.x * f.x) * (0.6 - 0.4 * over * cos(f.y * 3.1415927));
    return max(a, b);
  }
  if (uSurfTexture < 7.5) {
    vec2 c = surfCells(p * 0.75 + 0.25 * surfNoise(p * 2.0));
    return 0.8 * smoothstep(0.0, 0.13, c.y - c.x) + 0.2 * surfNoise(p * 3.5);
  }
  vec2 q = p * vec2(0.5, 1.0);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 f = 0.5 - abs(fract(q) - 0.5);
  float brick = smoothstep(0.02, 0.13, min(f.x * 2.0, f.y));
  return brick * (0.72 + 0.12 * surfHash(floor(q)).x) + 0.16 * surfNoise(p * 5.0);
}

// The material at p: which way it slopes (xy) and how high it is (z). At the normal size one stone, dent
// or brick is about 1 wide. px is how much of p one pixel covers: what is finer than that would only
// flicker, so it fades out.
vec3 surfLook(vec2 p, float px) {
  float k = exp2(-uSurfSize);
  p *= k;
  px *= k;
  float seen = 1.0 - smoothstep(0.12, 0.55, px);
  if (seen < 0.004) return vec3(0.0, 0.0, 0.6);
  float e = max(0.02, px * 0.7);
  float h = surfHeight(p);
  vec2 slope = vec2(surfHeight(p + vec2(e, 0.0)) - h, surfHeight(p + vec2(0.0, e)) - h) / e;
  slope *= 0.55 * uSurfBump;
  slope /= sqrt(1.0 + 0.16 * dot(slope, slope)); // steep walls stay believable
  return vec3(slope * seen, mix(0.6, h, seen));
}

float surfShade(float h) {
  return mix(1.0, 0.45 + 0.85 * h, min(0.25 + 0.6 * uSurfBump, 1.0));
}

// Bend the normal n of a solid shape at p. The material is laid on from three sides and blended.
vec3 surfBump3(vec3 n, vec3 p, float px) {
  vec3 w = n * n;
  w *= w;
  w *= w;
  w /= w.x + w.y + w.z;
  vec3 g = vec3(0.0);
  float h = 0.0;
  float all = 0.0;
  if (w.x > 0.02) { vec3 s = surfLook(p.zy, px); g.zy += s.xy * w.x; h += s.z * w.x; all += w.x; }
  if (w.y > 0.02) { vec3 s = surfLook(p.xz + 11.3, px); g.xz += s.xy * w.y; h += s.z * w.y; all += w.y; }
  if (w.z > 0.02) { vec3 s = surfLook(p.xy + 23.7, px); g.xy += s.xy * w.z; h += s.z * w.z; all += w.z; }
  surfTint = surfShade(h / all);
  return normalize(n - (g - n * dot(g, n)));
}

// Light from the top left on a flat material, for things that have no lamps of their own.
float surfRelief(vec3 look) {
  return clamp(1.0 + dot(look.xy, vec2(0.6, -0.8)) * 0.75, 0.25, 1.8) * surfShade(look.z);
}
`;

/** For a visual that draws its own surfaces. */
export const SURFACE_GLSL = /* glsl */ `${MATERIAL_GLSL}
void surfStart() {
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
  vec3 look = surfLook(p, px);
  look.xy = vec2(dot(look.xy, dx), dot(look.xy, dy)) / max(px, 1e-6);
  return color * surfRelief(look);
}
`;
