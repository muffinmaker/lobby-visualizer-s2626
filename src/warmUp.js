import * as THREE from 'three';

// A visual that comes on for the first time needs its shader built, and the graphics card can take a tenth of a
// second for that: one visible hitch. A show knows what comes next, so it has it built a few seconds before, in the
// background, while the old look is still on. When the look starts, three.js finds the finished program and uses it.
//
// It builds a copy: the materials themselves are only touched when their look is really there.

const KEEP = 10; // copies whose programs stay ready; a material that is in use keeps its own

export class WarmUp {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.Camera();
    // Pictures are drawn into a target first, and that is part of what a program is built for.
    this.target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.ready = []; // { key, material }, the newest last
  }

  /**
   * mesh: what it will be drawn with. texts: { vertexShader, fragmentShader } of the look to come.
   * toScreen: drawn on the screen and not into a target. again: also when the look on screen has it already,
   * because it is about to be drawn somewhere else.
   */
  build(mesh, texts, { toScreen = false, again = false } = {}) {
    const key = `${mesh.uuid} ${toScreen}\n${texts.vertexShader}\n${texts.fragmentShader}`;
    const { material } = mesh;
    if (!again && material.vertexShader === texts.vertexShader && material.fragmentShader === texts.fragmentShader
      && this.renderer.properties.get(material).currentProgram) return;
    if (this.ready.some((each) => each.key === key)) return;
    const copy = new THREE.ShaderMaterial({
      ...texts,
      uniforms: material.uniforms,
      defines: material.defines,
      transparent: material.transparent,
      blending: material.blending,
      depthTest: material.depthTest,
      depthWrite: material.depthWrite,
    });
    const stand = mesh.isPoints ? new THREE.Points(mesh.geometry, copy) : new THREE.Mesh(mesh.geometry, copy);
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(toScreen ? null : this.target);
    try {
      this.renderer.compile(stand, this.camera);
    } finally {
      this.renderer.setRenderTarget(before);
    }
    this.ready.push({ key, material: copy });
    if (this.ready.length > KEEP) this.ready.shift().material.dispose();
  }
}
