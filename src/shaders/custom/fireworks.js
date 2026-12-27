import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';

// Rockets climb over a city at night and burst into sparks that glow, fall and fade.
export default {
  id: 'fireworks',
  label: 'Fireworks',
  uniforms: {
    uFireworksWater: {
      ...pct(0, 0, 1), label: 'River',
      help: 'Turns the ground into a river that mirrors the whole show. 0 = no water.',
    },
    uFireworksCrackle: {
      ...pct(0, 0, 1), label: 'Crackle',
      help: 'The sparks sputter and flicker at the end, like crackling fireworks. Calm switches it off.',
    },
    uFireworksSmoke: {
      ...pct(0, 0, 1), label: 'Smoke',
      help: 'Clouds of smoke stay behind and catch the light. 0 = clear sky.',
    },
    uFireworksHeart: {
      ...pct(0, 0, 1), label: 'Two-color bursts',
      help: 'Puts a smaller burst in another color inside each big one. 0 = one color.',
    },
  },
  vertex: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uBloom;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uGlow;
    uniform float uFireworkKind;
    uniform float uShells;
    uniform float uBurstSize;
    uniform float uSparkCount;
    uniform float uSparkTail;
    uniform float uSparkFall;
    uniform float uSkyline;
    uniform float uFireworksWater;
    uniform float uFireworksCrackle;
    uniform float uFireworksSmoke;
    uniform float uFireworksHeart;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}

    varying vec2 vUv;

    const float TAU = 6.2831853;
    float T;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec2 hash2(vec2 c) {
      return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    }

    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    // All sparks of one shell at once: the angle is cut into slices with one spark in each.
    vec3 shellSparks(vec2 d, float f, float seed, float size, vec3 ink, float kind) {
      float reach = size * (1.0 - exp(-4.5 * f));
      d.y += uSparkFall * f * f * (kind == 2.0 ? 0.42 : 0.26);
      float r = length(d);
      if (r > size * 1.25 + 0.05) return vec3(0.0);
      float a = atan(d.y, d.x) / TAU + 0.5;
      vec3 sum = vec3(0.0);
      float fade = pow(1.0 - f, 1.3) * smoothstep(0.0, 0.03, f);
      float tail = uSparkTail * (kind == 2.0 ? 2.2 : kind == 3.0 ? 1.7 : 1.0) * (0.3 + 0.7 * f);
      for (int s = 0; s < 3; s++) {
        float fs = float(s);
        // Rings and hearts keep all sparks at one distance, the others fill the ball.
        bool hollow = kind == 1.0 || kind == 4.0;
        if (hollow && s > 0) break;
        float n = floor(uSparkCount * (kind == 3.0 ? 0.35 : hollow ? 1.4 : 1.0 - fs * 0.25));
        n = max(n, 5.0);
        float turn = hash1(seed + fs * 3.1);
        float slice = a * n + turn;
        float id = mod(floor(slice), n);
        float jitter = hash1(id * 1.7 + seed * 5.3 + fs * 13.0);
        float off = (fract(slice) - 0.5 - (jitter - 0.5) * (hollow ? 0.0 : 0.5)) * TAU / n;
        float shape = hollow ? 1.0 : (1.0 - fs * 0.3) * (0.82 + 0.3 * hash1(id * 3.3 + seed));
        if (kind == 4.0) {
          float ha = (floor(slice) + 0.5 - turn) / n * TAU - 3.14159;
          // The heart curve (x² + y² − 1)³ = x² y³, solved for the distance in this direction.
          float bend = pow(cos(ha) * cos(ha), 0.3333) * sin(ha);
          float far = 1.0;
          for (int k = 0; k < 5; k++) far = sqrt(max(1.0 + bend * pow(far, 1.6667), 0.05));
          shape = far * 0.78;
        }
        float at = reach * shape;
        float side = abs(off) * max(r, 0.004);
        float along = r - at;
        float thick = (kind == 3.0 ? 0.0065 : 0.0036) * (0.7 + 0.5 * size / 0.3);
        float head = exp(-(side * side + along * along) / (thick * thick));
        float streak = along < 0.0 ? exp(along / max(tail * at * 0.5, 0.002)) * exp(-side * side / (thick * thick * 0.35)) : 0.0;
        float spark = head * 1.7 + streak * 0.6 * step(0.01, uSparkTail);
        float halo = 0.00005 / (side * side + along * along + 0.0004) * uGlow;
        float live = 1.0;
        if (uFireworksCrackle > 0.001) {
          float flick = step(0.45, hash1(floor(T * 14.0) + id * 7.0 + seed));
          live = mix(1.0, flick * 1.9, uFireworksCrackle * smoothstep(0.35, 0.6, f));
        }
        vec3 hot = mix(ink, vec3(1.0, 0.95, 0.85), head * 0.65 * (1.0 - f));
        sum += hot * (spark + halo) * live;
      }
      return sum * fade;
    }

    vec3 show(vec2 q, out vec3 lit) {
      vec3 col = vec3(0.0);
      lit = vec3(0.0);
      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        if (fi >= uShells) break;
        float clock = T * 0.17 * (0.85 + 0.3 * hash1(fi + 2.0)) + fi * 0.618034;
        float round1 = floor(clock);
        float f = fract(clock);
        float seed = round1 * 3.17 + fi * 17.3;
        vec2 r = hash2(vec2(round1 + 0.5, fi + 3.0));
        vec2 top = vec2((r.x - 0.5) * 1.35, 0.1 + r.y * 0.28);
        float kind = floor(uFireworkKind + 0.5) - 1.0;
        if (kind < -0.5) kind = floor(hash1(seed + 1.3) * 4.0);
        float hue = colorLook(hash1(seed + 0.7), top, T * 0.05, hash1(seed + 0.7));
        vec3 ink = namedPalette(hue, uPalette);
        const float UP = 0.24;
        if (f < UP) {
          float k = f / UP;
          float rise = 1.0 - (1.0 - k) * (1.0 - k);
          vec2 at = vec2(top.x + 0.02 * sin(k * 9.0 + seed) * (1.0 - k), mix(-0.36, top.y, rise));
          vec2 d = q - at;
          float tail = d.y < 0.0 ? exp(d.y * 16.0) * exp(-d.x * d.x * 90000.0) : 0.0;
          col += vec3(1.0, 0.75, 0.4) * (exp(-dot(d, d) * 60000.0) * 1.2 + tail * 0.5) * (1.0 - k * 0.7);
        } else {
          float b = (f - UP) / (1.0 - UP);
          float size = uBurstSize * (0.75 + 0.5 * r.x);
          vec2 d = q - top;
          col += shellSparks(d, b, seed, size, ink, kind);
          if (uFireworksHeart > 0.001) {
            col += shellSparks(d, b, seed + 5.0, size * 0.5, namedPalette(hue + 0.4, uPalette), kind) * uFireworksHeart;
          }
          float light = pow(1.0 - b, 2.2) * smoothstep(0.0, 0.06, b);
          lit += ink * light;
          col += ink * light * exp(-length(d) * 5.0) * 0.13 * uGlow;
          if (uFireworksSmoke > 0.001) {
            vec2 s = d - vec2(0.05 * b, 0.02);
            float puff = noise1(s.x * 17.0 + seed + sin(s.y * 19.0) * 1.3) * noise1(s.y * 15.0 - seed + sin(s.x * 13.0));
            float cloud = exp(-dot(s, s) / (size * size * (0.35 + b))) * puff * b * (1.0 - b) * 4.0;
            col += mix(vec3(0.3), ink, 0.45) * cloud * 0.42 * uFireworksSmoke;
          }
        }
      }
      return col;
    }

    void main() {
      T = uTime * 4.0;
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uZoom, 0.1) - vec2(uPanX, uPanY) * 0.05;
      float ground = -0.34;
      bool water = uFireworksWater > 0.001 && p.y < ground;
      vec2 q = p;
      if (water) {
        float deep = ground - p.y;
        q.y = ground + deep * 1.6;
        q.x += sin(deep * 210.0 / (0.6 + deep * 4.0) + T * 1.2 + sin(p.x * 7.0)) * (0.004 + deep * 0.05);
      }
      vec3 lit;
      vec3 sparks = show(q, lit);
      vec3 col = mix(vec3(0.055, 0.04, 0.095), vec3(0.004, 0.005, 0.02), clamp((q.y + 0.35) * 1.3, 0.0, 1.0));
      col += lit * 0.022 * uGlow + sparks;

      if (uSkyline > 0.001) {
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float grid = 0.085 - fi * 0.024;
          float gx = q.x / grid + fi * 0.37;
          float id = floor(gx) + fi * 71.0;
          float up = q.y - ground;
          float mid = exp(-q.x * q.x * 1.6);
          float tall = uSkyline * (0.05 + 0.24 * pow(hash1(id), 2.0) * (0.35 + mid)) * (1.25 - fi * 0.55);
          float x = fract(gx);
          tall *= x > 0.2 + 0.2 * hash1(id + 4.0) || hash1(id + 9.0) < 0.5 ? 1.0 : 0.72;
          float px = fwidth(p.y) * 1.2;
          float wall = smoothstep(px, -px, up - tall);
          vec3 stone = vec3(0.008, 0.009, 0.02) * (2.0 - fi) + lit * 0.016 * (1.0 + (1.0 - fi));
          vec2 w = vec2(x * floor(5.0 + 3.0 * hash1(id + 2.0)), up * 105.0);
          vec2 pane = abs(fract(w) - 0.5);
          float on = step(0.66, hash1(dot(floor(w), vec2(12.99, 78.23)) + id));
          float window = on * step(pane.x, 0.28) * step(pane.y, 0.24) * step(up, tall - 0.008);
          stone += window * mix(vec3(1.0, 0.7, 0.35), vec3(0.6, 0.8, 1.0), step(0.8, hash1(id + floor(w.y)))) * 0.38;
          col = mix(col, stone, wall);
        }
      }
      if (water) col = col * (0.35 + 0.4 * uFireworksWater) + vec3(0.002, 0.005, 0.012);
      else col = mix(col, vec3(0.005, 0.006, 0.013) + lit * 0.012, smoothstep(0.001, -0.001, p.y - ground));
      col += col * uBloom * 0.18;
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
