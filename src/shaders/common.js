// Pieces of shader that several visuals share.

/** The vertex shader of a picture that fills the whole screen. */
export const FLAT_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

/** The settings nearly every visual reads. */
export const LOOK_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform float uZoom;
uniform float uPanX;
uniform float uPanY;
uniform float uBrightness;
uniform float uSaturation;
uniform float uBloom;
uniform float uPalette;
uniform float uAspect;
`;

export const STAR_GLSL = /* glsl */ `
float sdStar(vec2 p, float r) {
  // Five points: every 72 degrees the same half point, mirrored.
  const float an = 0.6283185;
  const vec2 acs = vec2(0.8090170, 0.5877853);
  const vec2 ecs = vec2(0.5, 0.8660254);
  float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
  p = length(p) * vec2(cos(bn), abs(sin(bn)));
  p -= r * acs;
  p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / ecs.y);
  return length(p) * sign(p.x);
}
`;
