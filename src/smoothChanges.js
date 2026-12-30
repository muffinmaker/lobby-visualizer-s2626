// "Smooth changes" in each section: a new value is reached little by little, as if someone dragged
// the slider there slowly, instead of at once. It is about how the menu behaves, not about the look,
// so it is remembered in this browser and is not part of presets, share links, Randomize or drift.
// It is on in every section until someone turns it off.
import * as THREE from 'three';

// The -2: everything starts smooth once, also where the old normal setting (off) was stored.
const STORAGE_KEY = 'lobby-smooth-changes-2';
/** 1.5 seconds for a whole slider: no jumps, and still quick enough to try things. */
export const SMOOTH_SPEED_DEFAULT = 85;
/** At Change speed 0 a slider needs this long from end to end: one step in 0.1 seconds. */
const SLOWEST_SECONDS = 10;
/** A blend with a still of the old picture looks frozen if it takes longer than this. */
const LONGEST_DISSOLVE = 2;
/** Up to this many steps (mirror slices, petals...) every step is blended into the next one. */
const FEW_STEPS = 30;

/** Change speed (0-100) to the seconds a slider takes from one end to the other. 100 is at once. */
export function sweepSeconds(speed) {
  return SLOWEST_SECONDS * (1 - Math.max(0, Math.min(100, speed)) / 100);
}

export function dissolveSeconds(seconds) {
  return Math.min(LONGEST_DISSOLVE, seconds);
}

/** Settings that go through in-between values. Everything else is a choice: there is nothing between two entries. */
const NUMBER_KINDS = new Set([undefined, 'count', 'zoom', 'speed', 'rgb', 'trailDecay', 'flowPoint', 'particles']);
export function isChoice(spec) {
  return !NUMBER_KINDS.has(spec?.kind);
}

/** Choices, and counts with so few steps that you see each one: these change in one blend. */
export function changesInSteps(spec) {
  return isChoice(spec) || (spec?.kind === 'count' && spec.max - spec.min <= FEW_STEPS);
}

/** { [section]: { on, speed } } */
export function loadSmoothSections() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    return Object.fromEntries(Object.entries(stored).map(([id, { on, speed }]) => [id, {
      on: on !== false,
      speed: speed >= 0 && speed <= 100 ? Number(speed) : SMOOTH_SPEED_DEFAULT,
    }]));
  } catch {
    return {};
  }
}

export function saveSmoothSections(sections) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sections));
  } catch {
    /* ignore */
  }
}

/** Slider values on their way to where the menu already is. Works in slider steps. */
export class SettingGlides {
  constructor() {
    this.glides = new Map();
  }

  get active() {
    return this.glides.size > 0;
  }

  start(key, spec, from, to, seconds) {
    const range = (spec.max - spec.min) || 1;
    const whole = spec.kind === 'count';
    this.glides.set(key, {
      at: this.glides.get(key)?.at ?? from,
      to,
      perSecond: range / seconds,
      whole,
      blendSteps: whole && range <= FEW_STEPS,
    });
  }

  clear() {
    this.glides.clear();
  }

  /** The values to show now. A glide ends when something else (a preset, drift, music) sets that value. */
  overlay(values) {
    if (!this.active) return values;
    const shown = { ...values };
    for (const [key, glide] of this.glides) {
      if (values[key] === undefined) continue;
      if (values[key] !== glide.to) this.glides.delete(key);
      else shown[key] = glide.whole ? Math.round(glide.at) : glide.at;
    }
    return shown;
  }

  /** Move on. Returns how long to blend when a setting with few steps took one, else 0. */
  update(dt) {
    let blend = 0;
    for (const [key, glide] of this.glides) {
      const before = Math.round(glide.at);
      const left = glide.to - glide.at;
      const step = glide.perSecond * dt;
      glide.at = Math.abs(left) <= step ? glide.to : glide.at + Math.sign(left) * step;
      if (glide.blendSteps && Math.round(glide.at) !== before) {
        blend = Math.max(blend, dissolveSeconds(Math.max(0.3, 1 / glide.perSecond)));
      }
      // The last value is still sent: applying values without this key's glide does that.
      if (glide.at === glide.to) this.glides.delete(key);
    }
    return blend;
  }
}

/** Fades a still of the old picture out over the new one, for changes that have nothing in between. */
export class PictureDissolve {
  constructor(renderer, camera, geometry) {
    this.renderer = renderer;
    this.camera = camera;
    this.targets = [];
    this.left = 0;
    this.seconds = 1;
    this.scene = new THREE.Scene();
    this.material = new THREE.ShaderMaterial({
      uniforms: { uStill: { value: null }, uAmount: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uStill;
        uniform float uAmount;
        varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(texture2D(uStill, vUv).rgb, uAmount);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(geometry, this.material));
  }

  get active() {
    return this.left > 0;
  }

  /** Have the shader that draws a still built before the first one is needed (src/warmUp.js). */
  prepare(warmUp) {
    const [mesh] = this.scene.children;
    warmUp.build(mesh, { vertexShader: this.material.vertexShader, fragmentShader: this.material.fragmentShader }, { toScreen: true });
  }

  /** Take at least this long over the still that is there. */
  extend(seconds) {
    if (seconds <= this.left) return;
    this.left = seconds;
    this.seconds = seconds;
  }

  /** Keep what is on screen now (drawPicture draws it again into a target) and start fading it out. */
  start(seconds, drawPicture) {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const [old, spare] = this.targets;
    const target = spare ?? new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false });
    drawPicture(target);
    if (this.active) this.drawOver(target); // a blend that is still going on is part of the picture
    this.targets = old ? [target, old] : [target];
    this.material.uniforms.uStill.value = target.texture;
    this.left = seconds;
    this.seconds = seconds;
  }

  /** Draw the rest of the old picture over the new one. */
  draw(dt) {
    if (!this.active) return;
    this.left -= dt;
    if (this.active) this.drawOver(null);
    else this.stop();
  }

  drawOver(target) {
    const t = this.left / this.seconds;
    this.material.uniforms.uAmount.value = t * t * (3 - 2 * t);
    const { autoClear } = this.renderer;
    this.renderer.autoClear = false;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = autoClear;
  }

  /** Stop and give the memory back. */
  stop() {
    this.left = 0;
    for (const target of this.targets) target.dispose();
    this.targets = [];
    this.material.uniforms.uStill.value = null;
  }

  dispose() {
    this.stop();
    this.material.dispose();
  }
}
