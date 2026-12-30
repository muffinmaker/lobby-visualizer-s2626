import * as THREE from 'three';
import { rdSupported } from './reactionDiffusion.js';

// "Melt together" and "Wet shine" for Spiro Flow (uSpiroMelt, uSpiroShine).
//
// The trail picture is read as if it were a landscape: bright paint is high, the background is low.
//   1. blur: a small soft copy (360 rows), so neighboring trails run into each other like drops
//      and an even softer one (90 rows) that makes thick trails bulge instead of lying flat
//   2. shade: cut that soft copy back to a crisp rounded shape, then light its slopes
// Only runs while one of the two sliders is above 0. The trail buffers themselves are never changed.

const ROWS = 360;
const WIDE_ROWS = 90;

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BLUR_FRAG = `
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec2 uStep;
uniform vec2 uSide;
void main() {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -4; i <= 4; i++) {
    float x = float(i);
    float w = exp(-x * x / 8.0);
    vec2 at = vUv + uStep * x;
    sum += (texture2D(uMap, at - uSide).rgb + texture2D(uMap, at + uSide).rgb) * 0.5 * w;
    total += w;
  }
  gl_FragColor = vec4(sum / total, 1.0);
}`;

const SHADE_FRAG = `
varying vec2 vUv;
uniform sampler2D uMap;
uniform sampler2D uSoft;
uniform vec2 uSoftSize;
uniform sampler2D uWide;
uniform vec2 uWideSize;
uniform vec3 uBackground;
uniform float uMelt;
uniform float uShine;
uniform float uGlints;
uniform float uClock;
uniform float uAspect;

// Smooth (bicubic) read: the soft copy is small, and plain filtering would show as facets in the shine.
vec3 smoothRead(sampler2D map, vec2 size, vec2 uv) {
  vec2 st = uv * size - 0.5;
  vec2 f = fract(st);
  st -= f;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = 1.0 - g0;
  vec2 a = (st - 0.5 + w1 / g0) / size;
  vec2 b = (st + 1.5 + w3 / g1) / size;
  return (texture2D(map, a).rgb * g0.x + texture2D(map, vec2(b.x, a.y)).rgb * g1.x) * g0.y
       + (texture2D(map, vec2(a.x, b.y)).rgb * g0.x + texture2D(map, b).rgb * g1.x) * g1.y;
}

vec3 soft(vec2 uv) {
  return smoothRead(uSoft, uSoftSize, uv);
}

float height(vec3 c) {
  vec3 d = abs(c - uBackground);
  float peak = max(max(d.r, d.g), d.b);
  // Color differences count a little too, so crossing trails stay visible as ridges.
  return peak * 0.72 + dot(d, vec3(0.299, 0.587, 0.114)) * 0.4;
}

void main() {
  vec3 raw = texture2D(uMap, vUv).rgb;
  vec3 c = soft(vUv);
  float h = height(c);
  vec2 e = 1.2 / uSoftSize;
  vec2 slope = vec2(
    height(soft(vUv + vec2(e.x, 0.0))) - height(soft(vUv - vec2(e.x, 0.0))),
    height(soft(vUv + vec2(0.0, e.y))) - height(soft(vUv - vec2(0.0, e.y))));

  vec2 w = 0.8 / uWideSize;
  vec2 bulge = vec2(
    height(smoothRead(uWide, uWideSize, vUv + vec2(w.x, 0.0))) - height(smoothRead(uWide, uWideSize, vUv - vec2(w.x, 0.0))),
    height(smoothRead(uWide, uWideSize, vUv + vec2(0.0, w.y))) - height(smoothRead(uWide, uWideSize, vUv - vec2(0.0, w.y))));
  slope = slope * 0.8 + bulge * 0.8;

  // Melted shape: the soft copy cut off at one height. Fading trails sink and get thinner.
  float body = smoothstep(0.10, 0.17, h);
  vec3 ink = max(c - uBackground, 0.0);
  float peak = max(max(ink.r, ink.g), ink.b);
  ink *= mix(1.0, min(0.95 / max(peak, 0.02), 5.0), 0.8);
  // Almost white paint gets a mother-of-pearl color that wanders with the shape.
  float gray = 1.0 - (max(max(ink.r, ink.g), ink.b) - min(min(ink.r, ink.g), ink.b)) / max(max(max(ink.r, ink.g), ink.b), 0.02);
  vec3 pearl = 0.74 + 0.30 * cos(6.2831853 * (h * 0.7 + slope.x * 0.8 - slope.y * 0.6 + vUv.y * 0.6 + vec3(0.62, 0.86, 0.12)) + uClock * 0.15);
  ink *= mix(vec3(1.0), pearl, smoothstep(0.45, 0.95, gray) * uShine);
  vec3 melted = mix(uBackground, ink, body);
  vec3 col = mix(raw, melted, uMelt);

  if (uShine > 0.001) {
    float wet = mix(smoothstep(0.03, 0.2, h), body, uMelt) * uShine;
    vec3 n = normalize(vec3(-slope * 5.0, 0.55));
    vec3 l = normalize(vec3(-0.45, 0.6, 0.65));
    float light = clamp(dot(n, l), 0.0, 1.0);
    // A made-up room mirrored in the slopes: soft bands of light that drift slowly.
    float room = 0.5 + 0.5 * sin(n.y * 5.0 + n.x * 3.0 + 0.6 + 0.35 * sin(uClock * 0.4 + vUv.x * uAspect * 3.0));
    float edge = 1.0 - n.z;
    vec3 body3 = col * (0.12 + 1.05 * light * light) + ink * edge * 0.55;
    // Edges lean toward the neighboring colors, like oil on water.
    vec3 oil = 0.5 + 0.5 * cos(6.2831853 * (edge * 0.9 + h * 0.5 + vec3(0.0, 0.33, 0.67)) + uClock * 0.2);
    body3 = mix(body3, body3 * (0.45 + 1.3 * oil), min(edge * 1.3, 0.65));
    body3 += (vec3(0.55) + ink * 0.45) * room * room * room * smoothstep(0.02, 0.35, edge) * 0.55 * uGlints;
    float glint = max(0.0, dot(n, normalize(vec3(-0.35, 0.5, 0.95))));
    body3 += vec3(1.0, 0.98, 0.94) * pow(glint, 60.0) * smoothstep(0.004, 0.05, edge) * 0.9 * uGlints;
    col = mix(col, body3, wet);
    // A little colored light spills onto the background around the shapes.
    col += ink * smoothstep(0.0, 0.14, h) * (1.0 - body) * 0.22 * uShine;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class LiquidTrails {
  constructor(renderer) {
    this.renderer = renderer;
    this.type = rdSupported(renderer) ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.soft = null;
    this.wide = null;
    this.out = null;
    const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false,
    });
    this.blur = material(BLUR_FRAG, {
      uMap: { value: null },
      uStep: { value: new THREE.Vector2() },
      uSide: { value: new THREE.Vector2() },
    });
    this.shade = material(SHADE_FRAG, {
      uMap: { value: null },
      uSoft: { value: null },
      uSoftSize: { value: new THREE.Vector2() },
      uWide: { value: null },
      uWideSize: { value: new THREE.Vector2() },
      uBackground: { value: new THREE.Color(0) },
      uMelt: { value: 0 },
      uShine: { value: 0 },
      uGlints: { value: 1 },
      uClock: { value: 0 },
      uAspect: { value: 1 },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
  }

  ensureTargets(width, height) {
    if (this.out?.width === width && this.out?.height === height) return;
    this.dispose();
    const colsFor = (rows) => Math.max(1, Math.round((rows * width) / height));
    const rows = Math.min(ROWS, height);
    const wideRows = Math.min(WIDE_ROWS, height);
    const make = (w, h, type) => new THREE.WebGLRenderTarget(w, h, {
      type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    const pair = (h) => [make(colsFor(h), h, this.type), make(colsFor(h), h, this.type)];
    this.soft = pair(rows);
    this.wide = pair(wideRows);
    this.out = make(width, height, THREE.UnsignedByteType);
    this.shade.uniforms.uSoftSize.value.set(colsFor(rows), rows);
    this.shade.uniforms.uWideSize.value.set(colsFor(wideRows), wideRows);
    this.shade.uniforms.uAspect.value = width / height;
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  /** Blur sideways into the first of the pair, then up and down into the second. */
  blurInto([a, b], texture) {
    const u = this.blur.uniforms;
    u.uMap.value = texture;
    u.uStep.value.set(1 / a.width, 0);
    u.uSide.value.set(0, 0.25 / a.height);
    this.draw(this.blur, a);
    u.uMap.value = a.texture;
    u.uStep.value.set(0, 1 / a.height);
    u.uSide.value.set(0, 0);
    this.draw(this.blur, b);
  }

  /** Returns the finished picture's texture; `source` (a render target) is only read. */
  render(source, { melt, shine, glints = 1, clock, background }) {
    this.ensureTargets(source.width, source.height);
    this.blurInto(this.soft, source.texture);
    this.blurInto(this.wide, this.soft[1].texture);

    const u = this.shade.uniforms;
    u.uMap.value = source.texture;
    u.uSoft.value = this.soft[1].texture;
    u.uWide.value = this.wide[1].texture;
    u.uMelt.value = melt;
    u.uShine.value = shine;
    u.uGlints.value = glints; // Surface & Texture → Shine
    u.uClock.value = clock;
    u.uBackground.value.copy(background);
    this.draw(this.shade, this.out);
    return this.out.texture;
  }

  /** Free the buffers (both sliders back at 0, or a new size). */
  dispose() {
    this.soft?.forEach((target) => target.dispose());
    this.wide?.forEach((target) => target.dispose());
    this.out?.dispose();
    this.soft = null;
    this.wide = null;
    this.out = null;
  }

  destroy() {
    this.dispose();
    this.blur.dispose();
    this.shade.dispose();
    this.quad.geometry.dispose();
  }
}
