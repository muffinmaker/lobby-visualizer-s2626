import { Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget, Camera } from 'three';


// Clicks and taps that set something off in the visual itself: Fireworks shoots a rocket to the spot,
// Life drops a seed bomb, Rainy Window gets a big drop. (The ripple that also runs over the finished
// picture is separate: addRipple in Visualizer.js.)
//
// To let a visual react, do one of two things. Visualizer.js finds it by itself, also as a layer:
// - put TAPS_GLSL in its vertex or fragment shader and draw something for every tap in uTaps, or
// - if it has a simulation, give that a method tap(x, y, size, calm, uniforms). x and y are 0–1
//   across the visual's own picture, y up, before its own zoom and pan.
// Then name it in TAP_ACTIONS, for the help text.

export const MAX_TAPS = 10; // the size of uTaps in the shaders
const CROWD = 7; // with more than this, the oldest fade out early
const TAP_SECONDS = 7; // whatever a tap does must be over by then
const CALM_PACE = 0.5;
const CALM_GAP = 0.6; // seconds between two taps that count while Calm is on

/**
 * uTaps[i]: xy = the spot in the visual's own picture, from the middle, in picture heights (y up),
 * before its own zoom and pan; z = seconds since the tap; w = 1, or less when it has to leave early.
 * uTapSize: the Click action slider, 1 is normal.
 */
export const TAPS_GLSL = `
uniform vec4 uTaps[${MAX_TAPS}];
uniform int uTapCount;
uniform float uTapSize;
`;

/** The visuals that do something of their own, and what. */
const TAP_ACTIONS = {
  Fireworks: 'shoots a rocket to that spot',
  Life: 'drops a seed bomb',
  'Cyclic and Reaction': 'start a new pattern there',
  'Crystal 2D': 'starts a new crystal',
  'Flow Field': 'blows the dots away',
  Metaballs: 'adds a ball',
  Particles: 'pushes the particles away',
  'Spiro Marble': 'lets a drop of paint fall',
  Aurora: 'sends a shooting star',
  Water: 'throws a stone in',
  'Rainy Window': 'puts a big drop on the glass',
  Jellyfish: 'blows bubbles and scares them a little',
  'Code Rain': 'sends a wave of light through the letters',
  Smoke: 'blows a puff of smoke',
  'Sky Gardens': 'lets a flock of birds fly up',
  'Sun Window': 'sends a ring of light through the glass',
  'Garden Town': 'lights the lamps, plot by plot',
};
export const TAP_HELP = `What a click or tap sets off in the visual itself. ${
  Object.entries(TAP_ACTIONS).map(([name, does]) => `${name} ${does}`).join(', ')
}. Other visuals only get the ripple. 50 is normal, higher is bigger, 0 is off.`;

export const usesTaps = (shader) => [shader.vertex, shader.fragment].some((source) => /uniform\s+vec4\s+uTaps\b/.test(source ?? ''));

/** The taps that are still going on, in the uniforms that every visual shares. */
export class Taps {
  constructor() {
    this.list = [];
    this.uniforms = {
      uTaps: { value: Array.from({ length: MAX_TAPS }, () => new Vector4(0, 0, 99, 0)) },
      uTapCount: { value: 0 },
      uTapSize: { value: 1 },
    };
    this.sinceLast = 99;
  }

  /** x and y as in uTaps. False when it does not count: Calm holds back a quick row of taps. */
  add(x, y, calm) {
    if (calm && this.sinceLast < CALM_GAP) return false;
    this.sinceLast = 0;
    this.list.push({ x, y, age: 0, here: 1 });
    return true;
  }

  clear() {
    this.list = [];
    this.upload();
  }

  update(dt, size, calm) {
    this.sinceLast += dt;
    if (size > 0) this.uniforms.uTapSize.value = size;
    if (!this.list.length) return;
    this.list.forEach((tap, i) => {
      tap.age += dt * (calm ? CALM_PACE : 1);
      if (tap.here < 1 || i < this.list.length - CROWD) tap.here -= dt / 0.4;
    });
    this.list = this.list.filter((tap) => tap.here > 0 && tap.age < TAP_SECONDS).slice(-MAX_TAPS);
    this.upload();
  }

  upload() {
    const { uTaps, uTapCount } = this.uniforms;
    uTapCount.value = this.list.length;
    this.list.forEach(({ x, y, age, here }, i) => uTaps.value[i].set(x, y, age, here));
  }
}

// "Stand out in 3D" moves the picture too, by how bright it is, so it needs the picture itself.
const STAND_OUT = 'vec3 standOut(';
const FINDER_VERT = 'void main() { gl_Position = vec4(position, 1.0); }';

/** Runs the final pass's own camera code for one point, so it can never disagree with the picture. */
const finderFrag = (postGlsl) => `
uniform float uTime;
${postGlsl}
${postGlsl.includes(STAND_OUT) ? 'uniform sampler2D uMap;' : ''}
uniform vec2 uAt;
vec2 split(float v) {
  float n = floor(clamp(v, 0.0, 1.0) * 65535.0 + 0.5);
  return vec2(floor(n / 256.0), mod(n, 256.0)) / 255.0;
}
void main() {
  vec2 uv = uAt;
  if (uFxCrt > 0.001 || uFxVhs > 0.001) retroBend(uv);
  uv = cameraUv(uv);
  ${postGlsl.includes(STAND_OUT) ? 'if (uFx3dBuild > 0.5) standOut(uMap, uv, uEye);' : ''}
  // Past the edges, the same as in sampleFold.
  if (uFxBorder < 0.5) uv = foldUv(uv);
  else if (uFxBorder < 1.5) uv = fract(uv);
  gl_FragColor = vec4(split(uv.x), split(uv.y));
}`;

/**
 * Which spot of the picture is shown at a spot on the screen. Zoom, spin, mirrors and 3D shapes all
 * move the picture around, and they are worked out on the graphics card, so this asks there.
 */
export class SpotFinder {
  constructor(renderer, postGlsl, postUniforms) {
    this.renderer = renderer;
    this.at = new Vector2();
    this.material = new ShaderMaterial({
      uniforms: { ...postUniforms, uAt: { value: this.at } }, // the same objects, so always up to date
      vertexShader: FINDER_VERT,
      fragmentShader: `#include <common>\n${finderFrag(postGlsl)}`,
      depthTest: false,
      depthWrite: false,
    });
    this.target = new WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.scene = new Scene();
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.camera = new Camera();
    this.bytes = new Uint8Array(4);
  }

  /** Build the shader in the background, so the first click does not have to wait for it. */
  warmUp() {
    this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
  }

  /** x, y and the answer: 0–1, y up. */
  find(x, y) {
    this.at.set(x, y);
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(this.target, 0, 0, 1, 1, this.bytes);
    this.renderer.setRenderTarget(before);
    const [a, b, c, d] = this.bytes;
    return { x: (a * 256 + b) / 65535, y: (c * 256 + d) / 65535 };
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
