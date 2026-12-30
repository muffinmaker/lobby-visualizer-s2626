import * as THREE from 'three';

// Looking ahead: a visual that walks along every pixel's line of sight until it meets something
// (Crystal Cave) spends most of its time crossing empty air. So a tiny picture is drawn first,
// with one pixel for each block of 8 × 8, that only says how far that whole block can see through empty
// air. The real picture then starts its walk from there. It looks the same, with far fewer steps.
//
// To use it in a visual: put LOOK_AHEAD_GLSL in its fragment shader, and
//   #ifdef AHEAD   void main() { … gl_FragColor = aheadPack(t, t2); }   #else   the normal main()   #endif
// - In the AHEAD main, aheadUv() is the middle of the block. Walk with steps that are safe for every
//   line in the block: they spread out from the middle one by AHEAD_SPREAD × (one pixel) × distance.
// - It has room for two distances: the line of sight itself, and one more (the mirror in the lake), or 0.
// - In the normal main, aheadStart() and aheadStart2() are where to start from (0 = nothing to skip).
// - Only for shapes whose distance is a true one. Tunnel's is not: its bent walls show swirls that come
//   from the steps themselves, and those change when the walk starts elsewhere.
// - AHEAD_FAR must be defined before it: the greatest distance that counts.

const BLOCK = 8;

export const LOOK_AHEAD_GLSL = /* glsl */ `
uniform vec2 uAheadSize; // size of the real picture, in pixels
#define AHEAD_SPREAD ${(BLOCK * Math.SQRT1_2 + 0.5).toFixed(3)} // from the middle of a block to its corner, in pixels
#ifdef AHEAD
vec2 aheadUv() { return gl_FragCoord.xy * ${BLOCK}.0 / uAheadSize; }
vec2 aheadHalf(float t) {
  float n = floor(clamp(t / AHEAD_FAR, 0.0, 1.0) * 65535.0);
  float high = floor(n / 256.0);
  return vec2(high, n - high * 256.0) / 255.0;
}
vec4 aheadPack(float t, float t2) { return vec4(aheadHalf(t), aheadHalf(t2)); }
#else
uniform sampler2D uAhead;
float aheadRead(vec2 n) {
  n = floor(n * 255.0 + 0.5);
  return (n.x * 256.0 + n.y) / 65535.0 * AHEAD_FAR;
}
float aheadStart() { return aheadRead(texelFetch(uAhead, ivec2(gl_FragCoord.xy) / ${BLOCK}, 0).xy); }
float aheadStart2() { return aheadRead(texelFetch(uAhead, ivec2(gl_FragCoord.xy) / ${BLOCK}, 0).zw); }
#endif
`;

export class LookAhead {
  constructor(renderer, material, fragment) {
    this.renderer = renderer;
    this.size = new THREE.Vector2(1, 1);
    this.target = null;
    this.uniforms = material.uniforms;
    this.uniforms.uAhead = { value: null };
    this.uniforms.uAheadSize = { value: this.size };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, // the visual's own, so always the same settings
      defines: { AHEAD: 1 },
      vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position, 1.0); }',
      fragmentShader: `#include <common>\nvarying vec2 vUv;\n${fragment.replace(/\bvarying vec2 vUv;\s*/g, '')}`,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.camera = new THREE.Camera();
  }

  render() {
    const { renderer } = this;
    renderer.getDrawingBufferSize(this.size);
    const width = Math.ceil(this.size.x / BLOCK);
    const height = Math.ceil(this.size.y / BLOCK);
    if (!this.target) {
      this.target = new THREE.WebGLRenderTarget(width, height, {
        minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
      });
      this.uniforms.uAhead.value = this.target.texture;
    }
    this.target.setSize(width, height); // does nothing when it already has this size
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(before);
  }

  /** Give the memory back while the visual is not on screen. */
  release() {
    this.target?.dispose();
    this.target = null;
    this.uniforms.uAhead.value = null;
  }

  dispose() {
    this.release();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
