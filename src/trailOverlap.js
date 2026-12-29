import * as THREE from 'three';

// "When trails overlap": what happens where a new mark crosses an older one (uTrailBlend).
//
// A pen covers most of its own mark again every frame, so blending the plain way would burn out to
// white or flicker at once. Instead each spot counts one overlap per visit: when a mark arrives, the
// color already there is remembered as "under", and while the mark is there the spot shows under and
// mark combined. The visit ends when the mark thins out; the next one that comes in is a new overlap.
// Three passes, only while a mode is on:
//   1. marks: this frame's marks alone, on nothing (alpha = how solid the mark is)
//   2. under: the remembered color, and in alpha how solid the visit is (see "Visits" below)
//   3. picture: the trail picture itself, in the visualizer's own trail buffers

/** Seconds for a finished visit to run out, so a spot can't count overlaps many times a second. */
const FREE_SECONDS = 0.5;

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const COMMON = `
varying vec2 vUv;
uniform sampler2D uMarks;
uniform sampler2D uUnder;
uniform sampler2D uPrev;
`;

// Visits: under.a holds two things. From 0.5 up a mark is here, and the rest is the most solid it has
// been. Below 0.5 it is leaving, and the rest runs down toward how solid the mark still is. A mark
// that gets clearly more solid than that is a new visit.
const UNDER_FRAG = `${COMMON}
uniform float uRunOut;
uniform vec2 uTexel;
const float MARGIN = 0.12;

// The middle value of a spot and its four neighbors. Without it, single pixels that counted one
// overlap more or less than the rest add up to noise after a few minutes. Edges stay sharp.
vec3 calmPixel(vec2 uv) {
  vec3 a = texture2D(uPrev, uv).rgb;
  vec3 b = texture2D(uPrev, uv + vec2(uTexel.x, 0.0)).rgb;
  vec3 c = texture2D(uPrev, uv - vec2(uTexel.x, 0.0)).rgb;
  vec3 d = texture2D(uPrev, uv + vec2(0.0, uTexel.y)).rgb;
  vec3 e = texture2D(uPrev, uv - vec2(0.0, uTexel.y)).rgb;
  vec3 f = max(min(b, c), min(d, e));
  vec3 g = min(max(b, c), max(d, e));
  return max(min(f, g), min(max(f, g), a));
}

void main() {
  float mark = texture2D(uMarks, vUv).a;
  vec4 under = texture2D(uUnder, vUv);
  bool here = under.a > 0.5;
  float level = here ? (under.a - 0.504) / 0.496 : under.a / 0.496;
  if (here) {
    if (mark < level - MARGIN) here = false;
    else level = max(level, mark);
  } else if (mark > level + MARGIN || (level < 0.02 && mark > 0.02)) {
    here = true;
    level = mark;
    under.rgb = calmPixel(vUv);
  } else {
    level = max(level - uRunOut, min(level, mark));
  }
  gl_FragColor = vec4(under.rgb, here ? 0.504 + 0.496 * level : 0.496 * level);
}`;

const PICTURE_FRAG = `${COMMON}
uniform float uMode;
uniform float uDecay;
uniform float uGhost;
uniform vec3 uBackground;

// How solid a mark is after a few frames in one place: Normal trails paint see-through marks over
// themselves every frame too.
float solid(float a) {
  float gap = 1.0 - a;
  return 1.0 - gap * gap * gap * gap * gap * gap;
}

float peak(vec3 c) {
  return max(max(c.r, c.g), c.b);
}

vec3 toHsv(vec3 c) {
  float v = peak(c);
  float d = v - min(min(c.r, c.g), c.b);
  float h = 0.0;
  if (d > 1e-4) {
    if (v == c.r) h = (c.g - c.b) / d;
    else if (v == c.g) h = 2.0 + (c.b - c.r) / d;
    else h = 4.0 + (c.r - c.g) / d;
  }
  return vec3(fract(h / 6.0), d / max(v, 1e-4), v);
}

vec3 fromHsv(vec3 c) {
  vec3 p = clamp(abs(fract(c.x + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return c.z * mix(vec3(1.0), p, c.y);
}

// Glow and Lighten only ever get brighter, and a lobby screen runs for days: where the paint has
// turned white, the next mark starts over. (Deepen and Multiply start over by themselves at black.)
vec3 startOver(vec3 color, vec3 under, vec3 mark) {
  return mix(color, mark, smoothstep(0.8, 0.95, min(min(under.r, under.g), under.b)));
}

vec3 combine(vec3 under, vec3 mark) {
  if (uMode < 1.5) {
    // Glow: light adds up; past full brightness it turns whiter instead of changing color.
    vec3 sum = under + mark * 0.55;
    float p = max(peak(sum), 1.0);
    return startOver(mix(sum / p, vec3(1.0), min((p - 1.0) * 0.4, 1.0)), under, mark);
  }
  if (uMode < 2.5) {
    // Color shift: halfway between the two colors on the color wheel, then a sixth further round.
    // Always starting half from the new mark keeps small errors from piling up. White gets a color.
    vec3 u = toHsv(under);
    vec3 m = toHsv(mark);
    float from = m.y > 0.12 ? m.x : 0.5;
    float apart = u.y > 0.12 ? fract(u.x - from + 0.5) - 0.5 : 0.0;
    return fromHsv(vec3(fract(from + apart * 0.5 + 0.1667), max(m.y, 0.7), max(u.z, m.z)));
  }
  if (uMode < 3.5) {
    // Deepen: a richer, darker step down from the color below, tinted by the new mark.
    vec3 c = mix(under, mark * peak(under) / max(peak(mark), 0.05), 0.3);
    float gray = dot(c, vec3(0.299, 0.587, 0.114));
    return max(mix(vec3(gray), c, 1.35), 0.0) * 0.62;
  }
  // Invert: the new mark in its opposite color. (Flipping the color below instead ends up gray.)
  if (uMode < 4.5) return clamp(1.0 - mark, 0.0, 1.0);
  if (uMode < 5.5) return startOver(max(under, mark), under, mark);
  // Multiply: like two inks, a little lighter so saturated colors don't go straight to black.
  return under * mix(mark, vec3(1.0), 0.2);
}

void main() {
  vec4 marks = texture2D(uMarks, vUv);
  vec4 under = texture2D(uUnder, vUv);
  vec3 prev = texture2D(uPrev, vUv).rgb;
  if (marks.a > 0.003 && under.a > 0.5 && marks.a >= (under.a - 0.504) / 0.496 - 0.015) {
    float mark = solid(marks.a);
    vec3 color = marks.rgb / marks.a;
    // Nothing was painted here yet: a plain mark.
    float painted = smoothstep(0.05, 0.16, peak(abs(under.rgb - uBackground)));
    if (painted > 0.0) color = mix(color, combine(under.rgb, color), painted);
    // Half inverted is gray, so Invert is all or nothing.
    if (uMode > 3.5 && uMode < 4.5 && painted > 0.5) mark = step(0.5, mark);
    gl_FragColor = vec4(mix(under.rgb, color, mark), 1.0);
    return;
  }
  if (uDecay < 1.0) {
    vec3 off = prev - uBackground;
    if (uGhost < 0.5 || peak(abs(off)) > 0.11) {
      prev -= sign(off) * min(max(abs(off) * (1.0 - uDecay), vec3(1.0 / 255.0)), abs(off));
    }
  }
  gl_FragColor = vec4(prev, 1.0);
}`;

function makeTarget(width, height) {
  return new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
}

export class TrailOverlap {
  constructor(renderer) {
    this.renderer = renderer;
    this.targets = null;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniforms = {
      uMarks: { value: null },
      uUnder: { value: null },
      uPrev: { value: null },
      uRunOut: { value: 0 },
      uTexel: { value: new THREE.Vector2() },
      uMode: { value: 1 },
      uDecay: { value: 1 },
      uGhost: { value: 0 },
      uBackground: { value: new THREE.Color(0) },
    };
    const material = (fragmentShader) => new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false,
    });
    this.underMaterial = material(UNDER_FRAG);
    this.pictureMaterial = material(PICTURE_FRAG);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.underMaterial);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
  }

  /** Make the buffers the same size as the trail buffers; they start empty. */
  ensureTargets(width, height) {
    if (this.targets) return;
    this.targets = { marks: makeTarget(width, height), under: [makeTarget(width, height), makeTarget(width, height)] };
    this.uniforms.uTexel.value.set(1 / width, 1 / height);
    this.clear();
  }

  /** Forget the visits in progress (the picture itself is the visualizer's). */
  clear() {
    if (!this.targets) return;
    for (const target of this.targets.under) this.clearTarget(target);
    this.renderer.setRenderTarget(null);
  }

  clearTarget(target) {
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  render({ mode, prev, next, decay, ghost, background, dt, drawMarks }) {
    this.ensureTargets(prev.width, prev.height);
    const { marks, under } = this.targets;
    const u = this.uniforms;
    this.clearTarget(marks);
    this.renderer.autoClear = false;
    drawMarks(marks);

    u.uMarks.value = marks.texture;
    u.uPrev.value = prev.texture;
    // At least one step of the buffer per frame, or the visit would never end.
    u.uRunOut.value = Math.max(dt / FREE_SECONDS, 2 / 255);
    u.uUnder.value = under[0].texture;
    this.draw(this.underMaterial, under[1]);

    u.uUnder.value = under[1].texture;
    u.uMode.value = mode;
    u.uDecay.value = decay;
    u.uGhost.value = ghost;
    u.uBackground.value.copy(background);
    this.draw(this.pictureMaterial, next);
    under.reverse();

    this.renderer.autoClear = true;
    this.renderer.setClearColor(background, 1);
  }

  /** Free the buffers (mode back to Normal, or a new size). */
  dispose() {
    if (!this.targets) return;
    this.targets.marks.dispose();
    this.targets.under.forEach((target) => target.dispose());
    this.targets = null;
  }

  destroy() {
    this.dispose();
    this.underMaterial.dispose();
    this.pictureMaterial.dispose();
    this.quad.geometry.dispose();
  }
}
