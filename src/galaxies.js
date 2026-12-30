/**
 * The galaxies of the visual Particles: where each star belongs, and how the camera stands.
 * src/particleSim.js pulls the stars there; src/shaders/custom/particles.js gives them their colors.
 *
 * The arms work as in a real galaxy. Every star runs its own circle around the middle, the inner ones
 * faster, and slows down where an arm is (wave()). So stars stream through the arms, and the arms stay.
 */

/** pitch: how far the camera looks down. roll: leaning to one side. heart: how white the middle is. */
export const GALAXIES = [
  { name: 'Spiral', pitch: 0.95, roll: 0, heart: 0.75 },
  { name: 'Grand spiral', pitch: 0.85, roll: -0.3, heart: 0.75 },
  { name: 'Barred spiral', pitch: 0.9, roll: 0.32, heart: 0.75 },
  { name: 'Feathery', pitch: 0.8, roll: -0.25, heart: 0.75 },
  { name: 'Ring', pitch: 0.78, roll: 0.28, heart: 0.75 },
  { name: 'Wheel', pitch: 0.92, roll: -0.25, heart: 0.75 },
  { name: 'Sombrero', pitch: 0.12, roll: -0.2, heart: 0.75 },
  { name: 'Star ball', pitch: 0.3, roll: 0, heart: 0.6 },
  { name: 'Two meeting', pitch: 0.8, roll: 0.12, heart: 0.75 },
  { name: 'With jets', pitch: 0.42, roll: 0.42, heart: 0.75 },
  { name: 'Star cloud', pitch: 0.6, roll: -0.2, heart: 0 },
];
/** The choice uGalaxy in uniformSpecs.js. Taking turns comes second, so a new galaxy can go at the end without changing the numbers in saved looks. */
export const GALAXY_NAMES = [GALAXIES[0].name, 'Taking turns', ...GALAXIES.slice(1).map(({ name }) => name)];
export const TAKING_TURNS = 1;
/** From the number of the choice to the number in GALAXIES. */
export const galaxyOf = (choice) => (choice > TAKING_TURNS ? Math.min(choice - 1, GALAXIES.length - 1) : 0);
export const BALL = 7, PAIR = 8, JETS = 9;
/** Taking turns: neighbours in this list look as different as possible. */
export const TURNS = [1, 6, 5, 8, 3, 9, 2, 7, 10, 4];

/** Used by both shaders: what a particle is in its galaxy. 0 star, 1 part of a glowing cloud, 2 dust. */
export const GALAXY_ROLE_GLSL = /* glsl */ `
uniform float uParticlesClouds;
uniform float uParticlesDust;
float galaxyRole(vec4 q) {
  return q.w < 0.06 * uParticlesClouds ? 1.0 : q.w > 1.0 - 0.16 * uParticlesDust ? 2.0 : 0.0;
}
`;

/** Needs GRAIN_GLSL, TAU and the uniforms uTurned and uForce. */
export const GALAXY_GLSL = /* glsl */ `
uniform float uGalaxyOld;
uniform float uGalaxyNew;
uniform float uGalaxyShare; // how many have left for the new one
uniform float uParticlesArms;
uniform float uParticlesWind;
uniform vec4 uMids;         // Two meeting: xz of the first middle, xz of the second
${GALAXY_ROLE_GLSL}
vec3 drift; // homeAt: how fast the place itself moves

// Speeds are whole hundredths, see LAP. Together with the turning camera this is what you see turn.
const float PATTERN = -0.04;
float circling(float far) { return -floor(100.0 * (0.03 + 0.045 / (0.12 + far))) / 100.0; }

vec3 onDisc(float a, float far, float high) { return vec3(cos(a) * far, high, sin(a) * far); }
vec3 spun(vec3 p, float speed) { drift = speed * uForce * vec3(-p.z, 0.0, p.x); return p; }
vec3 bellOf(vec4 r) { // a soft round heap, as wide as 1
  float a = r.x * TAU, y = 2.0 * r.y - 1.0;
  return vec3(cos(a) * sqrt(1.0 - y * y), y, sin(a) * sqrt(1.0 - y * y)) * -log(1.0 - 0.97 * r.z) * 0.45;
}
// Crowds the stars together along m arms. strong: 0 = even, 1 = thin bright arms.
float wave(float a, float line, float m, float strong, float ahead) {
  float from = line + PATTERN * uTurned - ahead / m;
  a -= strong * sin(m * (a - from)) / m;
  return a - 0.6 * strong * sin(m * (a - from)) / m;
}
vec3 heap(vec4 r, float up, float wide, float flatness) {
  vec3 p = bellOf(vec4(r.y, up, r.x, 0.0)) * wide;
  p.y *= flatness;
  return spun(rotated(p, circling(length(p)) * uTurned), circling(length(p)));
}

vec3 galaxyAt(float kind, vec4 r, vec4 q, float role, float age) {
  drift = vec3(0.0);
  vec4 own = r;
  bool young = q.y < 0.4;
  float ahead = 0.0, m = uParticlesArms, wind = uParticlesWind;
  float strong = role > 0.5 ? 0.97 : young ? 0.95 : 0.7;
  if (role > 0.5 && role < 1.5) { // glowing clouds: a few hundred puffs share one spot
    r = grainRandom(70000.0 + floor(q.x * 48.0), 3.0);
    r.x = 0.3 + 0.6 * r.x;
  }
  if (role > 1.5) { ahead = 0.8; r.x = 0.12 + 0.8 * r.x; }
  bool star = role < 0.5;
  float loose = star ? (fract(r.w * 41.0) + fract(r.w * 97.0) - 1.0) * 0.28 : 0.0; // arms are not lines
  float flat1 = (q.z - 0.5) * 2.0;
  vec3 p;

  if (kind < 0.5) { // Spiral
    float far = 0.015 - 0.23 * log(1.0 - 0.965 * r.x);
    float loose = (r.y + r.z - 1.0) * (0.5 + 0.35 * far);
    if (!star) loose = loose * 0.35 - 0.16 * step(1.5, role);
    float arm = floor(r.w * uParticlesArms) / uParticlesArms * TAU;
    float a = arm + loose * 1.6 + log(far) * 2.3 * uParticlesWind + uTurned * 0.2;
    float thick = 0.13 * exp(-far * 5.0) + 0.012;
    p = vec3(cos(a) * far, (fract(r.y * 7.0 + r.z * 3.0) - 0.5) * 2.0 * thick, sin(a) * far);
  } else if (kind < 1.5) { // Grand spiral
    if (star && r.z < 0.16) return heap(r, q.x, 0.1, 0.7);
    float far = 0.03 - 0.2 * log(1.0 - 0.95 * r.x);
    float w = circling(far);
    p = spun(onDisc(wave(r.y * TAU + w * uTurned, 2.3 * wind * log(far), m, strong, ahead) + loose, far, flat1 * (0.01 + 0.04 * exp(-far * 8.0))), w);
  } else if (kind < 2.5) { // Barred spiral
    if (star && r.z < 0.1) return heap(r, q.x, 0.085, 0.8);
    if (star && r.z < 0.4) {
      float s = r.x * 2.0 - 1.0;
      p = vec3(s * 0.25, flat1 * 0.02, (r.y + r.w - 1.0) * 0.075 * (1.25 - s * s));
      return spun(rotated(p, PATTERN * uTurned), PATTERN);
    }
    float far = 0.235 - 0.15 * log(1.0 - 0.95 * r.x);
    float w = circling(far);
    if (star && r.z < 0.48) far = 0.09 + 0.17 * sqrt(r.x); // a few between the bar and the arms
    w = circling(far);
    m = max(2.0, 2.0 * floor(m * 0.5 + 0.5));
    p = spun(onDisc(wave(r.y * TAU + w * uTurned, 2.6 * wind * log(max(far, 0.235) / 0.235), m, strong, ahead) + loose, far, flat1 * 0.012), w);
  } else if (kind < 3.5) { // Feathery: many short pieces of arm
    if (star && r.z < 0.14) return heap(r, q.x, 0.085, 0.75);
    if (star && r.z < 0.4) {
      float far = 0.05 - 0.2 * log(1.0 - 0.95 * r.x), w = circling(far);
      return spun(onDisc(r.y * TAU + w * uTurned, far, flat1 * 0.015), w);
    }
    vec4 s = grainRandom(80000.0 + floor(r.y * 14.0 * m), 3.0);
    float from = 0.07 - 0.19 * log(1.0 - 0.9 * s.x), w = circling(from);
    float d = (fract(r.w * 91.0) - 0.5) * (0.6 + 1.0 * s.z) * sqrt(wind) - (role > 1.5 ? 0.1 : 0.0);
    float far = from * exp(d / (1.7 * wind)) + (fract(r.x * 53.0) + fract(r.w * 37.0) - 1.0) * (star ? 0.013 : 0.01);
    p = spun(onDisc(s.y * TAU + d + w * uTurned, far, flat1 * 0.012), w);
  } else if (kind < 4.5) { // Ring
    if (star && r.z < 0.3) return heap(r, q.x, 0.12, 0.9);
    float far = star && r.z < 0.36 ? 0.1 + 0.3 * r.x : 0.45 + 0.055 * (r.x + r.w - 1.0) + (young ? 0.012 : 0.0) - (role > 1.5 ? 0.05 : 0.0);
    float w = circling(far);
    p = spun(onDisc(wave(r.y * TAU + w * uTurned, 16.0 * wind * far, m * 2.0, star ? 0.45 : 0.9, ahead), far, flat1 * 0.014), w);
  } else if (kind < 5.5) { // Wheel
    if (star && r.z < 0.13) return heap(r, q.x, 0.06, 0.8);
    float far = 0.44 + 0.05 * (r.x + r.w - 1.0), a = r.y * TAU;
    if (star && r.z < 0.27) far = 0.15 + 0.03 * (r.x + r.w - 1.0);
    else if (star && r.z < 0.56) {
      float n = m * 4.0;
      far = 0.15 + 0.29 * r.x;
      a = (floor(r.y * n) + 0.5 * grainRandom(90000.0 + floor(r.y * n), 3.0).x) / n * TAU + (far - 0.15) * 1.7 * wind + (fract(r.w * 41.0) + fract(r.w * 97.0) - 1.0) * (0.02 + 0.02 * r.x) / far;
    } else a = wave(a, 0.0, m * 5.0 + 2.0, star ? 0.6 : 0.95, (m * 5.0 + 2.0) * PATTERN * uTurned);
    p = spun(onDisc(a + PATTERN * uTurned, far, flat1 * 0.012), PATTERN);
  } else if (kind < 6.5) { // Sombrero
    if (star && r.z < 0.6) return heap(r, q.x, 0.23, 0.7);
    float far = role > 1.5 ? 0.45 + 0.14 * r.w : 0.14 + 0.46 * pow(r.x, 0.6);
    float w = circling(far);
    p = spun(onDisc(wave(r.y * TAU + w * uTurned, 6.0 * wind * log(far), m, 0.4, 0.0), far, flat1 * (role > 1.5 ? 0.009 : 0.014)), w);
  } else if (kind < 7.5) { // Star ball: every star on its own tilted circle
    float far = 0.125 / sqrt(pow(max(r.x * 0.96, 0.001), -0.6667) - 1.0);
    float w = circling(far), a = r.y * TAU + w * uTurned, y = 2.0 * q.x - 1.0, b = r.w * TAU;
    vec3 up = vec3(cos(b) * sqrt(1.0 - y * y), y, sin(b) * sqrt(1.0 - y * y));
    vec3 side = normalize(cross(up, abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    p = far * (cos(a) * side + sin(a) * cross(up, side));
    drift = cross(up, p) * w * uForce;
  } else if (kind < 8.5) { // Two meeting
    bool first = r.w < 0.6;
    vec2 mid = first ? uMids.xy : uMids.zw;
    float size = first ? 0.56 : 0.42, out1 = atan(mid.y, mid.x);
    if (star && r.z > 0.8) { // what they pull out of each other: a long tail, and a few stars in between
      float s = r.x * r.x * 0.4 + r.x * 0.6;
      if (r.z > 0.965) return vec3(mix(uMids.xy, uMids.zw, r.x), 0.0).xzy + (bellOf(own.zxyw) * 0.07 + vec3(uMids.y, 0.0, -uMids.x) * 0.35 * sin(r.x * 3.1415927));
      float a = out1 - 1.5 + s * 2.3, far = size * (0.42 + 0.7 * s);
      return onDisc(a, far, 0.05 * s) + vec3(mid.x, 0.0, mid.y) + bellOf(q.xzyw) * (0.018 + 0.06 * s);
    }
    if (star && r.z < 0.15) p = heap(r, q.x, 0.1, 0.75);
    else {
      float far = 0.05 - 0.17 * log(1.0 - 0.93 * r.x), w = circling(far);
      p = spun(onDisc(wave(r.y * TAU + w * uTurned, 2.4 * wind * log(far), min(m, 3.0), strong, ahead), far, flat1 * 0.012), w);
    }
    p *= size;
    drift *= size;
    float lean = first ? 0.3 : -0.4, c = cos(lean), s = sin(lean);
    p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z) + vec3(mid.x, 0.0, mid.y);
    drift = vec3(drift.x, c * drift.y - s * drift.z, s * drift.y + c * drift.z);
  } else if (kind < 9.5) { // With jets
    if (star && r.z > 0.8) {
      float s = age, a = r.y * TAU + s * 9.0;
      float wide = (0.006 + 0.055 * s * s) * sqrt(q.x);
      return vec3(cos(a) * wide, (r.w < 0.5 ? -1.0 : 1.0) * (0.02 + 0.6 * s), sin(a) * wide);
    }
    if (star && r.z < 0.14) return heap(r, q.x, 0.05, 0.8);
    float far = 0.03 - 0.145 * log(1.0 - 0.96 * r.x), w = 2.0 * circling(far);
    p = spun(onDisc(wave(r.y * TAU + w * uTurned, 1.8 * wind * log(far), m, strong, ahead), far, flat1 * (0.006 + 0.03 * far)), w);
  } else { // Star cloud
    vec4 s = grainRandom(95000.0 + floor(r.w * 15.0), 3.0);
    p = onDisc(s.x * TAU, 0.42 * sqrt(s.y), (s.z - 0.5) * 0.12) * vec3(1.25, 1.0, 0.7) + bellOf(r) * vec3(1.0, 0.6, 0.8) * (0.07 + 0.13 * s.w);
    p += 0.035 * stream(p * 2.2, 0.0);
    p = spun(rotated(p, PATTERN * uTurned), PATTERN);
  }
  if (role > 0.5 && role < 1.5) p += bellOf(own) * vec3(1.0, 0.4, 1.0) * 0.04;
  return p;
}
`;

/** Two meeting: where their middles are. They swing around each other, now nearer, now farther. */
export function middles(turned, out) {
  const apart = 0.5 + 0.09 * Math.sin(turned * 0.1);
  const a = -0.05 * turned;
  return out.set(Math.cos(a) * apart * 0.42, Math.sin(a) * apart * 0.42, -Math.cos(a) * apart * 0.58, -Math.sin(a) * apart * 0.58);
}

/** How far the camera looks down, with the slider Seen from (-1 from above, 0 as the galaxy stands, 1 from the side). */
export const pitchFrom = (pitch, side) => (side < 0 ? pitch + (1.5 - pitch) * -side : pitch * (1 - side));
