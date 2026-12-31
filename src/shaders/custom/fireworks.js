import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { MAX_TAPS, TAPS_GLSL } from '../../taps.js';

// Fireworks made of real particles: every spark is a small ribbon along the path it just flew, so
// gravity bends the trails. Nothing is stored from frame to frame: the vertex shader works out where
// each particle is from the clock alone. All rockets, sparks and smoke are one draw call.
//
// Each rocket owns the same row of slots, in this order:
//   smoke puffs | rocket, flash of light | sparks | second color | second explosions | third explosions
// frame() counts how many of each are in use, so what is switched off costs nothing.

const SMOKE = 48; // puffs per rocket, the first 20 along its climb
const PARENTS = 14; // sparks that can burst a second time
const CHILDREN = 14; // sparks of one second explosion
const AGAIN = 6; // how many of those burst a third time
const GRANDCHILDREN = 7;
const MAX_SPARKS = 158; // 2.25 × the most of the Sparks slider
const MAX_SLOTS = SMOKE + 2 + MAX_SPARKS + 80 + PARENTS * CHILDREN + PARENTS * AGAIN * GRANDCHILDREN;
const MAX_ROCKETS = 10;
const STEPS = 11; // pieces in one trail
const TAP_LIFE = 3; // seconds from a click until its last spark is gone

/** One trail (a strip) and one soft dot. position.z tells them apart: 0 trail, 1 dot. */
function buildGeometry() {
  const corners = [];
  const index = [];
  for (let i = 0; i <= STEPS; i += 1) {
    corners.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const dot = (STEPS + 1) * 2;
  corners.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1);
  index.push(dot, dot + 1, dot + 2, dot + 1, dot + 3, dot + 2);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.setIndex(index);
  const ids = new Float32Array(MAX_SLOTS * (MAX_ROCKETS + MAX_TAPS)).map((_, i) => i);
  geometry.setAttribute('aId', new InstancedBufferAttribute(ids, 1));
  geometry.instanceCount = 0;
  return geometry;
}

export default {
  id: 'fireworks',
  label: 'Fireworks',
  ownAlpha: true,
  particles: buildGeometry,
  fed: ['uRockets', 'uSlotSmoke', 'uSlotMain', 'uSlotInner', 'uSlotSecond', 'uSlotThird'],
  frame(u, _step, geometry) {
    const second = Math.max(u.uFireworksSecond.value, u.uFireworksThird.value);
    const main = Math.min(MAX_SPARKS, Math.ceil(u.uSparkCount.value * 2.25));
    u.uRockets.value = Math.min(MAX_ROCKETS, Math.max(1, Math.ceil(u.uShells.value - 0.001)));
    u.uSlotSmoke.value = u.uFireworksSmoke.value > 0.001 ? SMOKE : 0;
    u.uSlotMain.value = main;
    u.uSlotInner.value = u.uFireworksHeart.value > 0.001 ? Math.min(80, Math.ceil(main * 0.5)) : 0;
    u.uSlotSecond.value = second > 0.001 ? PARENTS * CHILDREN : 0;
    u.uSlotThird.value = u.uFireworksThird.value > 0.001 ? PARENTS * AGAIN * GRANDCHILDREN : 0;
    // Every click adds a rocket of its own.
    geometry.instanceCount = (u.uRockets.value + u.uTapCount.value)
      * (u.uSlotSmoke.value + 2 + main + u.uSlotInner.value + u.uSlotSecond.value + u.uSlotThird.value);
  },
  uniforms: {
    uFireworksSecond: {
      ...pct(0, 0, 1), label: 'Second explosions',
      help: 'Some sparks burst again into a small explosion of their own. Higher = more of them, and bigger. 0 = none.',
    },
    uFireworksThird: {
      ...pct(0, 0, 1), label: 'Third explosions',
      help: 'The sparks of the second explosions burst once more. Brings second explosions along if they are off. 0 = none.',
    },
    uFireworksSmoke: {
      ...pct(0, 0, 1), label: 'Smoke',
      help: 'Puffs of smoke along the climb and around each burst. They catch its light, spread out and drift off. 0 = clear sky.',
    },
    uFireworksWind: {
      ...pct(50, -1, 1), label: 'Wind',
      help: 'Blows sparks and smoke sideways. 50 = no wind, lower = to the left, higher = to the right.',
    },
    uFireworksCrackle: {
      ...pct(0, 0, 1), label: 'Crackle',
      help: 'The sparks sputter and flicker at the end, like crackling fireworks. Calm switches it off.',
    },
    uFireworksHeart: {
      ...pct(0, 0, 1), label: 'Two-color bursts',
      help: 'Puts a smaller burst in another color inside each big one. 0 = one color.',
    },
  },
  vertex: /* glsl */ `
    attribute float aId;
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uAspect;
    uniform vec2 uResolution;
    uniform float uPalette;
    uniform float uGlow;
    uniform float uFireworkKind;
    uniform float uShells;
    uniform float uBurstSize;
    uniform float uSparkCount;
    uniform float uSparkTail;
    uniform float uSparkFall;
    uniform float uClimbSpeed;
    uniform float uBurstSpeed;
    uniform float uFireworksSecond;
    uniform float uFireworksThird;
    uniform float uFireworksSmoke;
    uniform float uFireworksWind;
    uniform float uFireworksCrackle;
    uniform float uFireworksHeart;
    uniform float uRockets;
    uniform float uLifeKind; // the Seed slider, and every new life (src/lifeCycle.js)
    uniform float uSlotSmoke;
    uniform float uSlotMain;
    uniform float uSlotInner;
    uniform float uSlotSecond;
    uniform float uSlotThird;
    ${TAPS_GLSL}
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec3 vInk;
    varying vec4 vSpot; // where in the ribbon or dot, what it is, a random number

    const float TAU = 6.2831853;
    const float CLIMB = 0.0, SPARK = 1.0;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    // The rocket.
    vec2 top;
    float seed, topAt;
    float ground = -0.62;
    // The path of the spark this vertex belongs to: up to three explosions, one after the other.
    vec2 push1, push2, push3;
    float born2, born3, opening, weight;
    float path = SPARK;

    vec2 climbAt(float f) {
      float k = clamp(f / topAt, 0.0, 1.0);
      float rise = 1.0 - (1.0 - k) * (1.0 - k);
      float x = mix(top.x * 0.82, top.x, k) + 0.012 * sin(k * 7.0 + seed) * (1.0 - k);
      return vec2(x, mix(ground, top.y, rise));
    }

    // How far an explosion has opened: fast at first, then the air slows it down. Full size at 1.
    float opened(float t, float speed) {
      return (1.0 - exp(-speed * max(t, 0.0))) / (1.0 - exp(-speed));
    }

    vec2 sparkAt(float t) {
      if (path == CLIMB) return climbAt(t);
      float fall = t * t / (1.0 + 0.5 * t);
      return top + push1 * opened(t, opening) + push2 * opened(t - born2, opening * 1.5)
        + push3 * opened(t - born3, opening * 1.8)
        + vec2(uFireworksWind * 0.3, -uSparkFall * 0.36 * weight) * fall;
    }

    // Where spark number j flies. The numbers follow each other so that any amount is spread evenly,
    // and moving the Sparks slider only adds or removes some instead of throwing all of them around.
    vec2 heading(float kind, float j, float s) {
      float turn = hash1(s);
      if (kind == 1.0) {
        float around = TAU * (fract(j * 0.618034) + turn);
        float tip = TAU * hash1(s + 1.7);
        vec2 ring = vec2(cos(around), sin(around) * mix(0.35, 1.0, hash1(s + 2.9)));
        return vec2(cos(tip) * ring.x - sin(tip) * ring.y, sin(tip) * ring.x + cos(tip) * ring.y);
      }
      if (kind == 3.0) {
        float around = TAU * (fract(j * 0.618034) + turn);
        return vec2(cos(around), sin(around) + 0.25) * (0.75 + 0.3 * hash1(j + s));
      }
      if (kind == 4.0) {
        float around = TAU * fract(j * 0.618034);
        float side = sin(around);
        return vec2(16.0 * side * side * side,
          13.0 * cos(around) - 5.0 * cos(2.0 * around) - 2.0 * cos(3.0 * around) - cos(4.0 * around) + 2.0) / 17.5;
      }
      float z = 1.0 - 2.0 * fract(j * 0.7548777 + turn);
      float around = TAU * (fract(j * 0.5698403) + turn);
      return vec2(cos(around), sin(around)) * sqrt(1.0 - z * z) * (1.0 + 0.12 * z) * (0.88 + 0.2 * hash1(j * 1.7 + s));
    }

    void put(vec2 p) {
      gl_Position = vec4((p + vec2(uPanX, uPanY) * 0.05) * max(uZoom, 0.1) / vec2(uAspect, 1.0) * 2.0, 0.0, 1.0);
    }

    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // off the screen, until this one turns out to be visible
      vInk = vec3(0.0);
      vSpot = vec4(0.0);

      float T = uTime * 4.0;
      float all = uRockets + float(uTapCount);
      float slot = floor((aId + 0.5) / all);
      float rocket = aId - slot * all;
      float clock = T * 0.17 * (0.85 + 0.3 * hash1(rocket + 2.0)) + rocket * 0.618034;
      float turn = floor(clock);
      float f = fract(clock);
      float there = clamp(uShells - rocket, 0.0, 1.0);
      seed = mod(turn, 977.0) * 3.17 + rocket * 17.3 + uLifeKind * 5.3;
      vec2 r = hash2(vec2(mod(turn, 977.0) + 0.5, rocket + 3.0 + uLifeKind));
      top = vec2((r.x - 0.5) * 1.35 * clamp(uAspect, 0.4, 1.0), 0.02 + r.y * 0.3); // inside a phone held upright too
      topAt = uClimbSpeed; // the part of its time a rocket needs to get up there
      float big = 1.0;
      if (rocket > uRockets - 0.5) {
        // Somebody clicked: this rocket flies to that spot and bursts there, whatever the sliders for speed say.
        vec4 tap = uTaps[int(rocket - uRockets + 0.5)];
        f = tap.z / ${TAP_LIFE}.0;
        if (f >= 1.0) return;
        there = tap.w;
        r = hash2(tap.xy * 91.0);
        seed = 300.0 + 600.0 * r.y;
        topAt = 0.19;
        top = tap.xy / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
        ground = min(-0.62 / max(uZoom, 0.1) - uPanY * 0.05, top.y - 0.1);
        big = 1.15 * uTapSize;
      }
      float kind = floor(uFireworkKind + 0.5) - 1.0;
      if (kind < -0.5) kind = floor(hash1(seed + 1.3) * 4.0);
      float size = uBurstSize * (0.75 + 0.5 * r.x) * big;
      float hue = colorLook(hash1(seed + 0.7), top, T * 0.05, hash1(seed + 0.7));
      vec3 ink = namedPalette(hue, uPalette);
      opening = 4.5 * exp2(uBurstSpeed * 1.7);
      // Quick explosions are also over sooner; slow ones use all the time there is.
      float pace = 1.0 + 1.3 * max(uBurstSpeed, 0.0);
      float t = (f - topAt) / (1.0 - topAt) * pace;
      weight = kind == 2.0 ? 1.6 : 1.0;
      float glare = t > 0.0 && t < 1.0 ? pow(1.0 - t, 2.2) * smoothstep(0.0, 0.06, t) : 0.0;
      push1 = push2 = push3 = vec2(0.0);
      born2 = born3 = 2.0;

      vec2 corner = position.xy;
      bool dot1 = position.z > 0.5;

      // ---- Smoke ----
      if (slot < uSlotSmoke) {
        if (!dot1) return;
        float r1 = hash1(slot * 1.31 + seed), r2 = hash1(slot * 2.17 + seed + 4.0);
        vec2 at;
        float since;
        float whole;
        if (slot < 20.0) {
          float left = topAt * (slot + r1) / 20.0;
          at = climbAt(left);
          since = f - left;
          whole = 0.75 * (1.0 - left);
          size *= 0.42;
        } else {
          float left = 0.02 + 0.3 * r1;
          push1 = heading(kind, slot - 20.0, seed) * size;
          at = sparkAt(left);
          since = f - (topAt + left * (1.0 - topAt) / pace);
          whole = 1.0 - topAt - left * (1.0 - topAt) / pace;
        }
        float age = since / whole;
        if (age <= 0.0 || age >= 1.0) return;
        at += vec2(uFireworksWind * 0.55 + 0.05 + 0.05 * (r2 - 0.5), 0.05 + 0.03 * r1) * since;
        at += 0.02 * vec2(sin(since * 5.0 + r1 * TAU), cos(since * 4.0 + r2 * TAU)) * age;
        float wide = (0.03 + 0.25 * size) * (0.45 + 1.1 * sqrt(age)) * (0.8 + 0.5 * r2);
        float thick = smoothstep(0.0, 0.12, age) * (1.0 - age);
        put(at + corner * wide);
        // Gray by itself, colored while the burst lights it up.
        vInk = vec3(0.15, 0.16, 0.185) + (ink * 0.75 + 0.15) * glare;
        vSpot = vec4(corner, 2.0 + min(thick * uFireworksSmoke * 0.85 * there, 0.99), r1 * 40.0 + r2);
        return;
      }
      slot -= uSlotSmoke;

      // ---- The light of the burst on the air around it ----
      if (slot > 0.5 && slot < 1.5) {
        if (!dot1 || glare <= 0.0) return;
        put(top + corner * 0.8);
        vInk = ink * glare * 0.15 * uGlow * there;
        vSpot = vec4(corner, 4.0, 0.0);
        return;
      }

      float now = t; // the clock of this particle, and when it is born and gone
      float start = 0.0;
      float end = 1.0;
      float tail = uSparkTail * (kind == 2.0 ? 1.0 : kind == 3.0 ? 0.8 : 0.55);
      float thick = (kind == 3.0 ? 0.0026 : 0.0016) * (0.7 + 0.5 * size / 0.3);
      float shine = there;
      float number = slot;

      if (slot < 0.5) {
        // ---- The rocket on its way up ----
        path = CLIMB;
        now = f;
        end = topAt;
        tail = topAt * (0.2 + 0.7 * uSparkTail);
        ink = vec3(1.0, 0.72, 0.4);
        thick = 0.0016;
        shine *= 0.75 * (1.0 - 0.6 * min(f / topAt, 1.0));
      } else {
        slot -= 2.0;
        float wave = max(uFireworksSecond, uFireworksThird);
        // Which of the first sparks burst again, and when. Each one has its own moment.
        float parent = -1.0;
        float child = -1.0;
        float grandchild = -1.0;
        if (slot < uSlotMain) {
          float many = uSparkCount * (kind == 3.0 ? 0.6 : kind == 1.0 || kind == 4.0 ? 1.5 : 2.25);
          shine *= clamp(many - slot, 0.0, 1.0);
          push1 = heading(kind, slot, seed) * size;
          if (slot < ${PARENTS}.0) parent = slot;
        } else if ((slot -= uSlotMain) < uSlotInner) {
          push1 = heading(kind, slot, seed + 5.0) * size * 0.5;
          ink = namedPalette(hue + 0.4, uPalette);
          shine *= uFireworksHeart;
        } else if ((slot -= uSlotInner) < uSlotSecond) {
          parent = floor(slot / ${CHILDREN}.0);
          child = slot - parent * ${CHILDREN}.0;
        } else {
          slot -= uSlotSecond;
          float group = floor(slot / ${GRANDCHILDREN}.0);
          grandchild = slot - group * ${GRANDCHILDREN}.0;
          parent = floor(group / ${AGAIN}.0);
          child = group - parent * ${AGAIN}.0;
        }
        float bursts = parent < 0.0 ? 0.0 : clamp(wave * ${PARENTS}.0 - parent + min(wave * 40.0, 1.0) * 0.6, 0.0, 1.0);
        if (parent >= 0.0 && bursts > 0.0) {
          float at2 = 0.3 + 0.16 * hash1(parent * 3.7 + seed);
          float at3 = at2 + 0.2 + 0.08 * hash1(child * 5.1 + parent + seed);
          if (child < 0.0) {
            end = mix(1.0, at2, bursts);
          } else {
            push1 = heading(kind, parent, seed) * size;
            float sub = seed + 31.0 + parent * 7.0;
            push2 = heading(0.0, child, sub) * size * (0.22 + 0.24 * wave);
            born2 = start = at2;
            ink = namedPalette(hue + 0.16, uPalette);
            thick *= 0.8;
            shine *= bursts;
            tail *= 0.75;
            bool again = uFireworksThird > 0.001 && child < ${AGAIN}.0;
            float little = again ? clamp(uFireworksThird * ${AGAIN}.0 - child + 0.4, 0.0, 1.0) : 0.0;
            if (grandchild < 0.0) {
              end = mix(1.0, at3, little);
            } else {
              push3 = heading(0.0, grandchild, sub + child * 3.0 + 50.0) * size * (0.12 + 0.14 * uFireworksThird);
              born3 = start = at3;
              ink = namedPalette(hue + 0.34, uPalette);
              thick *= 0.85;
              shine *= little;
              tail *= 0.7;
            }
          }
        } else if (child >= 0.0) {
          return;
        }
        float life = clamp((now - start) / (1.0 - start), 0.0, 1.0);
        shine *= pow(1.0 - life, 1.3) * smoothstep(0.0, 0.03, life);
        if (uFireworksCrackle > 0.001) {
          float flick = step(0.45, hash1(mod(floor(T * 14.0), 991.0) + number * 7.0 + seed));
          shine *= mix(1.0, flick * 1.9, uFireworksCrackle * smoothstep(0.35, 0.6, life));
        }
      }

      if (now <= start || shine < 0.003 || now > end + tail) return;
      vec3 hot = mix(ink, vec3(1.0, 0.95, 0.85), 0.55 * clamp(1.0 - now, 0.0, 1.0));
      float pixel = 1.0 / (max(uResolution.y, 1.0) * max(uZoom, 0.1));

      if (dot1) {
        if (now > end) return;
        float wide = max(thick * 0.95, pixel * 0.9) * 7.0 * (1.0 + uGlow * 0.7);
        put(sparkAt(now) + corner * wide);
        vInk = mix(ink, hot, 0.5) * shine;
        vSpot = vec4(corner, 1.0, 7.0 * (1.0 + uGlow * 0.7));
        return;
      }
      if (tail < 0.004) return;
      // Along the path flown in the last moments: u = 0 is the spark, u = 1 the end of its trail.
      float u = corner.x;
      float when = clamp(now - tail * u, start, end);
      vec2 here = sparkAt(when);
      vec2 way = sparkAt(when + 0.004) - sparkAt(when - 0.004);
      vec2 across = dot(way, way) > 1e-12 ? normalize(vec2(-way.y, way.x)) : vec2(1.0, 0.0);
      float real = thick * (1.0 - 0.6 * u);
      float drawn = max(real, pixel * 0.8);
      put(here + across * corner.y * drawn * 2.2);
      float old = clamp((now - when) / tail, 0.0, 1.0);
      vInk = mix(hot, ink, min(old * 3.0, 1.0)) * shine * (real / drawn) * 0.85 * pow(1.0 - old, 1.6);
      vSpot = vec4(corner.y * 2.2, when * 130.0, 0.0, number + seed);
    }
  `,
  fragment: /* glsl */ `
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uGlow;

    varying vec3 vInk;
    varying vec4 vSpot;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float hash21(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
    float noise2(vec2 x) {
      vec2 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float what = vSpot.z;
      vec3 col = vInk;
      float a = 0.0;
      if (what < 0.5) {
        // A trail: little embers that stay where the spark left them.
        float ember = hash1(floor(vSpot.y) + floor(vSpot.w) * 3.0);
        col *= exp(-vSpot.x * vSpot.x) * (0.6 + 0.8 * ember);
      } else if (what < 1.5) {
        float d = length(vSpot.xy);
        if (d > 1.0) discard;
        float core = d * vSpot.w;
        col *= exp(-core * core * 0.8) * 1.5 + 0.13 * uGlow * (1.0 - d) * (1.0 - d);
      } else if (what < 3.5) {
        float d = length(vSpot.xy);
        if (d > 1.0) discard;
        float cloud = noise2(vSpot.xy * 1.7 + vSpot.w) * 0.65 + noise2(vSpot.xy * 4.1 - vSpot.w) * 0.35;
        float edge = (1.0 - d * d);
        a = (what - 2.0) * edge * edge * smoothstep(0.15, 0.85, cloud + 0.25 * (1.0 - d));
        col *= a;
      } else {
        float d = length(vSpot.xy);
        if (d > 1.0) discard;
        col *= exp(-d * 4.0) * (1.0 - d) * (1.0 - d);
      }
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = max(mix(vec3(gray), col, uSaturation), 0.0) * uBrightness;
      // Sparks add their light (alpha 0), smoke also hides what is behind it.
      gl_FragColor = vec4(col, a);
    }
  `,
};
