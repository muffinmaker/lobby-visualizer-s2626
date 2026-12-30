// Echo: every picture leaves copies of itself behind that grow or shrink, turn, change color and fade. On all
// visuals and their layers, before the camera, mirrors and other effects.
//
// The copies are drawn from the copies of the frame before, at half size: soft, and light to draw. The lighter
// of old and new shows, so an echo is never brighter than the picture that left it. Everything goes by the
// clock and not by the frame, so it looks the same on a slow and a fast screen.
import * as THREE from 'three';

const SHORTEST = 0.12; // seconds until a copy is about gone, at the lowest and the highest setting
const LONGEST = 3.5;
const GROWS = 0.9; // doublings a second at the ends of In or out
const TURNS = 1.2; // radians a second at the ends of Turn
const LIGHT = 0.75; // the copies are a little darker, so the picture itself stays in front
const HUES = 2.2; // radians round the color wheel a second

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// As bright as the brighter one, in a color between the two. (The most red, green and blue of both would turn to
// white, and a plain mix would make every copy darker each frame.)
const LIGHTER = `
float light(vec3 c) { return max(c.r, max(c.g, c.b)); }
vec3 lighter(vec3 now, vec3 old) {
  float a = light(now);
  float b = light(old);
  vec3 color = mix(now, old, smoothstep(-0.15, 0.15, b - a));
  return color * max(a, b) / max(light(color), 1e-4);
}`;

const COPIES_FRAG = `
uniform sampler2D uNow;
uniform sampler2D uOld;
uniform mat2 uMove;
uniform mat3 uHue;
uniform float uAspect;
uniform float uKeep;
varying vec2 vUv;
${LIGHTER}
void main() {
  vec2 p = uMove * ((vUv - 0.5) * vec2(uAspect, 1.0));
  vec2 q = p / vec2(uAspect, 1.0) + 0.5;
  vec2 inside = step(vec2(0.0), q) * step(q, vec2(1.0));
  // The small step makes sure that a copy ends, instead of staying as a faint gray.
  vec3 old = max(uHue * texture2D(uOld, q).rgb * uKeep - 0.0006, 0.0) * inside.x * inside.y;
  gl_FragColor = vec4(lighter(texture2D(uNow, vUv).rgb, old), 1.0);
}`;

const LAY_FRAG = `
uniform sampler2D uNow;
uniform sampler2D uOld;
uniform float uAmount;
varying vec2 vUv;
${LIGHTER}
void main() {
  vec3 now = texture2D(uNow, vUv).rgb;
  gl_FragColor = vec4(lighter(now, texture2D(uOld, vUv).rgb * uAmount), 1.0);
}`;

/** Turns colors round the gray axis: the same as a hue shift, and never brighter on average. */
function hueMatrix(out, angle) {
  const c = Math.cos(angle);
  const a = (1 - c) / 3;
  const b = Math.sin(angle) * Math.sqrt(1 / 3);
  return out.set(c + a, a - b, a + b, a + b, c + a, a - b, a - b, a + b, c + a);
}

export class Echo {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
      uniforms: { uNow: { value: null }, uOld: { value: null }, ...uniforms },
      vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false,
    });
    this.copies = pass(COPIES_FRAG, {
      uMove: { value: [1, 0, 0, 1] }, uHue: { value: new THREE.Matrix3() }, uAspect: { value: 1 }, uKeep: { value: 0 },
    });
    this.lay = pass(LAY_FRAG, { uAmount: { value: 0 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copies);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.old = null;
  }

  makeTargets(width, height) {
    const w = Math.max(2, Math.round(width / 2));
    const h = Math.max(2, Math.round(height / 2));
    if (this.out?.width === width && this.out.height === height) return;
    this.release();
    const make = (wide, high, type) => new THREE.WebGLRenderTarget(wide, high, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type,
    });
    this.old = make(w, h, THREE.HalfFloatType);
    this.next = make(w, h, THREE.HalfFloatType);
    this.out = make(width, height, THREE.UnsignedByteType);
    for (const target of [this.old, this.next]) this.draw(null, target);
  }

  draw(material, target) {
    this.renderer.setRenderTarget(target);
    if (!material) {
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.clear();
      return;
    }
    this.quad.material = material;
    this.renderer.render(this.scene, this.camera);
  }

  /** settings: the shader values of the four sliders. Gives the picture with its echo. */
  render(texture, { uFxEcho: long, uFxEchoZoom: grow, uFxEchoTurn: turn, uFxEchoColor: hue }, dt) {
    const { width, height } = this.renderer.domElement;
    this.makeTargets(width, height);
    const seconds = SHORTEST * (LONGEST / SHORTEST) ** long;
    const back = 2 ** (-grow * GROWS * dt);
    const angle = -turn * TURNS * dt;
    const c = Math.cos(angle) * back;
    const s = Math.sin(angle) * back;
    const { uniforms } = this.copies;
    uniforms.uNow.value = texture;
    uniforms.uOld.value = this.old.texture;
    uniforms.uMove.value = [c, s, -s, c];
    hueMatrix(uniforms.uHue.value, hue * HUES * dt);
    uniforms.uAspect.value = width / height;
    uniforms.uKeep.value = 0.05 ** (dt / seconds); // a twentieth is left after that time
    this.draw(this.copies, this.next);
    [this.old, this.next] = [this.next, this.old];
    this.lay.uniforms.uNow.value = texture;
    this.lay.uniforms.uOld.value = this.old.texture;
    this.lay.uniforms.uAmount.value = LIGHT * Math.min(1, long * 10); // comes in gently at the start of the slider
    this.draw(this.lay, this.out);
    return this.out.texture;
  }

  /** While it is off it takes no memory. */
  release() {
    for (const key of ['old', 'next', 'out']) {
      this[key]?.dispose();
      this[key] = null;
    }
  }

  dispose() {
    this.release();
    this.copies.dispose();
    this.lay.dispose();
    this.quad.geometry.dispose();
  }
}
