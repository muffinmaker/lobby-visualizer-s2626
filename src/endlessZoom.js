// Endless zoom: the picture has a window in its middle, in that window is the next picture, in that one
// another, and the view sinks into them (or rises out of them) without ever arriving.
//
// The pages are the visuals in the mixer: the main one first, then each layer, then the first again. With one
// visual it lies in itself. Landscape, City and Water are not pages: they stay on the main visual's page.
//
// Every page has a depth d: 0 fills the screen exactly, 1 is one step deeper, below 0 it has grown past the
// edges. All that a page shows (size, turn, how open its window is) follows from d alone, so nothing can jump
// when the page on top is swapped for the next one. To keep it light, no more than two visuals are drawn a
// frame: with three or more, the next window appears only once the last one fills the screen.
import * as THREE from 'three';

export const ZOOM_MAIN = 'main';
const INWARD = 1;
/** What a page belongs to with "What sinks in" on All together. */
export const TOGETHER = 1;
const MAX_DEPTH = 6; // the loop in the shader
const START_SECONDS = 1.2; // it starts, stops and turns around gently
const SHAPES = { round: 0, frame: 1, diamond: 2, flower: 3, cloud: 4, melt: 5 };

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const COPY_FRAG = `
uniform sampler2D uMap;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.0); }`;

const ZOOM_FRAG = `
uniform sampler2D uPageA;
uniform sampler2D uPageB;
uniform sampler2D uSmallA; // half as big, with ever smaller copies: a page far away would flicker without
uniform sampler2D uSmallB;
uniform vec2 uLight; // each page's fader
uniform float uAspect;
uniform float uHeight; // in pixels
uniform float uInto; // 0-1: how far the page on top has grown
uniform float uStep; // doublings from one page to the next
uniform float uDepth; // how many pages deep it goes
uniform float uTwist;
uniform float uShape;
uniform float uSoft;
uniform float uShade;
uniform float uCorner; // how far the corners are, in window sizes
varying vec2 vUv;

vec3 page(float odd, vec2 q, float scale) {
  vec2 uv = q / vec2(uAspect, 1.0) + 0.5;
  uv = 1.0 - abs(1.0 - mod(uv, 2.0)); // past its edges a page is mirrored
  float far = -log2(scale);
  vec3 color = odd < 0.5 ? texture2D(uPageA, uv).rgb : texture2D(uPageB, uv).rgb;
  if (far > 0.0) {
    float lod = max(far - 1.0, 0.0);
    vec3 small = odd < 0.5 ? textureLod(uSmallA, uv, lod).rgb : textureLod(uSmallB, uv, lod).rgb;
    color = mix(color, small, min(far, 1.0));
  }
  return color * (odd < 0.5 ? uLight.x : uLight.y);
}

float reach(vec2 q) {
  float unit = 0.5 * min(uAspect, 1.0);
  if (uShape < 0.5) return length(q) / unit;
  if (uShape < 1.5) return max(abs(q.x) / uAspect, abs(q.y)) * 2.0;
  if (uShape < 2.5) return (abs(q.x) + abs(q.y)) / unit;
  float a = atan(q.y, q.x);
  if (uShape < 3.5) return length(q) / unit / (0.88 + 0.12 * cos(a * 6.0));
  if (uShape < 4.5) return length(q) / unit / (0.86 + 0.08 * sin(a * 3.0 + 1.0) + 0.06 * sin(a * 7.0 + 2.6));
  return length(q) / unit;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec3 color = vec3(0.0);
  for (int i = 0; i <= ${MAX_DEPTH}; i += 1) {
    float d = float(i) - uInto;
    if (i > 0 && d >= uDepth) break;
    float scale = exp2(-d * uStep);
    float turn = uTwist * d;
    float c = cos(turn);
    float s = sin(turn);
    vec2 q = mat2(c, s, -s, c) * p / scale;
    float odd = mod(float(i), 2.0);
    if (i == 0) {
      color = page(odd, q, scale);
      continue;
    }
    // The window opens on the way, and is past the corners of the screen when its page gets there.
    float open = 1.0 - smoothstep(0.0, 0.5, d);
    float here = 1.0 - smoothstep(uDepth - 0.6, uDepth, d);
    float wide = mix(0.97, uCorner * 1.03 / (1.0 - uSoft), open);
    float r = reach(q);
    float pixel = 3.0 / (scale * min(uAspect, 1.0) * uHeight);
    // The shadow is a deeper shade of the picture's own color: only darker would be a gray ring in a light sky.
    float dark = uShade * here * (1.0 - smoothstep(wide * 0.8, wide * 1.4, r));
    if (dark > 0.0) color *= pow(clamp(color, 0.001, 1.0), vec3(1.5 * dark)) * (1.0 - 0.35 * dark);
    if (r > wide) continue;
    vec3 next = page(odd, q, scale);
    float solid = here * (1.0 - smoothstep(wide - max(wide * uSoft, pixel), wide, r));
    if (uShape > 4.5) solid *= mix(clamp(max(next.r, max(next.g, next.b)) * 1.6, 0.0, 1.0), 1.0, open);
    color = mix(color, next, solid);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const fold = (v) => 1 - Math.abs(1 - (((v % 2) + 2) % 2));

/** The same as reach() in the shader, for clicks. */
function reach(shape, x, y, aspect) {
  const unit = 0.5 * Math.min(aspect, 1);
  const far = Math.hypot(x, y) / unit;
  const a = Math.atan2(y, x);
  if (shape === SHAPES.frame) return Math.max(Math.abs(x) / aspect, Math.abs(y)) * 2;
  if (shape === SHAPES.diamond) return (Math.abs(x) + Math.abs(y)) / unit;
  if (shape === SHAPES.flower) return far / (0.88 + 0.12 * Math.cos(a * 6));
  if (shape === SHAPES.cloud) return far / (0.86 + 0.08 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7 + 2.6));
  return far;
}

/** How far out the corners of the screen can be, so an open window is sure to hide what is behind it. */
function cornerReach(shape, aspect) {
  const unit = Math.min(aspect, 1);
  if (shape === SHAPES.frame) return 1;
  if (shape === SHAPES.diamond) return (aspect + 1) / unit;
  const far = Math.hypot(aspect, 1) / unit;
  if (shape === SHAPES.flower) return far / 0.76;
  if (shape === SHAPES.cloud) return far / 0.72;
  return far;
}

export class EndlessZoom {
  constructor(renderer) {
    this.renderer = renderer;
    this.on = false;
    this.into = 0;
    this.pace = 0;
    this.pages = [];
    this.top = ZOOM_MAIN;
    this.small = [];
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();
    const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
    this.copy = pass({ uMap: { value: null } }, COPY_FRAG);
    this.material = pass({
      uPageA: { value: null },
      uPageB: { value: null },
      uSmallA: { value: null },
      uSmallB: { value: null },
      uLight: { value: new THREE.Vector2(1, 1) },
      uAspect: { value: 1 },
      uHeight: { value: 1 },
      uInto: { value: 0 },
      uStep: { value: 1.5 },
      uDepth: { value: 1 },
      uTwist: { value: 0 },
      uShape: { value: 0 },
      uSoft: { value: 0.3 },
      uShade: { value: 0 },
      uCorner: { value: 2 },
    }, ZOOM_FRAG);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copy);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /**
   * One frame on. pages: the keys of the visuals that take turns, the main one first. set: the settings as the
   * shader wants them. Returns true when the pages on screen changed in one go, and a blend has to hide that.
   */
  update(dt, pages, set) {
    const way = Math.round(set.way);
    if (!way) {
      if (this.on) this.stop();
      return false;
    }
    if (!this.on) {
      this.on = true;
      this.pace = 0;
      this.goHome = true;
    }
    if (this.goHome) {
      this.goHome = false;
      this.into = 0;
      [this.top] = pages;
      this.shown = null;
    }
    const before = this.shown;
    // A visual that was just added is the next one to come, so whoever added it sees it.
    const added = before && pages.find((page) => !this.pages.includes(page));
    if (added && pages.length > 1) {
      this.top = pages[(pages.indexOf(added) - 1 + pages.length) % pages.length];
      this.into = 0;
    }
    this.pages = pages;
    this.shape = Math.round(set.shape);
    this.step = set.step;
    this.twist = set.twist;
    this.soft = Math.max(0.01, set.soft);
    this.shade = set.shade;
    // Two visuals can take turns all the way down, with no extra work.
    this.depth = pages.length > 2 ? 1 : Math.min(MAX_DEPTH - 1, 4.2 / this.step);
    if (!pages.includes(this.top)) [this.top] = pages;
    const goal = set.speed * (way === INWARD ? 1 : -1);
    this.pace += (goal - this.pace) * (1 - Math.exp(-dt / START_SECONDS));
    this.into += (this.pace * dt) / this.step;
    let stepped = false;
    while (this.into >= 1) {
      this.into -= 1;
      this.top = this.after(this.top, 1);
      stepped = true;
    }
    while (this.into < 0) {
      this.into += 1;
      this.top = this.after(this.top, -1);
      stepped = true;
    }
    this.next = this.after(this.top, 1);
    this.shown = `${this.top} ${this.next} ${pages.length > 2}`;
    return Boolean(before) && (Boolean(added) || (!stepped && before !== this.shown));
  }

  /** Another look: start from its main visual again. */
  home() {
    this.goHome = true;
  }

  after(key, by) {
    const { pages } = this;
    return pages[(pages.indexOf(key) + by + pages.length) % pages.length];
  }

  /** The visuals that have to be drawn for this frame. */
  get needed() {
    if (!this.on) return [];
    // With three or more, the next page is not there yet at the very start of a step.
    const both = this.next !== this.top && (this.depth > 1 || this.into > 0);
    return both ? [this.top, this.next] : [this.top];
  }

  /** The spot of a click: which page is there, and where on that page. x and y: 0-1 on the whole picture. */
  find(x, y, aspect) {
    const p = [(x - 0.5) * aspect, y - 0.5];
    let hit = null;
    for (let i = 0; i <= MAX_DEPTH; i += 1) {
      const d = i - this.into;
      if (i > 0 && d >= this.depth) break;
      const scale = 2 ** (-d * this.step);
      const [c, s] = [Math.cos(this.twist * d), Math.sin(this.twist * d)];
      const q = [(c * p[0] - s * p[1]) / scale, (s * p[0] + c * p[1]) / scale];
      if (i > 0) {
        const wide = 0.97 + ((cornerReach(this.shape, aspect) * 1.03) / (1 - this.soft) - 0.97) * (1 - smooth(0, 0.5, d));
        const here = 1 - smooth(this.depth - 0.6, this.depth, d);
        if (here < 0.5 || reach(this.shape, q[0], q[1], aspect) > wide * (1 - this.soft / 2)) continue;
      }
      hit = { page: i % 2 ? this.next : this.top, x: fold(q[0] / aspect + 0.5), y: fold(q[1] + 0.5) };
    }
    return hit;
  }

  /** Lay the pages into each other. pictures: { [page]: { texture, light } } for every page in `needed`. */
  render(pictures, target) {
    const { width, height } = target;
    const u = this.material.uniforms;
    const a = pictures[this.top];
    const b = pictures[this.next] ?? a;
    const before = this.renderer.autoClear;
    this.renderer.autoClear = false;
    u.uPageA.value = a.texture;
    u.uPageB.value = b.texture;
    u.uSmallA.value = this.shrink(0, a.texture, width, height);
    u.uSmallB.value = b === a ? u.uSmallA.value : this.shrink(1, b.texture, width, height);
    u.uLight.value.set(a.light, b.light);
    u.uAspect.value = width / height;
    u.uHeight.value = height;
    u.uInto.value = this.into;
    u.uStep.value = this.step;
    u.uDepth.value = this.depth;
    u.uTwist.value = this.twist;
    u.uShape.value = this.shape;
    u.uSoft.value = this.soft;
    u.uShade.value = this.shade;
    u.uCorner.value = cornerReach(this.shape, width / height);
    this.quad.material = this.material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.autoClear = before;
    return target.texture;
  }

  shrink(index, texture, width, height) {
    const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
    this.small[index] ??= new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false,
    });
    const target = this.small[index];
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    this.copy.uniforms.uMap.value = texture;
    this.quad.material = this.copy;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    return target.texture;
  }

  /** Off: give the memory back. */
  stop() {
    this.on = false;
    for (const target of this.small) target?.dispose();
    this.small = [];
  }

  dispose() {
    this.stop();
    this.copy.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
